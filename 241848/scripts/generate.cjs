const fs = require("node:fs");
let seed = 301;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const stations = [
  "Astore",
  "Bannu",
  "Chitral",
  "Dadu",
  "Eagle",
  "Fateh",
  "Gul",
  "Haro",
  "Indus",
  "Jhelum",
  "Kaghan",
  "Loralai",
].map((id, i) => ({
  id,
  x: ((i * 17) % 23) - 11,
  y: [-17, -13, -10, -8, -5, -2, 0, 2, 5, 8, 11, 15][i],
  zone: ["W", "W", "C", "C", "W", "E", "C", "E", "N", "E", "N", "N"][i],
  cost: [2, 3, 4, 2, 5, 3, 2, 5, 4, 2, 3, 2][i],
  clock: [40, -80, 160, 0, -30, 110, 50, -60, 90, 100, -10, -70][i],
  cloud: Math.floor(rand() * 88),
  humidity: Math.floor(rand() * 76 + 20),
  wind: Math.floor(rand() * 22),
}));
const hypotheses = [
  [-7, 6, 12],
  [-5, 9, 16],
  [-2, 7, 18],
  [0, 10, 22],
  [2, 8, 14],
  [6, 7, 11],
  [8, 6, 7],
].map(([centre, radius, weight], i) => ({
  id: "H" + (i + 1),
  centre,
  radius,
  weight,
}));
const archive = [];
for (let night = 1; night <= 120; night++)
  for (const s of stations) {
    let cloud = Math.floor(rand() * 100),
      humidity = Math.floor(rand() * 90 + 10),
      wind = Math.floor(rand() * 26);
    const p =
      1 /
      (1 +
        Math.exp(
          -(
            4.3 -
            0.052 * cloud -
            0.017 * humidity -
            0.054 * wind +
            (night > 90 ? -0.4 : 0)
          ),
        ));
    archive.push({
      night,
      id: s.id,
      cloud,
      humidity,
      wind,
      usable: +(rand() < p),
    });
  }
fs.writeFileSync("data/nights.json", JSON.stringify(archive, null, 2));
fs.writeFileSync(
  "data/sky.json",
  JSON.stringify(
    { speed: 8, budget: 14, limit: 5, stations, hypotheses },
    null,
    2,
  ),
);
