import {
  DataSource,
  Entity,
  Column,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  Index,
} from "typeorm";
import {
  Injectable,
  ConflictException,
  BadRequestException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { createClient } from "redis";
import {
  Command,
  State,
  canonicalCommand,
  decide,
  opening,
  view,
} from "./night";
import { Counter } from "prom-client";

@Entity()
export class Campaign {
  @PrimaryColumn() id!: string;
  @Column("simple-json") state!: State;
}

@Entity()
@Index(["campaign", "version"], { unique: true })
@Index(["campaign", "key"], { unique: true })
export class Decision {
  @PrimaryGeneratedColumn() seq!: number;
  @Column() campaign!: string;
  @Column() version!: number;
  @Column() actor!: string;
  @Column() key!: string;
  @Column("simple-json") command!: Command;
  @Column("simple-json") snapshot!: State;
  @Column() at!: string;
}

const url = process.env.DATABASE_URL;
const common = { entities: [Campaign, Decision], synchronize: !url };

export const db = new DataSource(
  url
    ? { type: "postgres", url, ...common }
    : {
        type: "sqljs",
        location: process.env.DB_FILE || "umbra.sqlite",
        autoSave: true,
        ...common,
      },
);

const hits = new Counter({
  name: "umbra_cache_reads_total",
  help: "Cache read path outcomes",
  labelNames: ["result"],
});

const commits = new Counter({
  name: "umbra_decisions_total",
  help: "Committed scientific decisions",
  labelNames: ["action"],
});

const cache = process.env.REDIS_URL
  ? createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true })
  : null;
cache?.on("error", () => console.warn("Cache offline"));

export async function init() {
  await db.initialize();
  if (cache) {
    void cache.connect().catch(() => console.warn("Cache unavailable"));
  }
}

@Injectable()
export class Ledger {
  private tail = Promise.resolve();

  async events(id: string) {
    try {
      return await db
        .getRepository(Decision)
        .find({ where: { campaign: id }, order: { version: "ASC" } });
    } catch {
      throw new ServiceUnavailableException("Authoritative database unavailable");
    }
  }

  async read(id: string, cut?: number) {
    if (cut !== undefined && (!Number.isInteger(cut) || cut < 0)) {
      throw new BadRequestException("Version must be a non-negative integer");
    }

    // Separate Redis keys so historical ?at=N never collides with live state!
    const cacheKey = cut === undefined ? `campaign:${id}:live` : `campaign:${id}:v:${cut}`;
    const cached = cache?.isReady
      ? await cache.get(cacheKey).catch(() => null)
      : null;
    if (cached) {
      hits.inc({ result: "hit" });
      return JSON.parse(cached);
    }
    hits.inc({ result: "miss" });

    let state: State;
    try {
      state =
        (await db.getRepository(Campaign).findOneBy({ id }))?.state ?? opening();
      if (cut !== undefined) {
        if (cut > state.version) {
          throw new BadRequestException(
            `Requested version ${cut} exceeds latest version ${state.version}.`,
          );
        }
        if (cut === 0) {
          state = opening();
        } else {
          const decision = await db
            .getRepository(Decision)
            .findOneBy({ campaign: id, version: cut });
          state = decision?.snapshot ?? opening();
        }
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new ServiceUnavailableException("Authoritative database unavailable");
    }

    const data = view(state);
    if (cache?.isReady) {
      // Historical snapshots are immutable (longer TTL); live view uses short 20s TTL
      const ttl = cut === undefined ? 20 : 300;
      await cache.set(cacheKey, JSON.stringify(data), { EX: ttl }).catch(() => null);
    }
    return data;
  }

  async apply(id: string, c: Command, actor: string) {
    let replayed = false;

    const run = () =>
      db.transaction(async (manager) => {
        const repo = manager.getRepository(Campaign);
        if (url) {
          // Bounded lock wait & per-campaign advisory lock prevents races even with no prior row
          await manager.query("SET LOCAL lock_timeout = '5s'");
          await manager.query("SELECT pg_advisory_xact_lock(hashtext($1))", [id]);
        }
        let night = await repo.findOne({
          where: { id },
          ...(url ? { lock: { mode: "pessimistic_write" as const } } : {}),
        });
        if (!night) night = repo.create({ id, state: opening() });

        const journal = manager.getRepository(Decision);
        const prev = await journal.findOneBy({ campaign: id, key: c.key });
        if (prev) {
          // Compare actor AND full canonicalized command (site order immaterial)
          if (
            prev.actor !== actor ||
            canonicalCommand(prev.command) !== canonicalCommand(c)
          ) {
            throw new ConflictException(
              "Command key already used for a different decision.",
            );
          }
          replayed = true;
          // Return the ORIGINAL committed response snapshot, not current state!
          return view(prev.snapshot);
        }

        night.state = decide(night.state, c, actor);
        await repo.save(night);
        await journal.insert({
          campaign: id,
          version: night.state.version,
          key: c.key,
          actor,
          command: c,
          snapshot: night.state,
          at: new Date().toISOString(),
        });
        return view(night.state);
      });

    const op = url ? run() : this.tail.then(run);
    if (!url) {
      this.tail = op.then(
        () => {},
        () => {},
      );
    }

    const result = await op;
    if (!replayed) {
      commits.inc({ action: c.action });
      if (cache?.isReady) {
        await cache.del(`campaign:${id}:live`).catch(() => null);
      }
    }
    return result;
  }
}
