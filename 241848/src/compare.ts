import { BadRequestException } from "@nestjs/common";
import { evaluate, probability, search, sky, infer, cleanIds } from "./sky";
import { State } from "./night";

export function compare(exclude: string[] | string, extra: number) {
  if (![0, 1].includes(extra)) {
    throw new BadRequestException("Invalid budget adjustment (must be 0 or 1).");
  }
  const excluded = cleanIds(exclude);
  const world = { ...sky, budget: sky.budget + extra };

  // Greedy policy: descending clear probability, tie-break by ASCII id
  const sortedByProb = [...world.stations].sort(
    (a, b) =>
      probability(b) - probability(a) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );

  let left = world.budget;
  const greedyIds: string[] = [];
  for (const s of sortedByProb) {
    if (greedyIds.length === world.limit) break;
    if (excluded.includes(s.id) || s.cost > left) continue;
    greedyIds.push(s.id);
    left -= s.cost;
  }

  // Director's 70% threshold proposal (same decreasing-forecast rule if too many qualify)
  let tLeft = world.budget;
  const thresholdIds: string[] = [];
  for (const s of sortedByProb) {
    if (probability(s) <= 0.7) continue;
    if (thresholdIds.length === world.limit) break;
    if (excluded.includes(s.id) || s.cost > tLeft) continue;
    thresholdIds.push(s.id);
    tLeft -= s.cost;
  }

  const optimum = search(world, excluded);
  const greedy = greedyIds.length ? evaluate(world, greedyIds) : null;
  const threshold70 = thresholdIds.length ? evaluate(world, thresholdIds) : null;

  return {
    budget: world.budget,
    excluded,
    optimum,
    greedy,
    threshold70: threshold70 ?? {
      sites: [],
      cost: 0,
      unusedCredits: world.budget,
      score: 0,
      note: "No station exceeds 70% forecast probability; policy makes no deployment.",
      pairs: [],
    },
    difference: optimum.score - (greedy?.score ?? 0),
  };
}

export function review(s: State, omit?: string) {
  const effectiveOmit = omit ? omit.trim() : "";
  const reports = effectiveOmit
    ? s.reports.filter((r) => r.station !== effectiveOmit)
    : s.reports;
  const ranking = infer(sky, reports);
  const clear = reports.filter((r) => r.kind !== "CLOUD").length;
  const verdict =
    clear >= 2 && ranking.length > 0 && ranking[0].p >= 0.8
      ? ranking[0].id
      : "Inconclusive";
  return {
    version: s.version,
    phase: s.phase,
    omitted: effectiveOmit || null,
    ranking,
    clear,
    verdict,
  };
}
