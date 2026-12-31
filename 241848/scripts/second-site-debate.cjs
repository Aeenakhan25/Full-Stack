const fs = require("node:fs");
const path = require("node:path");

const debate = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/second-site.json"), "utf8"),
);
const model = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/model.json"), "utf8"),
);

function probability(s) {
  const [s0, s1, s2, s3] = model.featureScale;
  const x = [1 / s0, s.cloud / s1, s.humidity / s2, s.wind / s3];
  const z = x.reduce((a, b, i) => a + b * model.w[i], 0);
  return 1 / (1 + Math.exp(-z));
}

function chord(s, h, v) {
  const d = Math.abs(s.y - h.centre);
  if (d >= h.radius) return null;
  const half = Math.sqrt(h.radius * h.radius - d * d);
  return {
    start: Math.round((1000 * (s.x - half)) / v) || 0,
    end: Math.round((1000 * (s.x + half)) / v) || 0,
  };
}

function evaluate(world, ids) {
  const sites = world.stations.filter((s) => ids.includes(s.id));
  const cost = sites.reduce((n, s) => n + s.cost, 0);
  const total = world.hypotheses.reduce((n, h) => n + h.weight, 0);
  let score = 0;
  for (let i = 0; i < world.hypotheses.length; i++) {
    for (let j = i + 1; j < world.hypotheses.length; j++) {
      const a = world.hypotheses[i];
      const b = world.hypotheses[j];
      const dist = sites.filter(
        (s) => Boolean(chord(s, a, world.speed)) !== Boolean(chord(s, b, world.speed)),
      );
      const zoneMax = new Map();
      for (const s of dist) {
        const q = probability(s);
        zoneMax.set(s.zone, Math.max(zoneMax.get(s.zone) ?? 0, q));
      }
      let prod = 1;
      for (const m of zoneMax.values()) prod *= 1 - m;
      score += ((1 - prod) * a.weight * b.weight) / (total * total);
    }
  }
  return { sites: ids.slice().sort(), cost, score: Number(score.toFixed(6)) };
}

function enumerateAll(world) {
  const out = [];
  const n = world.stations.length;
  for (let mask = 1; mask < 1 << n; mask++) {
    const ids = [];
    let cost = 0;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        ids.push(world.stations[i].id);
        cost += world.stations[i].cost;
      }
    }
    if (ids.length <= world.limit && cost <= world.budget) {
      out.push(evaluate(world, ids));
    }
  }
  return out.sort((a, b) => b.score - a.score || a.cost - b.cost);
}

const same = enumerateAll(debate.sameZone);
const diff = enumerateAll(debate.differentZone);
console.log(
  JSON.stringify(
    {
      sameZoneBest: same[0],
      sameZoneAll: same,
      differentZoneBest: diff[0],
      differentZoneAll: diff,
      gainFromZoneMove: Number((diff[0].score - same[0].score).toFixed(6)),
    },
    null,
    2,
  ),
);
