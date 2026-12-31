const fs = require("node:fs");
const { request, login } = require("./rehearsal.cjs");
const actions = JSON.parse(
  fs.readFileSync(process.argv[2] || "data/meridian.json"),
);
async function run() {
  const name = process.argv[3] || "meridian-" + Date.now();
  if (!/^[a-z0-9-]{1,40}$/.test(name)) throw Error("Invalid campaign name");
  const path = "api/night/" + name;
  const users = {
    director: await login("director"),
    observer: await login("observer"),
  };
  let state = await request(path, users.director);
  if (state.version) throw Error("Use an unopened campaign");
  for (const action of actions) {
    const actor = action.action === "report" ? "observer" : "director";
    state = await request(path, users[actor], {
      ...action,
      key: crypto.randomUUID(),
      version: state.version,
    });
    console.log(name, state.version, state.phase, action.station || "");
  }
  const journal = await request(path + "/events", users.director);
  fs.mkdirSync("exports", { recursive: true });
  fs.writeFileSync(
    "exports/" + name + ".json",
    JSON.stringify(journal, null, 2),
  );
}
run();
