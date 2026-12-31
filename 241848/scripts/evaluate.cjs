const fs = require("node:fs");
const path = require("node:path");

const rows = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/nights.json"), "utf8"),
);
const model = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/model.json"), "utf8"),
);
const sky = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/sky.json"), "utf8"),
);

const stationZone = new Map(sky.stations.map((s) => [s.id, s.zone]));
const stationFilter = process.argv[2] || "";
const zoneFilter = process.argv[3] || "";

function sigmoid(z) {
  return z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z));
}

function predictLogit(s) {
  const [s0, s1, s2, s3] = model.featureScale;
  const x = [1 / s0, s.cloud / s1, s.humidity / s2, s.wind / s3];
  const z = x.reduce((acc, v, i) => acc + v * model.w[i], 0);
  return sigmoid(z);
}

function predictCloudTable(s) {
  const idx = Math.min(4, Math.max(0, Math.floor(s.cloud / 20)));
  return model.cloudTable[idx];
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
}

function summary(dataset, predictFn) {
  const bins = Array.from({ length: 5 }, (_, i) => ({
    band: i === 4 ? "[0.8, 1.0]" : `[${(i * 0.2).toFixed(1)}, ${((i + 1) * 0.2).toFixed(1)})`,
    items: [],
  }));
  let sqErr = 0;
  let usableSum = 0;
  for (const row of dataset) {
    const p = Math.min(1, Math.max(0, predictFn(row)));
    sqErr += (p - row.usable) ** 2;
    usableSum += row.usable;
    bins[Math.min(4, Math.floor(p * 5))].items.push({ p, y: row.usable });
  }
  return {
    n: dataset.length,
    brier: dataset.length ? Number((sqErr / dataset.length).toFixed(6)) : null,
    observedFraction: dataset.length
      ? Number((usableSum / dataset.length).toFixed(6))
      : null,
    bands: bins.map((b) => ({
      band: b.band,
      n: b.items.length,
      empty: b.items.length === 0,
      meanPredicted: b.items.length
        ? Number(mean(b.items.map((x) => x.p)).toFixed(6))
        : null,
      observedFraction: b.items.length
        ? Number(mean(b.items.map((x) => x.y)).toFixed(6))
        : null,
    })),
  };
}

const train = rows.filter((r) => r.night <= 90);
let test = rows.filter((r) => r.night > 90);
if (stationFilter) test = test.filter((r) => r.id === stationFilter);
if (zoneFilter) test = test.filter((r) => stationZone.get(r.id) === zoneFilter);

const constant = mean(train.map((s) => s.usable));

console.log(
  JSON.stringify(
    {
      modelVersion: model.version,
      filter: { station: stationFilter || "ALL", zone: zoneFilter || "ALL" },
      testCount: test.length,
      note:
        test.length < 40
          ? "Small sample size (< 40 rows): band estimates have wide sampling variance and should not drive model selection alone."
          : "Full or zone-level sample.",
      constant: summary(test, () => constant),
      logistic: summary(test, predictLogit),
      cloudTable: summary(test, predictCloudTable),
    },
    null,
    2,
  ),
);
