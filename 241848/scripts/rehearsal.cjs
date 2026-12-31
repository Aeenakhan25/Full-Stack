const assert = require("node:assert/strict");
const base = process.env.BASE_URL || "http://127.0.0.1:3000";
async function request(path, token, body) {
  const r = await fetch(base + "/" + path, {
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    method: body ? "POST" : "GET",
    body: body && JSON.stringify(body),
  });
  const v = await r.json();
  if (!r.ok) throw Error(JSON.stringify(v));
  return v;
}
async function login(name) {
  return (
    await request("login", "", {
      name,
      password:
        process.env[name.toUpperCase() + "_PASSWORD"] || name + "-local",
    })
  ).token;
}
async function run() {
  const director = await login("director"),
    observer = await login("observer"),
    analyst = await login("analyst");
  const id = "trial-" + Date.now(),
    path = "api/night/" + id;
  const sky = await request("api/sky", director),
    plan = await request("api/search", director);
  let current = await request(path, director);
  const send = async (token, action, data = {}) => {
    current = await request(path, token, {
      action,
      version: current.version,
      key: crypto.randomUUID(),
      ...data,
    });
  };
  await send(director, "plan", { sites: plan.sites });
  await send(director, "lock");
  for (const station of plan.sites) {
    const s = sky.stations.find((x) => x.id === station),
      c = s.predictions[1];
    await send(observer, "report", {
      station,
      revision: 1,
      ...(c
        ? { kind: "HIT", start: c.start + s.clock, end: c.end + s.clock }
        : { kind: "MISS" }),
    });
  }
  await send(director, "seal");
  const journal = await request(path + "/events", analyst);
  assert.equal(current.phase, "Sealed");
  assert.equal(journal.length, current.version);
  console.log({
    id,
    phase: current.phase,
    entries: journal.length,
    sites: current.sites,
  });
}
module.exports = { login, request };
if (require.main === module)
  run().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
