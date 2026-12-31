import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import {
  IsInt,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  ArrayMaxSize,
  IsArray,
  Min,
  Max,
  Length,
} from "class-validator";
import { sky, evaluate, infer, Report, model } from "./sky";

export class Command {
  @Matches(/^[A-Za-z0-9_-]{1,80}$/)
  key!: string;

  @IsInt()
  @Min(0)
  version!: number;

  @IsIn(["plan", "lock", "report", "seal"])
  action!: "plan" | "lock" | "report" | "seal";

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(18)
  @IsString({ each: true })
  sites?: string[];

  @IsOptional()
  @IsString()
  station?: string;

  @IsOptional()
  @IsIn(["HIT", "MISS", "CLOUD"])
  kind?: Report["kind"];

  @IsOptional()
  @IsInt()
  @Min(1)
  revision?: number;

  @IsOptional()
  @IsInt()
  @Min(-60000)
  @Max(60000)
  start?: number;

  @IsOptional()
  @IsInt()
  @Min(-60000)
  @Max(60000)
  end?: number;
}

export class Login {
  @IsIn(["director", "observer", "analyst"])
  name!: string;

  @IsString()
  @Length(8, 120)
  password!: string;
}

export type State = {
  phase: "Draft" | "Live" | "Sealed";
  version: number;
  sites: string[];
  reports: Report[];
  reportHistory?: Report[];
  modelVersion?: string;
};

export const opening = (): State => ({
  phase: "Draft",
  version: 0,
  sites: [],
  reports: [],
  reportHistory: [],
  modelVersion: model.version,
});

// Canonical string for idempotency comparison (treats site order as immaterial).
export function canonicalCommand(c: Command): string {
  const base: Record<string, unknown> = {
    action: c.action,
    version: c.version,
  };
  if (c.action === "plan") {
    base.sites = [...(c.sites ?? [])].sort();
  } else if (c.action === "report") {
    base.station = c.station;
    base.kind = c.kind;
    base.revision = c.revision;
    if (c.kind === "HIT") {
      base.start = c.start;
      base.end = c.end;
    }
  }
  return JSON.stringify(base);
}

// Reject payload fields that do not belong to the selected action.
function validateActionPayload(c: Command): void {
  if (c.action === "plan") {
    if (
      c.station !== undefined ||
      c.kind !== undefined ||
      c.revision !== undefined ||
      c.start !== undefined ||
      c.end !== undefined
    ) {
      throw new BadRequestException("Action 'plan' only accepts 'sites'.");
    }
  } else if (c.action === "lock" || c.action === "seal") {
    if (
      c.sites !== undefined ||
      c.station !== undefined ||
      c.kind !== undefined ||
      c.revision !== undefined ||
      c.start !== undefined ||
      c.end !== undefined
    ) {
      throw new BadRequestException(`Action '${c.action}' accepts no payload fields.`);
    }
  } else if (c.action === "report") {
    if (c.sites !== undefined) {
      throw new BadRequestException("Action 'report' does not accept 'sites'.");
    }
    if ((c.kind === "MISS" || c.kind === "CLOUD") && (c.start !== undefined || c.end !== undefined)) {
      throw new BadRequestException(`${c.kind} reports must not include contact times.`);
    }
    if (c.kind === "HIT" && (c.start == null || c.end == null || c.end <= c.start)) {
      throw new BadRequestException("HIT requires integer local contacts with end strictly greater than start.");
    }
  }
}

export function decide(before: State, c: Command, actor: string): State {
  const expectedActor = c.action === "report" ? "observer" : "director";
  if (actor !== expectedActor) {
    throw new ForbiddenException(`Only ${expectedActor} may perform '${c.action}'.`);
  }
  validateActionPayload(c);

  if (c.version !== before.version) {
    throw new ConflictException(
      `Campaign version conflict: expected ${before.version}, received ${c.version}.`,
    );
  }

  const state: State = structuredClone(before);
  if (!state.reportHistory) state.reportHistory = [...state.reports];

  if (c.action === "plan" && state.phase === "Draft") {
    state.sites = evaluate(sky, c.sites ?? []).sites;
    state.modelVersion = model.version;
  } else if (c.action === "lock" && state.sites.length > 0 && state.phase === "Draft") {
    state.phase = "Live";
  } else if (c.action === "report" && state.phase === "Live") {
    if (!c.station || !state.sites.includes(c.station) || !c.kind || !c.revision) {
      throw new BadRequestException("Invalid observation: station must be deployed.");
    }
    const prior = state.reports.find((r) => r.station === c.station);
    const expectedRev = (prior?.revision ?? 0) + 1;
    if (c.revision !== expectedRev) {
      throw new ConflictException(
        `Revision conflict for ${c.station}: expected revision ${expectedRev}, received ${c.revision}.`,
      );
    }
    const entry: Report =
      c.kind === "HIT"
        ? {
            station: c.station,
            kind: "HIT",
            revision: c.revision,
            start: c.start,
            end: c.end,
          }
        : {
            station: c.station,
            kind: c.kind,
            revision: c.revision,
          };
    state.reports = state.reports.filter((r) => r.station !== c.station);
    state.reports.push(entry);
    state.reportHistory.push(entry);
  } else if (c.action === "seal" && state.phase === "Live") {
    const allReported =
      state.sites.length > 0 &&
      state.sites.every((siteId) => state.reports.some((r) => r.station === siteId));
    if (!allReported) {
      const missing = state.sites.filter(
        (siteId) => !state.reports.some((r) => r.station === siteId),
      );
      throw new ConflictException(
        `Cannot seal campaign before every deployed station reports. Pending: ${missing.join(", ")}.`,
      );
    }
    state.phase = "Sealed";
  } else {
    throw new ConflictException(`Action '${c.action}' is unavailable in phase '${state.phase}'.`);
  }

  state.version++;
  return state;
}

export function view(s: State) {
  const posterior = infer(sky, s.reports);
  const clear = s.reports.filter((r) => r.kind !== "CLOUD").length;
  const verdict =
    clear >= 2 && posterior.length > 0 && posterior[0].p >= 0.8
      ? posterior[0].id
      : "Inconclusive";
  return {
    ...s,
    modelVersion: s.modelVersion ?? model.version,
    plan: s.sites.length ? evaluate(sky, s.sites) : null,
    posterior,
    clearCount: clear,
    verdict,
  };
}
