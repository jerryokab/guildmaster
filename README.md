# Guildmaster
Private original fantasy guild-management game, MS1 Domain Foundation, DEV-006B persistence slice.

## Scope
Current implementation includes build infrastructure, health contract, local database connectivity, test harness and decision documents. Persistence includes account identity references, guild ownership, forward schema migrations, versioned content references, guild/member progression, base attributes and an append-only gold ledger. Actual rules, catalog activation and commands are not implemented. No game mechanics, real authentication, live ads, or public deployment. See docs/ROADMAP.md and docs/design/Greenlight-Review.md.

## Local development
Requires Node 24 (see .nvmrc), npm 11, and Docker Compose or equivalent local PostgreSQL 17 for DB tests. Install using the lockfile: `npm ci`. Copy `.env.example` to `.env` and start `docker compose up -d db`. The compose file initializes an isolated guildmaster_test database on a fresh volume; for an already-initialized local volume, create that database manually with a local administrator (never reset real data).

Use separate terminals in the project directory (commands work in a Node 24 shell):
- `npm run dev:api` — API health at http://127.0.0.1:3001/api/health
- `npm run dev:web` — connection check at http://127.0.0.1:5173
- `npm run dev:worker` — connectivity check, no real event execution

Apply the reviewed forward migrations to the local development database with `npm run db:migrate` (explicit APP_ENV=development, local guildmaster_dev only; no automatic API/worker migration). Rerunning is safe; do not edit an applied SQL migration. See ADR-0007/0008 and docs/qa/dev-006a.md / dev-006b.md.

Run `npm run check` for lint, typecheck, unit checks and web build. Run `npm run test:integration` with the local isolated test database running. Commands load local .env when present; test command sets APP_ENV=test, never falls back to the development database. The health endpoint checks API availability only, not database health. Worker requires DATABASE_URL. To stop the local database without deleting its data, use `docker compose stop`.

## Environment smoke
On a disposable Linux dev/CI environment with matching Google Chrome and ChromeDriver, initialized local Compose, and `.env` copied from `.env.example`, run `bash scripts/smoke-environment.sh` with ports 3001/5173/9515 free. It starts the API, Vite, worker and driver, tests desktop and mobile emulation plus unavailable API, then shuts down its processes. The CI job starts and removes its own disposable Compose project; do not delete normal development volumes. See docs/qa/foundation-setup.md. Browser checks do not prove physical device compatibility.

## Workflow
See AGENTS.md and docs/ROADMAP.md. Do not use the test credentials or dev harness in any production deployment.
