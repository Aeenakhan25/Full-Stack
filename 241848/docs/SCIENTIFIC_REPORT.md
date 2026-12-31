# Scientific Report — Umbra: The Night a Star Disappeared

## 1. Reference Frame & Contact Geometry
- Synthetic flat coordinate system loaded from `data/sky.json` (12 stations, 7 candidate disks `H1`–`H7`, speed `v = 8 km/s`, budget `14`, deployment limit `5`).
- Classification uses exact distance `d = |y - c|` **before** rounding: `d >= R` (including tangent `d === R`) is strictly a `MISS`.
- For `d < R`, half-chord `L = sqrt(R^2 - d^2)`, exact duration `2000*L/v` ms, contacts rounded once with `Math.round()` (exact `.5` toward `+∞`), normalized with `|| 0` to eliminate `-0`.
- Sanity check: `(0, 0)` with `R = 4 km`, `v = 8 km/s` produces `[-500, +500]` ms (`1000 ms` duration).
- Clock calibration: `local = network + clock`, therefore reconstruction computes `network = local - clock`.

## 2. Weather Forecasting (`logit-2`)
- **Strict temporal split**: Nights `1–75` (900 rows) train, `76–90` (180 rows) dev selection, `91–120` (360 rows) held-out final test.
- **Train/serve skew fixed**: Both `scripts/train.cjs` and `src/sky.ts` now share `featureScale = [1, 100, 100, 25]` exported inside `data/model.json`.
- **Three-model comparison** (lower Brier score is better):

| Model | Dev Brier (76–90) | Test Brier (91–120) | Selected? |
| --- | ---: | ---: | --- |
| Constant baseline | 0.249289 | 0.252583 | No |
| Empirical cloud table (5 bins) | 0.185386 | 0.189204 | No |
| Logistic regression (`logit-2`) | **0.174692** | **0.175549** | **Yes** |

- **Model card & limitations**: Trained on synthetic archive (`seed = 301`) with a `-0.4` log-odds shift after night 90. Predicts usable clear optical sky probability (not asteroid path). Must not be extrapolated to real astronomical sites with atmospheric turbulence, moonlight, or seasonal regimes outside the simulation.

## 3. Network Optimisation Under Zone Correlation
- Within a weather zone, stations share one uniform visibility threshold (`m = max(q)` among distinguishing stations). Across independent zones: `P(pair distinguished) = 1 - prod(1 - m)`.
- Tie-breaking: `1e-9` score tolerance -> lowest cost -> fewest stations -> earliest ASCII sorted ID list.

| Strategy (Budget) | Selected Stations | Cost | Plans Examined | Score |
| --- | --- | ---: | ---: | ---: |
| Optimum (14 cr) | Bannu, Chitral, Dadu, Jhelum, Kaghan | 14 | 996 | **0.368430** |
| Greedy by forecast (14 cr) | Astore, Chitral, Eagle, Kaghan | 14 | — | 0.280499 |
| Director >70% rule (14 cr) | Astore, Chitral, Eagle, Kaghan | 14 | — | 0.280499 |
| Without Bannu (14 cr) | Chitral, Dadu, Gul, Jhelum, Kaghan | 13 | 668 | 0.365174 |
| Optimum (15 cr, +1) | Bannu, Chitral, Dadu, Jhelum, Kaghan | 14 | 1,173 | **0.368430** (+0.000000) |

- **Why Greedy & >70% lose**: They spend 7 credits on `Astore` (92.9%) and `Eagle` (93.2%) in the same weather zone `W`, leaving `Jhelum` (42.6%, zone `E`) out even though `Jhelum` adds crucial independent geometric separation.
- **Extra credit finding**: Increasing budget from 14 to 15 credits yields **0.000000** additional score; the optimal 5-station network already costs 14 credits and saturates the 5-station limit.

## 4. The Second Site Debate (`data/second-site.json`)
Run `node scripts/second-site-debate.cjs` to reproduce. Moving `Boundary` from zone `Z1` to `Z2` (identical weather readings and weights):
- `[Anchor, Boundary]` rises from `0.209028` (zero gain over `[Anchor]` alone in `Z1`) to `0.223698` (`+0.014670`).
- `[Backup, Boundary]` rises from `0.247228` to `0.259214` (`+0.011986`).
- `[Anchor, Backup]` remains optimal at `0.275583` because geometric complementarity across distinct candidate pairs beats redundant weather coverage on the same pair under this model.

## 5. Campaign Meridian Reconstruction & Press Statement
Computed in log-space (sum-to-1 verified to `1.000000000`):
- **Mid-campaign (Bannu MISS, Dadu HIT)**: `H4 = 0.601428`, `H1 = 0.327232`, `clear = 2` -> **Inconclusive** (below 0.80 threshold).
- **Final sealed (after Jhelum HIT, Kaghan MISS, Gul v2 HIT)**: `H4 = 0.998215`, `H5 = 0.001527`, `H1 = 0.000227`, `clear = 5` -> **Supported: H4** (`centre = 0 km`, `radius = 10 km`).
- **All-CLOUD simulation**: `H4 = 0.220000` (exact normalized prior), `clear = 0` -> **Inconclusive**. Further clear readings at boundary-separating stations (`Dadu`, `Gul`, `Jhelum`) would be most informative.

> **Press Statement (Meridian):** Among the seven candidate disk models evaluated for synthetic Campaign Meridian, candidate **H4** (centre `0 km`, radius `10 km`) received `99.82%` posterior support from five clear observations (including revised local timing from Gul and clock-corrected contact intervals). This result reflects relative support inside the chosen family of circular constant-velocity disk models and should not be cited as a direct physical measurement of an asteroid's exact diameter.
