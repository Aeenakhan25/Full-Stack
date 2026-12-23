# Lab 13: Docker Deployment & Complete CI/CD Pipeline

This document describes the containerized deployment and automated CI/CD pipeline for the **Chord Masters** full-stack e-commerce store (`React + Axios + NestJS + TypeORM + PostgreSQL 17`).

## 1. Docker Architecture

```mermaid
flowchart LR
  User["Browser (http://localhost:3000)"] --> App["chord-masters-app (Node 20 Alpine)<br/>NestJS API + React SPA"]
  App -->|"TypeORM + pg (port 5432)"| DB["chord-masters-db (PostgreSQL 17 Alpine)"]
  DB --> Vol[("chord_masters_pgdata<br/>Persistent Volume")]
```

### Multi-Stage Image (`Dockerfile`)
1. **Stage 1 (`builder`)**: Installs all dependencies with `npm ci`, builds the React SPA into `public/` and compiles NestJS into `dist/` via `npm run build:all`, then prunes devDependencies (`npm prune --omit=dev`).
2. **Stage 2 (`runner`)**: Copies only production `node_modules`, `dist/`, `public/`, and `scripts/docker-entrypoint.sh` onto `node:20-alpine`.
3. **Startup (`docker-entrypoint.sh`)**: Automatically runs `node dist/database/migrate.js`, `node dist/database/seed.js`, and starts `node dist/main.js`.
4. **Healthcheck**: Docker probes `http://localhost:3000/api/products` every 30s.

### Running Locally with Docker Compose
From `lab 13/chord-masters-api`:

```powershell
# Build image and start both PostgreSQL + App containers
docker compose up -d --build

# Check running containers and health status
docker compose ps

# View application logs (migrations, seeding, NestJS startup)
docker compose logs -f app

# Stop containers (keeps database volume)
docker compose down
```

---

## 2. Complete CI/CD Pipeline (`.github/workflows/lab13-cicd.yml`)

```mermaid
flowchart TD
  Trigger["Push / PR to main"] --> CI1["1. CI: Build & Typecheck<br/>(npm ci, tsc --noEmit, build:all)"]
  CI1 --> CI2["2. CI: Integration Test<br/>(PostgreSQL 17 service, migrate, seed, HTTP smoke tests)"]
  CI2 -->|"On push to main"| CD1["3. CD: Docker Build & Push<br/>(Multi-stage image -> ghcr.io)"]
  CD1 -->|"If DEPLOY_ENABLED=true"| CD2["4. CD: Deploy via SSH<br/>(docker compose pull & up -d)"]
```

### Pipeline Stages
| Stage | Job Name | Purpose |
| :--- | :--- | :--- |
| **1. Build & Typecheck** | `build-and-typecheck` | Installs dependencies, runs `tsc --noEmit`, and builds both React (`vite build`) and NestJS (`nest build`). |
| **2. Integration Tests** | `integration-test` | Spins up an ephemeral `postgres:17-alpine` service container, runs `db:check`, `db:migrate:prod`, `db:seed:prod`, starts the server, and verifies `/`, `/api/products`, `/api/reviews`, `/api/auth/login`, `/api/auth/me`, and `/api/cart`. |
| **3. Container Registry** | `docker-build-and-push` | Builds the multi-stage Docker image and pushes `:latest` and `:<git-sha>` to GitHub Container Registry (`ghcr.io`). |
| **4. Production Rollout** | `deploy` | Connects to the target host over SSH (when `DEPLOY_ENABLED=true` and SSH secrets are configured) and runs `docker compose pull app && docker compose up -d`. |
