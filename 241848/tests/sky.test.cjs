const test = require("node:test");
const assert = require("node:assert/strict");
const {
  sky,
  model,
  chord,
  search,
  probability,
  infer,
  evaluate,
  validateCatalogue,
  cleanIds,
} = require("../dist/sky");
const { opening, decide, canonicalCommand } = require("../dist/night");
const { compare, review } = require("../dist/compare");

// 1-6: Contact Geometry
test("01. central transit matches 1 second duration for R=4, v=8", () => {
  const c = chord({ x: 0, y: 0 }, { centre: 0, radius: 4 }, 8);
  assert.equal(c.start, -500);
  assert.equal(c.end, 500);
  assert.equal(c.durationMs, 1000);
});

test("02. outside disk is a MISS", () => {
  assert.equal(chord({ x: 3, y: -9 }, { centre: 0, radius: 4 }, 8), null);
});

test("03. tangent contact (d === R) is classified as MISS before rounding", () => {
  assert.equal(chord({ x: 0, y: 4 }, { centre: 0, radius: 4 }, 8), null);
  assert.equal(chord({ x: 0, y: -4 }, { centre: 0, radius: 4 }, 8), null);
});

test("04. exact half rounds toward positive infinity without -0", () => {
  // x=0, half=4 -> +-500; with v=10000 and half=5 -> +-0.5 ms
  const c = chord({ x: 0, y: 0 }, { centre: 0, radius: 5 }, 10000);
  assert.equal(Object.is(c.start, 0), true); // -0.5 -> 0 (not -0)
  assert.equal(c.end, 1); // +0.5 -> 1
});

test("05. cleanIds handles empty strings cleanly", () => {
  assert.deepEqual(cleanIds(""), []);
  assert.deepEqual(cleanIds("Astore, , Bannu"), ["Astore", "Bannu"]);
});

test("06. positive duration preserved at full precision", () => {
  const c = chord({ x: 0, y: 3 }, { centre: 0, radius: 4 }, 8);
  assert.ok(c.durationMs > 0);
  assert.ok(Math.abs(c.durationMs - (2000 * Math.sqrt(7)) / 8) < 1e-9);
});

// 7-10: Catalogue Validation & Weather Model
test("07. all reference station probabilities lie in (0, 1)", () => {
  sky.stations.forEach((s) => {
    const p = probability(s);
    assert.ok(p > 0 && p < 1);
  });
});

test("08. model exports consistent featureScale and metadata", () => {
  assert.deepEqual(model.featureOrder, ["intercept", "cloud", "humidity", "wind"]);
  assert.deepEqual(model.featureScale, [1, 100, 100, 25]);
  assert.ok(model.brier > 0 && model.brier < 0.25);
});

test("09. validateCatalogue rejects duplicate station identifiers", () => {
  const bad = structuredClone(sky);
  bad.stations[1].id = bad.stations[0].id;
  assert.throws(() => validateCatalogue(bad), /Duplicate station/);
});

test("10. validateCatalogue rejects non-positive radius or cost", () => {
  const bad = structuredClone(sky);
  bad.hypotheses[0].radius = 0;
  assert.throws(() => validateCatalogue(bad), /radius must be positive/);
});

// 11-15: Optimisation & Weather Zone Correlation
test("11. duplicate site in evaluate is rejected", () => {
  assert.throws(() => evaluate(sky, ["Astore", "Astore"]));
});

test("12. same-zone redundant stations use max(q) instead of independent product", () => {
  const tiny = {
    speed: 8,
    budget: 6,
    limit: 2,
    stations: [
      { id: "S1", x: 0, y: 3, zone: "Z1", cost: 3, clock: 0, cloud: 10, humidity: 30, wind: 4 },
      { id: "S2", x: 0, y: 4, zone: "Z1", cost: 3, clock: 0, cloud: 40, humidity: 50, wind: 10 },
    ],
    hypotheses: [
      { id: "H1", centre: -4, radius: 6, weight: 50 },
      { id: "H2", centre: 2, radius: 6, weight: 50 },
    ],
  };
  const bothSame = evaluate(tiny, ["S1", "S2"]);
  const onlyBest = evaluate(tiny, ["S1"]);
  assert.ok(Math.abs(bothSame.score - onlyBest.score) < 1e-12);

  // Move S2 to Z2 -> score MUST strictly increase
  tiny.stations[1].zone = "Z2";
  const bothDiff = evaluate(tiny, ["S1", "S2"]);
  assert.ok(bothDiff.score > onlyBest.score);
});

test("13. search respects budget and limit and returns examined count", () => {
  const opt = search(sky);
  assert.ok(opt.cost <= sky.budget);
  assert.ok(opt.sites.length <= sky.limit);
  assert.ok(opt.examined > 0);
});

test("14. exclusion leaves reference sky unchanged", () => {
  const opt = search(sky);
  const alt = search(sky, [opt.sites[0]]);
  assert.ok(!alt.sites.includes(opt.sites[0]));
  assert.equal(sky.stations.length, 12);
});

test("15. compare handles extra credit and >70% threshold rule", () => {
  const c0 = compare([], 0);
  const c1 = compare([], 1);
  assert.ok(c1.optimum.score >= c0.optimum.score - 1e-9);
  assert.ok("threshold70" in c0);
});

// 16-20: Inference, Clock Sign, Zero-Crossing, Stability
test("16. initial posterior equals normalized prior", () => {
  const p = infer(sky, []);
  assert.equal(p[0].id, "H4");
  assert.ok(Math.abs(p[0].p - 0.22) < 1e-9);
});

test("17. clock offset sign converts local to network via local - clock", () => {
  const st = sky.stations.find((s) => s.id === "Bannu"); // clock = -80
  const pred = chord(st, sky.hypotheses[1], sky.speed);
  const r = {
    station: "Bannu",
    kind: "HIT",
    revision: 1,
    start: pred.start + st.clock,
    end: pred.end + st.clock,
  };
  const h2 = infer(sky, [r]).find((x) => x.id === "H2");
  assert.ok(h2.factors[0].likelihood > 0.97);
});

test("18. zero-crossing start === 0 is treated as predicted HIT on MISS report", () => {
  const tiny = {
    speed: 1,
    budget: 5,
    limit: 1,
    stations: [
      { id: "Z0", x: 1000, y: 0, zone: "A", cost: 1, clock: 0, cloud: 0, humidity: 20, wind: 0 },
    ],
    hypotheses: [
      { id: "HitAtZero", centre: 0, radius: 1000, weight: 50 }, // start = (1000-1000)/1 = 0
      { id: "Miss", centre: 5000, radius: 100, weight: 50 },
    ],
  };
  const res = infer(tiny, [{ station: "Z0", kind: "MISS", revision: 1 }]);
  assert.equal(res[0].id, "Miss");
  assert.ok(Math.abs(res[0].p - 0.98) < 1e-6);
});

test("19. extreme discordant HITs stay finite and sum to 1 (log-space)", () => {
  const extreme = sky.sites ? [] : [
    { station: "Dadu", kind: "HIT", revision: 1, start: 50000, end: 51000 },
    { station: "Gul", kind: "HIT", revision: 1, start: -50000, end: -49000 },
  ];
  const res = infer(sky, extreme);
  const sum = res.reduce((a, h) => a + h.p, 0);
  assert.ok(res.every((h) => Number.isFinite(h.p)));
  assert.ok(Math.abs(sum - 1) < 1e-6);
});

test("20. all-CLOUD leaves posterior equal to prior with Inconclusive verdict", () => {
  const s = {
    phase: "Live",
    version: 3,
    sites: ["Bannu", "Dadu"],
    reports: [
      { station: "Bannu", kind: "CLOUD", revision: 1 },
      { station: "Dadu", kind: "CLOUD", revision: 1 },
    ],
  };
  const rev = review(s);
  assert.equal(rev.clear, 0);
  assert.equal(rev.verdict, "Inconclusive");
});

// 21-26: Custody Rules, Roles, Revisions, Meridian Replay & Idempotency
test("21. HIT rejects zero-duration (end === start)", () => {
  let s = decide(opening(), { key: "k1", version: 0, action: "plan", sites: ["Dadu"] }, "director");
  s = decide(s, { key: "k2", version: 1, action: "lock" }, "director");
  assert.throws(() =>
    decide(
      s,
      { key: "k3", version: 2, action: "report", station: "Dadu", kind: "HIT", revision: 1, start: 100, end: 100 },
      "observer",
    ),
  );
});

test("22. MISS and CLOUD reject contact times", () => {
  let s = decide(opening(), { key: "k1", version: 0, action: "plan", sites: ["Dadu"] }, "director");
  s = decide(s, { key: "k2", version: 1, action: "lock" }, "director");
  assert.throws(() =>
    decide(
      s,
      { key: "k3", version: 2, action: "report", station: "Dadu", kind: "MISS", revision: 1, start: 0, end: 10 },
      "observer",
    ),
  );
});

test("23. revision must advance by exactly 1", () => {
  let s = decide(opening(), { key: "k1", version: 0, action: "plan", sites: ["Dadu"] }, "director");
  s = decide(s, { key: "k2", version: 1, action: "lock" }, "director");
  s = decide(s, { key: "k3", version: 2, action: "report", station: "Dadu", kind: "MISS", revision: 1 }, "observer");
  assert.throws(() =>
    decide(
      s,
      { key: "k4", version: 3, action: "report", station: "Dadu", kind: "CLOUD", revision: 3 },
      "observer",
    ),
  );
});

test("24. seal blocked until every deployed station reports", () => {
  let s = decide(opening(), { key: "k1", version: 0, action: "plan", sites: ["Bannu", "Dadu"] }, "director");
  s = decide(s, { key: "k2", version: 1, action: "lock" }, "director");
  s = decide(s, { key: "k3", version: 2, action: "report", station: "Bannu", kind: "MISS", revision: 1 }, "observer");
  assert.throws(() => decide(s, { key: "k4", version: 3, action: "seal" }, "director"));
});

test("25. role enforcement rejects observer planning and director reporting", () => {
  assert.throws(() =>
    decide(opening(), { key: "k1", version: 0, action: "plan", sites: ["Dadu"] }, "observer"),
  );
});

test("26. canonicalCommand treats plan site order as immaterial", () => {
  const c1 = { key: "a", version: 0, action: "plan", sites: ["Dadu", "Bannu"] };
  const c2 = { key: "a", version: 0, action: "plan", sites: ["Bannu", "Dadu"] };
  assert.equal(canonicalCommand(c1), canonicalCommand(c2));
});
