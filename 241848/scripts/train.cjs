const fs = require("node:fs");
const path = require("node:path");

const rows = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../data/nights.json"), "utf8"),
);

// Fixed feature order & scales shared between training and serving (src/sky.ts)
const featureOrder = ["intercept", "cloud", "humidity", "wind"];
const featureScale = [1, 100, 100, 25];

function transform(s) {
  return [
    1 / featureScale[0],
    s.cloud / featureScale[1],
    s.humidity / featureScale[2],
    s.wind / featureScale[3],
  ];
}

function sigmoid(z) {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

function mean(arr) {
  return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
}

function brierSummary(dataset, predictFn) {
  const bins = Array.from({ length: 5 }, (_, i) => ({
    band: i === 4 ? "[0.8, 1.0]" : `[${(i * 0.2).toFixed(1)}, ${((i + 1) * 0.2).toFixed(1)})`,
    lower: Number((i * 0.2).toFixed(1)),
    upper: Number(((i + 1) * 0.2).toFixed(1)),
    items: [],
  }));

  let sqErr = 0;
  let usableSum = 0;
  for (const row of dataset) {
    const p = Math.min(1, Math.max(0, predictFn(row)));
    sqErr += (p - row.usable) ** 2;
    usableSum += row.usable;
    const idx = Math.min(4, Math.floor(p * 5));
    bins[idx].items.push({ p, y: row.usable });
  }

  return {
    n: dataset.length,
    brier: Number((sqErr / dataset.length).toFixed(6)),
    observedFraction: Number((usableSum / dataset.length).toFixed(6)),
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

function fitLogistic(dataset, epochs = 200, lr = 0.025) {
  const w = [0, 0, 0, 0];
  for (let epoch = 0; epoch < epochs; epoch++) {
    for (const s of dataset) {
      const xs = transform(s);
      const z = xs.reduce((acc, v, i) => acc + v * w[i], 0);
      const delta = s.usable - sigmoid(z);
      for (let i = 0; i < w.length; i++) {
        w[i] += lr * xs[i] * delta;
      }
    }
  }
  return w;
}

function fitCloudTable(dataset) {
  const buckets = [0, 0, 0, 0, 0];
  const counts = [0, 0, 0, 0, 0];
  for (const r of dataset) {
    const idx = Math.min(4, Math.max(0, Math.floor(r.cloud / 20)));
    buckets[idx] += r.usable;
    counts[idx] += 1;
  }
  // Laplace smoothing (+1, +2) prevents hard 0/1 probabilities on tiny bins
  return buckets.map((sum, i) => Number(((sum + 1) / (counts[i] + 2)).toFixed(6)));
}

function predictCloudTable(table, s) {
  const idx = Math.min(4, Math.max(0, Math.floor(s.cloud / 20)));
  return table[idx];
}

function predictLogit(w, s) {
  const xs = transform(s);
  return sigmoid(xs.reduce((acc, v, i) => acc + v * w[i], 0));
}

// Strict temporal split per exam paper (Page 3)
const train = rows.filter((r) => r.night >= 1 && r.night <= 75);
const dev = rows.filter((r) => r.night >= 76 && r.night <= 90);
const test = rows.filter((r) => r.night >= 91 && r.night <= 120);
const trainPlusDev = rows.filter((r) => r.night >= 1 && r.night <= 90);

// 1. Fit all 3 candidates on nights 1..75
const constantRate = mean(train.map((r) => r.usable));
const wDev = fitLogistic(train, 200, 0.025);
const cloudTableDev = fitCloudTable(train);

// 2. Compare on development split (nights 76..90)
const devComparison = {
  constant: brierSummary(dev, () => constantRate),
  logistic: brierSummary(dev, (s) => predictLogit(wDev, s)),
  cloudTable: brierSummary(dev, (s) => predictCloudTable(cloudTableDev, s)),
};

// Select best model by lowest Brier score on dev split
const selectedModel = Object.entries(devComparison).sort(
  (a, b) => a[1].brier - b[1].brier,
)[0][0];

// 3. Final refit on nights 1..90 (explicitly permitted by Page 3 after selection)
const finalConstant = mean(trainPlusDev.map((r) => r.usable));
const finalW = fitLogistic(trainPlusDev, 200, 0.025);
const finalCloudTable = fitCloudTable(trainPlusDev);

// 4. Held-out test evaluation (nights 91..120)
const testComparison = {
  constant: brierSummary(test, () => finalConstant),
  logistic: brierSummary(test, (s) => predictLogit(finalW, s)),
  cloudTable: brierSummary(test, (s) => predictCloudTable(finalCloudTable, s)),
};

const model = {
  version: "logit-2",
  selectedModel,
  featureOrder,
  featureScale,
  w: finalW,
  constantRate: Number(finalConstant.toFixed(6)),
  cloudTable: finalCloudTable,
  brier: testComparison.logistic.brier,
  devBrier: devComparison.logistic.brier,
  trainingRows: trainPlusDev.length,
  split: {
    train: "nights 1-75 (900 rows)",
    dev: "nights 76-90 (180 rows)",
    refit: "nights 1-90 (1080 rows)",
    test: "nights 91-120 (360 rows)",
  },
  seed: 301,
  hyperparameters: {
    algorithm: "online-sgd-logistic-regression",
    epochs: 200,
    learningRate: 0.025,
    deterministicOrder: true,
  },
  devComparison,
  testComparison,
  tolerance: 1e-6,
  reproduceCommand: "npm run train",
  modelCard: {
    population:
      "12 synthetic optical observing stations across 120 simulated nights (1,440 station-night records).",
    origin:
      "Generated deterministically with scripts/generate.cjs (seed 301) using a logistic ground-truth process with a -0.4 log-odds shift after night 90.",
    assumptions: [
      "Only pre-deployment weather measurements (cloud %, humidity %, wind m/s) are used.",
      "Unfamiliar sites are scored with the same global feature transformation; missing or invalid weather readings are rejected with 400 Bad Request.",
      "Label 1 means a reliable clear reading (either HIT or MISS); it does not predict asteroid path.",
    ],
    limitations:
      "Using this model outside this closed simulation (e.g., real astronomical sites with atmospheric turbulence, moonlight, or seasonal regimes not present in the synthetic archive) would be unjustified.",
  },
};

fs.writeFileSync(
  path.join(__dirname, "../data/model.json"),
  JSON.stringify(model, null, 2) + "\n",
);

console.log(
  JSON.stringify(
    {
      version: model.version,
      selectedModel: model.selectedModel,
      featureScale: model.featureScale,
      devBrier: {
        constant: devComparison.constant.brier,
        logistic: devComparison.logistic.brier,
        cloudTable: devComparison.cloudTable.brier,
      },
      testBrier: {
        constant: testComparison.constant.brier,
        logistic: testComparison.logistic.brier,
        cloudTable: testComparison.cloudTable.brier,
      },
    },
    null,
    2,
  ),
);
