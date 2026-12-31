const { login, request } = require("./rehearsal.cjs");
const base = process.env.BASE_URL || "http://127.0.0.1:3000";

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const rank = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(sorted.length - 1, rank))];
}

async function timedFetch(path, token, body) {
  const t0 = performance.now();
  const r = await fetch(base + "/" + path, {
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  const node = r.headers.get("x-node") || "unknown";
  await r.text();
  return { ok: r.ok, status: r.status, ms: performance.now() - t0, node };
}

async function run() {
  const director = await login("director");
  const analyst = await login("analyst");
  const runId = Date.now();
  const sky = await request("api/sky", director);
  const plan = await request("api/search", director);

  // 1. Warm with 100 reads
  for (let i = 0; i < 100; i++) {
    await timedFetch("api/night/eclipse", analyst);
  }

  // 2. Measured workload: 1,000 operations across 20 concurrent clients
  //    (900 reads + 100 plan decisions on independent campaigns)
  const totalOps = 1000;
  const clients = 20;
  const perClient = totalOps / clients; // 50 ops each (5 writes + 45 reads)
  const readDurations = [];
  const writeDurations = [];
  const nodes = {};
  let unexpectedErrors = 0;
  let conflicts = 0;
  const started = performance.now();

  await Promise.all(
    Array.from({ length: clients }, async (_, ci) => {
      for (let j = 0; j < perClient; j++) {
        let res;
        if (j < 5) {
          const cid = `load-${runId}-${ci}-${j}`;
          res = await timedFetch(`api/night/${cid}`, director, {
            action: "plan",
            sites: plan.sites,
            key: `k-${ci}-${j}`,
            version: 0,
          });
          if (res.ok) writeDurations.push(res.ms);
        } else {
          res = await timedFetch("api/night/eclipse", analyst);
          if (res.ok) readDurations.push(res.ms);
        }
        nodes[res.node] = (nodes[res.node] || 0) + 1;
        if (!res.ok) {
          if (res.status === 409) conflicts++;
          else unexpectedErrors++;
        }
      }
    }),
  );

  const elapsedSec = (performance.now() - started) / 1000;
  readDurations.sort((a, b) => a - b);
  writeDurations.sort((a, b) => a - b);

  const report = {
    totalOps,
    clients,
    elapsedSeconds: Number(elapsedSec.toFixed(3)),
    throughputOpsPerSec: Number((totalOps / elapsedSec).toFixed(2)),
    reads: {
      ok: readDurations.length,
      p50ms: Number(percentile(readDurations, 50).toFixed(2)),
      p95ms: Number(percentile(readDurations, 95).toFixed(2)),
    },
    writes: {
      ok: writeDurations.length,
      p50ms: Number(percentile(writeDurations, 50).toFixed(2)),
      p95ms: Number(percentile(writeDurations, 95).toFixed(2)),
    },
    conflicts,
    unexpectedErrors,
    nodeDistribution: nodes,
    targetsMet:
      percentile(readDurations, 95) < 500 &&
      unexpectedErrors / totalOps < 0.01,
  };

  console.log(JSON.stringify(report, null, 2));
  if (unexpectedErrors > 0) process.exitCode = 1;
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
