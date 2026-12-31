# Operations Guide — Umbra Observatory

## 1. Clean Launch (Local Laptop Profile)
```bash
npm ci
npm run build
npm test
npm start
```
- Console URL: `http://127.0.0.1:3000/`
- Local accounts: `director / director-local`, `observer / observer-local`, `analyst / analyst-local`.
- Verification commands (while server is running):
```bash
npm run smoke
npm run field
npm run load
node scripts/independent-check.cjs
node scripts/second-site-debate.cjs
npm run evaluate
```

## 2. Clean Launch (Docker Compose Network Profile)
```bash
node scripts/setup.cjs
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```
- NGINX edge load balancer: `http://127.0.0.1:8080/` (distributes across `east` and `west` replicas; `X-Node` header identifies handling replica).
- Prometheus: `http://127.0.0.1:9090/` (with `ops/alerts.yml` loaded).
- Grafana: `http://127.0.0.1:3100/` (`admin` / `GRAFANA_PASSWORD` from `.env`).
- PostgreSQL and Redis are kept strictly off public ports.

## 3. Redis Cache Design
- **Live key**: `campaign:<id>:live` (TTL `20s`), invalidated immediately after any newly committed decision.
- **Historical key**: `campaign:<id>:v:<cut>` (TTL `300s`). Because committed decisions are immutable, historical `?at=N` reads never collide with or return live state.
- **Fallback**: `disableOfflineQueue: true`; if Redis is down, reads fall through directly to PostgreSQL and decisions continue uninterrupted (higher DB load and latency). Database outages return `503 Service Unavailable` rather than mimicking an empty campaign.

## 4. PostgreSQL Locking & Idempotency
- **Single-transaction commit**: Each accepted decision validates state, updates `campaign`, inserts into `decision`, and returns the new snapshot inside one transaction.
- **Lock order & bounded wait**:
  1. `SET LOCAL lock_timeout = '5s'`
  2. `SELECT pg_advisory_xact_lock(hashtext($1))` (serializes concurrent writes even when a campaign has no prior row; unrelated campaigns proceed in parallel)
  3. `SELECT ... FOR UPDATE` on `campaign` row
- **Idempotency**: Duplicate `(campaign, key)` returns the **original committed snapshot** if `actor` and canonicalized command (sorted `sites`) match; otherwise returns `409 Conflict`.
- **Indexing**: Unique composite indexes on `(campaign, version)` and `(campaign, key)` accelerate version/journal lookup (`Index Scan`) with negligible per-insert B-tree maintenance overhead.

## 5. Observability & Alerts (`ops/alerts.yml`)
- `UmbraReplicaDown` (critical): `count(up{job="umbra"} == 1) < 2` for `15s`. Action: inspect `docker compose ps`, restart replica. Recovery: both replicas `up` for `30s`.
- `UmbraHighLatencyP95` (warning): `p95 > 0.5s` for `1m`. Action: check cache hit ratio and DB lock waits.
- `UmbraHighErrorRate` (critical): `5xx > 1%` for `30s`. Action: correlate structured JSON logs by `X-Request-Id` (never logs passwords or Bearer tokens).

## 6. Offline Journal Replay & Rollback
```bash
node scripts/replay.cjs exports/<campaign>.json
node scripts/replay.cjs exports/<campaign>.json 4
```
Rollback in `ops/release.sh` automatically restores the previous immutable image digest stored in `$RELEASE_DIR/active` if health check or rehearsal fails.
