# Individual Work Record — Umbra (CS-301L Final)

**Student:** Aeena Khan (BSCS-5A)  
**Course:** CS-301L Full Stack Web Development Lab — Air University

## 1. Definition of Done
A feature or bug fix is complete when:
1. Implementation preserves published API contracts and passes `npm run check`.
2. Automated tests pass (`npm test`, 26 cases) and match independent calculations (`scripts/independent-check.cjs`).
3. Security boundaries (`400`, `401`, `403`, `409`, no secrets logged) are verified.
4. Docker/Prometheus/Grafana config and release notes are updated.

## 2. User Stories (Agile Summary)
- **US-01 (Geometry & Forecast):** As a director, I want tangent-safe contact predictions and skew-free weather probabilities so planning reflects the operating agreement.
- **US-02 (Zone-Aware Optimisation):** As a director, I want exact network optimisation accounting for weather-zone correlation and deterministic tie-breaking, plus greedy and >70% comparisons.
- **US-03 (Custody & Idempotency):** As an observer, I want strict revision enforcement, offline draft recovery, and safe command retries without double-advancing state.
- **US-04 (Reconstruction & Audit):** As an analyst, I want log-space posterior inference, frozen historical views, leave-one-out sensitivity checks, and offline journal replay.
- **US-05 (Operations & Observability):** As an operator, I want Redis cache isolation, PostgreSQL advisory locking, replica distribution headers, Prometheus alert rules, and repeatable load testing.

## 3. Three Key Engineering Decisions (ADRs)
1. **Scientific Assumption — Log-Space Posterior Inference (`src/sky.ts`)**:
   - *Constraint:* Extreme discordant HITs underflow raw floating-point products to `0 / 0 = NaN`.
   - *Options:* Raw products vs. arbitrary floor clamping vs. log-sum-exp normalization.
   - *Choice:* Log-sum-exp normalization. *Reconsider if:* exact symbolic probabilities are required.
2. **Cache Isolation — Separate Live & Historical Redis Keys (`src/store.ts`)**:
   - *Constraint:* Historical `?at=N` reads must never return stale live state.
   - *Options:* Disable caching vs. single key vs. `campaign:<id>:live` + `campaign:<id>:v:<cut>`.
   - *Choice:* Namespaced keys (`20s` live, `300s` immutable historical). *Reconsider if:* Redis memory grows large under high historical churn.
3. **Concurrency — Per-Campaign PostgreSQL Advisory Lock (`src/store.ts`)**:
   - *Constraint:* Two concurrent commands on an unopened campaign (no row yet) cannot both advance version 0 to 1.
   - *Options:* Global table lock vs. retry-on-unique-error vs. `pg_advisory_xact_lock(hashtext(id))` + `lock_timeout = '5s'`.
   - *Choice:* Per-campaign advisory lock with bounded wait. Unrelated campaigns stay non-blocking.

## 4. AI Assistance & Verification Log
AI tools were permitted by exam Instruction 1. Every generated calculation, bug fix, and model evaluation was independently checked by running:
- `node scripts/train.cjs` (verified `logit-2` dev/test Brier scores)
- `node scripts/independent-check.cjs` (verified Meridian posteriors, budget 14/15 optima, greedy, >70% rule, and all-CLOUD)
- `node scripts/second-site-debate.cjs` (verified zone-move score delta)

## 5. Self-Review Checklist
- Excluded `node_modules/`, `dist/`, `public/`, `.env`, `*.sqlite*`, and credentials.
- Preserved all starter interfaces and `data/` format.
- Documented every planted starter defect fixed and the exact viva reasoning behind each fix.
