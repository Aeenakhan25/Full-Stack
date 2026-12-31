const fs = require("node:fs");
const path = require("node:path");

const sky = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/sky.json"), "utf8"),
);
const model = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/model.json"), "utf8"),
);
const meridian = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/meridian.json"), "utf8"),
);

// Independent implementation from exam specification only (does NOT import src/)
function prob(s) {
  const [s0, s1, s2, s3] = model.featureScale;
  const z =
    (1 / s0) * model.w[0] +
    (s.cloud / s1) * model.w[1] +
    (s.humidity / s2) * model.w[2] +
    (s.wind / s3) * model.w[3];
  return 1 / (1 + Math.exp(-z));
}

function predictChord(s, h, v) {
  const d = Math.abs(s.y - h.centre);
  if (d >= h.radius) return null;
  const L = Math.sqrt(h.radius * h.radius - d * d);
  return {
    start: Math.round((1000 * (s.x - L)) / v) || 0,
    end: Math.round((1000 * (s.x + L)) / v) || 0,
    durationMs: (2000 * L) / v,
  };
}

function scorePlan(world, ids) {
  const sites = world.stations.filter((s) => ids.includes(s.id));
  const totalW = world.hypotheses.reduce((a, h) => a + h.weight, 0);
  let score = 0;
  for (let i = 0; i < world.hypotheses.length; i++) {
    for (let j = i + 1; j < world.hypotheses.length; j++) {
      const a = world.hypotheses[i];
      const b = world.hypotheses[j];
      const dist = sites.filter(
        (s) =>
          Boolean(predictChord(s, a, world.speed)) !==
          Boolean(predictChord(s, b, world.speed)),
      );
      const zoneMax = {};
      for (const s of dist) {
        const q = prob(s);
        zoneMax[s.zone] = Math.max(zoneMax[s.zone] ?? 0, q);
      }
      let prod = 1;
      for (const m of Object.values(zoneMax)) prod *= 1 - m;
      score += ((1 - prod) * a.weight * b.weight) / (totalW * totalW);
    }
  }
  return {
    sites: ids.slice().sort(),
    cost: sites.reduce((a, s) => a + s.cost, 0),
    score,
  };
}

function bruteForceOptimum(world, exclude = []) {
  const pool = world.stations
    .filter((s) => !exclude.includes(s.id))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  let best = null;
  let examined = 0;

  function cmpAsc(a, b) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    }
    return a.length - b.length;
  }

  function rec(idx, cur, cost) {
    if (cur.length > 0) {
      const cand = scorePlan(world, cur);
      examined++;
      if (
        !best ||
        cand.score > best.score + 1e-9 ||
        (Math.abs(cand.score - best.score) <= 1e-9 &&
          (cand.cost < best.cost ||
            (cand.cost === best.cost &&
              (cand.sites.length < best.sites.length ||
                (cand.sites.length === best.sites.length &&
                  cmpAsc(cand.sites, best.sites) < 0)))))
      ) {
        best = cand;
      }
    }
    if (cur.length === world.limit) return;
    for (let i = idx; i < pool.length; i++) {
      if (cost + pool[i].cost <= world.budget) {
        rec(i + 1, [...cur, pool[i].id], cost + pool[i].cost);
      }
    }
  }
  rec(0, [], 0);
  return { ...best, examined };
}

function greedyPolicy(world, exclude = [], minProb = 0) {
  const sorted = [...world.stations]
    .filter((s) => !exclude.includes(s.id) && prob(s) > minProb)
    .sort((a, b) => prob(b) - prob(a) || (a.id < b.id ? -1 : 1));
  let left = world.budget;
  const ids = [];
  for (const s of sorted) {
    if (ids.length === world.limit) break;
    if (s.cost <= left) {
      ids.push(s.id);
      left -= s.cost;
    }
  }
  return ids.length ? scorePlan(world, ids) : { sites: [], cost: 0, score: 0 };
}

function inferIndependent(world, reports) {
  const logRows = world.hypotheses.map((h) => {
    let lv = Math.log(h.weight);
    for (const r of reports) {
      const s = world.stations.find((x) => x.id === r.station);
      const pred = predictChord(s, h, world.speed);
      if (r.kind === "HIT") {
        const cs = r.start - s.clock;
        const ce = r.end - s.clock;
        if (pred) {
          const a = cs - pred.start;
          const b = ce - pred.end;
          lv += Math.log(0.98) - (a * a + b * b) / (2 * 200 * 200);
        } else {
          lv += Math.log(0.02);
        }
      } else if (r.kind === "MISS") {
        lv += Math.log(pred !== null ? 0.02 : 0.98);
      }
    }
    return { id: h.id, centre: h.centre, radius: h.radius, lv };
  });
  const maxLv = Math.max(...logRows.map((x) => x.lv));
  const exps = logRows.map((x) => Math.exp(x.lv - maxLv));
  const sum = exps.reduce((a, b) => a + b, 0);
  const clear = reports.filter((r) => r.kind !== "CLOUD").length;
  const ranking = logRows
    .map((x, i) => ({
      id: x.id,
      centre: x.centre,
      radius: x.radius,
      p: Number((exps[i] / sum).toFixed(6)),
    }))
    .sort((a, b) => b.p - a.p || (a.id < b.id ? -1 : 1));
  return {
    clear,
    verdict: clear >= 2 && ranking[0].p >= 0.8 ? ranking[0].id : "Inconclusive",
    sum: Number(exps.reduce((a, b) => a + b / sum, 0).toFixed(9)),
    ranking,
  };
}

// Execute Meridian
const midReports = [
  { station: "Bannu", kind: "MISS", revision: 1 },
  { station: "Dadu", kind: "HIT", start: -1490, end: 10, revision: 1 },
];
const finalReports = [
  { station: "Bannu", kind: "MISS", revision: 1 },
  { station: "Dadu", kind: "HIT", start: -1490, end: 10, revision: 1 },
  { station: "Jhelum", kind: "HIT", start: -140, end: 1340, revision: 1 },
  { station: "Kaghan", kind: "MISS", revision: 1 },
  { station: "Gul", kind: "HIT", start: -1325, end: 1175, revision: 2 },
];
const cloudReports = finalReports.map((r) => ({
  station: r.station,
  kind: "CLOUD",
  revision: r.revision,
}));

const opt14 = bruteForceOptimum(sky);
const opt15 = bruteForceOptimum({ ...sky, budget: 15 });
const optExcludeFirst = bruteForceOptimum(sky, [opt14.sites[0]]);
const greedy14 = greedyPolicy(sky);
const threshold70 = greedyPolicy(sky, [], 0.7);

const results = {
  stations: sky.stations.map((s) => ({
    id: s.id,
    zone: s.zone,
    cost: s.cost,
    clock: s.clock,
    clearProb: Number(prob(s).toFixed(4)),
  })),
  budget14: {
    optimum: { ...opt14, score: Number(opt14.score.toFixed(6)) },
    greedy: { ...greedy14, score: Number(greedy14.score.toFixed(6)) },
    threshold70: { ...threshold70, score: Number(threshold70.score.toFixed(6)) },
    excludedSite: opt14.sites[0],
    optimumWithoutExcluded: {
      ...optExcludeFirst,
      score: Number(optExcludeFirst.score.toFixed(6)),
    },
  },
  budget15: {
    optimum: { ...opt15, score: Number(opt15.score.toFixed(6)) },
    scoreGainFromExtraCredit: Number((opt15.score - opt14.score).toFixed(6)),
  },
  meridian: {
    mid: inferIndependent(sky, midReports),
    final: inferIndependent(sky, finalReports),
    allCloud: inferIndependent(sky, cloudReports),
  },
};

fs.writeFileSync(
  path.join(__dirname, "../data/verification_results.json"),
  JSON.stringify(results, null, 2) + "\n",
);
console.log(JSON.stringify(results, null, 2));
