const fs = require("node:fs");
const { opening, decide, view } = require("../dist/night");

const file = process.argv[2];
if (!file) throw Error("Usage: node scripts/replay.cjs <journal.json> [cutVersion]");
const rows = JSON.parse(fs.readFileSync(file, "utf8"));
const cut = Number(process.argv[3] ?? rows.length);
if (!Number.isInteger(cut) || cut < 0 || cut > rows.length) {
  throw Error(`Unknown decision version ${cut} (journal has ${rows.length} entries)`);
}

let state = opening();
let earliestDivergence = null;

for (const event of rows.slice(0, cut)) {
  if (event.version !== state.version + 1) {
    earliestDivergence = {
      version: event.version,
      reason: `Expected version ${state.version + 1}, got ${event.version}`,
    };
    break;
  }
  state = decide(state, event.command, event.actor);
  if (
    event.snapshot &&
    (event.snapshot.phase !== state.phase ||
      event.snapshot.version !== state.version ||
      JSON.stringify([...event.snapshot.sites].sort()) !==
        JSON.stringify([...state.sites].sort()))
  ) {
    earliestDivergence = {
      version: event.version,
      reason: "Replayed state diverged from recorded snapshot",
      expected: event.snapshot,
      actual: state,
    };
    break;
  }
}

const v = view(state);
console.log(
  JSON.stringify(
    {
      campaign: rows[0]?.campaign ?? null,
      version: v.version,
      phase: v.phase,
      sites: v.sites,
      reports: v.reports,
      clearCount: v.clearCount,
      verdict: v.verdict,
      posterior: v.posterior.map((h) => ({
        id: h.id,
        centre: h.centre,
        radius: h.radius,
        p: Number(h.p.toFixed(6)),
      })),
      probabilitySum: Number(
        v.posterior.reduce((acc, h) => acc + h.p, 0).toFixed(9),
      ),
      earliestDivergence,
      matchesJournal: earliestDivergence === null,
    },
    null,
    2,
  ),
);
if (earliestDivergence) process.exitCode = 1;
