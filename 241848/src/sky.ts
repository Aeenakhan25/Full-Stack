import { readFileSync } from "node:fs";
import { BadRequestException } from "@nestjs/common";

export type Station = {
  id: string;
  x: number;
  y: number;
  zone: string;
  cost: number;
  clock: number;
  cloud: number;
  humidity: number;
  wind: number;
};

export type Body = {
  id: string;
  centre: number;
  radius: number;
  weight: number;
};

export type Sky = {
  speed: number;
  budget: number;
  limit: number;
  stations: Station[];
  hypotheses: Body[];
};

export type Report = {
  station: string;
  kind: "HIT" | "MISS" | "CLOUD";
  start?: number;
  end?: number;
  revision: number;
};

export type Model = {
  version: string;
  selectedModel?: string;
  featureOrder?: string[];
  featureScale?: number[];
  w: number[];
  constantRate?: number;
  cloudTable?: number[];
  brier: number;
  devBrier?: number;
  trainingRows: number;
  split?: Record<string, string>;
  seed?: number;
  modelCard?: Record<string, unknown>;
};

export const read = (name: string) =>
  JSON.parse(readFileSync("data/" + name + ".json", "utf8"));

export const sky: Sky = read("sky");
export const model: Model = read("model");

// Validate catalogue on startup so malformed inputs fail loudly in plain language.
export function validateCatalogue(world: Sky): void {
  if (!Number.isFinite(world.speed) || world.speed <= 0) {
    throw new Error("Catalogue speed must be a finite positive number (km/s).");
  }
  if (!Number.isFinite(world.budget) || world.budget <= 0) {
    throw new Error("Catalogue budget must be a finite positive number.");
  }
  if (!Number.isInteger(world.limit) || world.limit < 1) {
    throw new Error("Catalogue deployment limit must be a positive integer.");
  }
  if (!Array.isArray(world.stations) || world.stations.length === 0) {
    throw new Error("Catalogue must contain at least one station.");
  }
  if (!Array.isArray(world.hypotheses) || world.hypotheses.length === 0) {
    throw new Error("Catalogue must contain at least one candidate disk.");
  }

  const stationIds = new Set<string>();
  let hasAffordable = false;
  for (const s of world.stations) {
    if (!s.id || typeof s.id !== "string") {
      throw new Error("Every station must have a non-empty string identifier.");
    }
    if (stationIds.has(s.id)) {
      throw new Error(`Duplicate station identifier: ${s.id}.`);
    }
    stationIds.add(s.id);
    for (const [field, val] of [
      ["x", s.x],
      ["y", s.y],
      ["cost", s.cost],
      ["clock", s.clock],
      ["cloud", s.cloud],
      ["humidity", s.humidity],
      ["wind", s.wind],
    ] as const) {
      if (!Number.isFinite(val)) {
        throw new Error(`Station ${s.id} has non-finite ${field}.`);
      }
    }
    if (!s.zone || typeof s.zone !== "string") {
      throw new Error(`Station ${s.id} must have a weather zone.`);
    }
    if (s.cost <= 0) {
      throw new Error(`Station ${s.id} cost must be positive.`);
    }
    if (s.cloud < 0 || s.cloud > 100) {
      throw new Error(`Station ${s.id} cloud cover must be between 0 and 100.`);
    }
    if (s.humidity < 0 || s.humidity > 100) {
      throw new Error(`Station ${s.id} humidity must be between 0 and 100.`);
    }
    if (s.wind < 0) {
      throw new Error(`Station ${s.id} wind speed cannot be negative.`);
    }
    if (s.cost <= world.budget) hasAffordable = true;
  }
  if (!hasAffordable) {
    throw new Error("No station is affordable within the catalogue budget.");
  }

  const bodyIds = new Set<string>();
  for (const h of world.hypotheses) {
    if (!h.id || typeof h.id !== "string") {
      throw new Error("Every candidate disk must have a non-empty string identifier.");
    }
    if (bodyIds.has(h.id)) {
      throw new Error(`Duplicate candidate disk identifier: ${h.id}.`);
    }
    bodyIds.add(h.id);
    if (!Number.isFinite(h.centre)) {
      throw new Error(`Candidate ${h.id} has non-finite centre.`);
    }
    if (!Number.isFinite(h.radius) || h.radius <= 0) {
      throw new Error(`Candidate ${h.id} radius must be positive.`);
    }
    if (!Number.isFinite(h.weight) || h.weight <= 0) {
      throw new Error(`Candidate ${h.id} prior weight must be positive.`);
    }
  }
}

validateCatalogue(sky);

function sigmoid(z: number): number {
  if (z >= 0) return 1 / (1 + Math.exp(-z));
  const e = Math.exp(z);
  return e / (1 + e);
}

// Uses the exact featureScale exported by scripts/train.cjs (no train/serve skew).
export function probability(s: Station): number {
  if (
    !Number.isFinite(s.cloud) ||
    !Number.isFinite(s.humidity) ||
    !Number.isFinite(s.wind) ||
    s.cloud < 0 ||
    s.cloud > 100 ||
    s.humidity < 0 ||
    s.humidity > 100 ||
    s.wind < 0
  ) {
    throw new BadRequestException(`Invalid weather measurements for station ${s.id}`);
  }
  const [s0, s1, s2, s3] = model.featureScale ?? [1, 100, 100, 25];
  const x = [1 / s0, s.cloud / s1, s.humidity / s2, s.wind / s3];
  const z = x.reduce((a, b, i) => a + b * model.w[i], 0);
  return sigmoid(z);
}

// Contact geometry: classify strictly from exact distance d < R BEFORE rounding.
export function chord(s: Station | Pick<Station, "x" | "y">, h: Pick<Body, "centre" | "radius">, v: number) {
  const d = Math.abs(s.y - h.centre);
  if (d >= h.radius) return null; // tangent (d === R) or outside is a MISS
  const half = Math.sqrt(h.radius * h.radius - d * d);
  // JS Math.round rounds exact .5 toward +infinity; || 0 normalizes -0 to 0.
  const start = Math.round((1000 * (s.x - half)) / v) || 0;
  const end = Math.round((1000 * (s.x + half)) / v) || 0;
  const durationMs = (2000 * half) / v; // exact unrounded positive duration
  return { start, end, durationMs };
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareIdLists(a: string[], b: string[]): number {
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const cmp = compareAscii(a[i], b[i]);
    if (cmp !== 0) return cmp;
  }
  return a.length - b.length;
}

export function cleanIds(raw: string[] | string): string[] {
  const arr = Array.isArray(raw) ? raw : raw.split(",");
  return arr.map((x) => x.trim()).filter(Boolean);
}

// Evaluate a candidate deployment using weather-zone correlated thresholds:
// within each zone, m = max(q) among distinguishing stations;
// across independent zones, P(distinguished) = 1 - prod(1 - m).
export function evaluate(world: Sky, rawIds: string[]) {
  const ids = cleanIds(rawIds);
  const uniqueIds = new Set(ids);
  if (uniqueIds.size !== ids.length) {
    throw new BadRequestException("Duplicate station selected");
  }
  const sites = world.stations
    .filter((s) => uniqueIds.has(s.id))
    .sort((a, b) => compareAscii(a.id, b.id));
  const cost = sites.reduce((n, s) => n + s.cost, 0);
  if (
    !sites.length ||
    sites.length !== ids.length ||
    cost > world.budget ||
    sites.length > world.limit
  ) {
    throw new BadRequestException("Invalid deployment");
  }

  const total = world.hypotheses.reduce((n, h) => n + h.weight, 0);
  let score = 0;
  const pairs = [];

  for (let i = 0; i < world.hypotheses.length; i++) {
    for (let j = i + 1; j < world.hypotheses.length; j++) {
      const a = world.hypotheses[i];
      const b = world.hypotheses[j];
      const ordered = compareAscii(a.id, b.id) <= 0 ? [a, b] : [b, a];
      const distinguishing = sites.filter(
        (s) =>
          Boolean(chord(s, ordered[0], world.speed)) !==
          Boolean(chord(s, ordered[1], world.speed)),
      );

      // Group distinguishing stations by weather zone and take max(q) per zone
      const zoneMax = new Map<string, number>();
      for (const s of distinguishing) {
        const q = probability(s);
        zoneMax.set(s.zone, Math.max(zoneMax.get(s.zone) ?? 0, q));
      }
      let prod = 1;
      const zones: Record<string, number> = {};
      for (const [zone, m] of zoneMax.entries()) {
        zones[zone] = m;
        prod *= 1 - m;
      }
      const p = 1 - prod;
      const gain = (p * ordered[0].weight * ordered[1].weight) / (total * total);
      pairs.push({
        left: ordered[0].id,
        right: ordered[1].id,
        sites: distinguishing.map((s) => s.id),
        zones,
        probability: p,
        gain,
      });
      score += gain;
    }
  }

  return {
    sites: sites.map((s) => s.id),
    cost,
    unusedCredits: world.budget - cost,
    score,
    pairs,
  };
}

const TIE_EPS = 1e-9;

// Exact branch search with exam tie-breaking:
// 1) highest score (within 1e-9 is tied)
// 2) lowest cost
// 3) fewest stations
// 4) lexicographically earliest sorted sequence (ASCII)
export function search(world: Sky, excluded: string[] = []) {
  const excl = new Set(cleanIds(excluded));
  const pool = world.stations
    .filter((s) => !excl.has(s.id))
    .sort((a, b) => compareAscii(a.id, b.id));

  let best: ReturnType<typeof evaluate> | undefined;
  let examined = 0;

  function isBetter(cand: ReturnType<typeof evaluate>, cur: ReturnType<typeof evaluate>) {
    if (cand.score > cur.score + TIE_EPS) return true;
    if (Math.abs(cand.score - cur.score) <= TIE_EPS) {
      if (cand.cost !== cur.cost) return cand.cost < cur.cost;
      if (cand.sites.length !== cur.sites.length) {
        return cand.sites.length < cur.sites.length;
      }
      return compareIdLists(cand.sites, cur.sites) < 0;
    }
    return false;
  }

  function visit(from: number, ids: string[], cost: number) {
    if (ids.length > 0) {
      const p = evaluate(world, ids);
      examined++;
      if (!best || isBetter(p, best)) {
        best = p;
      }
    }
    if (ids.length === world.limit) return;
    for (let i = from; i < pool.length; i++) {
      const s = pool[i];
      if (s.cost + cost <= world.budget) {
        visit(i + 1, [...ids, s.id], s.cost + cost);
      }
    }
  }

  visit(0, [], 0);
  if (!best) {
    throw new BadRequestException("No feasible deployment exists after exclusions");
  }
  return { ...best, examined };
}

// Posterior inference in log-space for numerical stability under extreme evidence.
// Fixes: (1) clock offset sign (network = local - clock), (2) start === 0 MISS falsiness bug.
export function infer(world: Sky, reports: Report[]) {
  const logRows = world.hypotheses.map((h) => {
    let logValue = Math.log(h.weight);
    const factors = reports.map((r) => {
      const station = world.stations.find((s) => s.id === r.station);
      if (!station) {
        throw new BadRequestException(`Unknown station in report: ${r.station}`);
      }
      const prediction = chord(station, h, world.speed);
      let logL = 0;
      let likelihood = 1;
      let correctedStart: number | undefined;
      let correctedEnd: number | undefined;

      if (r.kind === "HIT") {
        correctedStart = r.start! - station.clock;
        correctedEnd = r.end! - station.clock;
        if (prediction) {
          const a = correctedStart - prediction.start;
          const b = correctedEnd - prediction.end;
          const exponent = -(a * a + b * b) / (2 * 200 * 200);
          logL = Math.log(0.98) + exponent;
          likelihood = 0.98 * Math.exp(exponent);
        } else {
          logL = Math.log(0.02);
          likelihood = 0.02;
        }
      } else if (r.kind === "MISS") {
        // Explicit null check so prediction.start === 0 is never treated as falsy!
        likelihood = prediction !== null ? 0.02 : 0.98;
        logL = Math.log(likelihood);
      } else {
        // CLOUD carries likelihood factor 1
        likelihood = 1;
        logL = 0;
      }

      logValue += logL;
      return {
        station: r.station,
        kind: r.kind,
        likelihood,
        correctedStart,
        correctedEnd,
        predictedStart: prediction?.start ?? null,
        predictedEnd: prediction?.end ?? null,
      };
    });

    return { ...h, logValue, factors };
  });

  // Log-sum-exp stabilization prevents 0/0 = NaN
  const maxLog = Math.max(...logRows.map((r) => r.logValue));
  const scaled = logRows.map((r) => Math.exp(r.logValue - maxLog));
  const sum = scaled.reduce((a, b) => a + b, 0);

  return logRows
    .map((h, i) => ({
      id: h.id,
      centre: h.centre,
      radius: h.radius,
      weight: h.weight,
      value: scaled[i],
      p: scaled[i] / sum,
      factors: h.factors,
    }))
    .sort((a, b) => b.p - a.p || compareAscii(a.id, b.id));
}
