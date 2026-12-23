# Guildmaster

Guildmaster is an original browser-based fantasy guild-management game. Found a guild, recruit members, train attributes and send members on timed solo missions. Progress is resolved by the server, including when the player is away.

**Development status (2026-12-23): MS2 — First Playable Vertical Slice. DEV-001–022 accepted; DEV-023 (Q2 integrated gate) is next.** A restricted Railway staging build is deployed for invited testers, not a public release or production-ready game. See the [living roadmap](docs/ROADMAP.md) and [latest gameplay acceptance](https://github.com/jerryokab/guildmaster/pull/44#issuecomment-7988084588).

## What works today

- Guild creation with name/banner, separate guild and member levels/XP, member capacity and gold.
- Three recruitment candidates, first free hire, subsequent paid hires when eligible; Knight starter class with Strength, Agility and Intelligence.
- Free, timed training of each attribute, cancellation before completion and authoritative member status.
- Small starter mission pool (M001–M004; up to five logical slots), per-member eligibility, chance and risk before start, atomic start and durable activity timers.
- Server-side success/failure, temporary recovery, automatic gold/XP settlement, immutable mission reports and separate read status.
- Responsive English Guild, Members and Missions views with local countdown display, refresh and API catch-up after returning. No client-side gameplay simulation.

The full roster-adapted generator, urgent/decline/return features, choices/side objectives, equipment/inventory/shop, ads, additional content/classes, final artwork and real sign-in are **not** implemented or not yet accepted. DEV-023 must pass before MS3. The password-gated [Guildmaster Test](https://guildmaster-game-test.up.railway.app) is deployed; HTTPS health and service readiness verified, authenticated live gameplay and persistence QA still pending. The initial Basic-auth dialog did not appear in the owner's browser; PR #49 provided a normal sign-in form, but the owner reported Origin rejected on submit; the referrer-policy correction preserves the same provisioned credentials and exact Origin checks. Live sign-in pending. See [deployment and QA guide](docs/RAILWAY_TEST.md). No public production release.

## Local development

Requirements: Node 24 (see [.nvmrc](.nvmrc)), npm 11, Docker Compose with a local PostgreSQL 17 database. Clone the repository using your authorized GitHub account and run commands from its root.

1. `npm ci`
2. Copy `.env.example` to `.env` (`cp .env.example .env` in Bash; `Copy-Item .env.example .env` in PowerShell).
3. `docker compose up -d --wait db`. A fresh Compose volume initializes separate `guildmaster_dev` and `guildmaster_test` databases. If an existing volume lacks the test database, create it with a local administrator; never reset real data.
4. For ordinary development/worker smoke, run `npm run db:migrate` with `APP_ENV=development` and the local development database. The seven forward migrations are explicit; rerunning is safe. Do not edit applied migrations.

### Play the local test build

Use only the disposable local browser fixture with the dedicated test database. Do **not** start the ordinary API at the same time (both use port 3001).

**Terminal 1** — start the test fixture with a synthetic verified account, disposable migrated schema and registered catalog:

Bash (Linux/macOS):
```bash
APP_ENV=test node --env-file=.env --import tsx packages/test-support/src/browser-server.ts
```

PowerShell (Windows; command provided for local development, Windows is not yet a verified test platform):
```powershell
$env:APP_ENV = 'test'
node --env-file=.env --import tsx packages/test-support/src/browser-server.ts
```

**Terminal 2** — start the frontend:
```bash
npm run dev:web
```

Open http://127.0.0.1:5173/ while both processes are running. Create a guild, hire a member, train or start a mission, then return after its due time. The fixture uses a real isolated PostgreSQL schema and the same game services; API requests catch up due events. Reloading the browser retains the guild during this fixture session. Stopping the fixture normally drops its disposable schema, so restarting it creates a new synthetic account and guild. The synthetic session expires after one hour. This is not a persistent player account, a production login, a public preview or a test of a separate worker against that fixture schema. Do not expose it externally or use real player data.

### Ordinary development processes

- `npm run dev:api` — health-only composition at http://127.0.0.1:3001/api/health; game routes require an injected verified principal. `/foundation` in the web app exercises this health check. The health payload retains its original MS0 contract marker; it is not the current project milestone or a database health check.
- `npm run dev:web` — Vite on loopback port 5173 with the API proxy.
- `npm run dev:worker` — real durable due-event polling against the configured, explicitly migrated development DB. Not the disposable browser-fixture schema. Requires `DATABASE_URL`.
- `docker compose stop` — stop the database without removing its data.

## Verification

Run `npm run check` (typecheck, lint, unit tests and web build) and `npm run test:integration` (real isolated PostgreSQL; sets APP_ENV=test and never falls back to the dev DB).

For the complete Linux browser/process smoke, stop other local processes, ensure ports 3001/5173/9515 are free, use a matching Google Chrome/ChromeDriver, copy the local environment file and migrate the disposable development database, then run `bash scripts/smoke-environment.sh`. This checks the ordinary health/unavailable states and two separate local fixture journeys at desktop 1280px and emulated mobile 390px, including training, cancellation, offline completion, mission start/reload and report/read. The fixture advances time only in its test process; no production debug route.

Latest staging implementation: [PR #47](https://github.com/jerryokab/guildmaster/pull/47), [main CI #220](https://github.com/jerryokab/guildmaster/actions/runs/51338453621): 89 unit and 36 real PostgreSQL integration tests, Docker build and browser/process smoke; these are CI results, not live staging gameplay acceptance. Latest verified gameplay baseline: [Foundation CI #194](https://github.com/jerryokab/guildmaster/actions/runs/51303221611), 86 unit tests and 36 real PostgreSQL integration tests, desktop/mobile Chrome and process smoke passed. Physical mobile, full keyboard/200% zoom, recovery browser scenario, and the DEV-023 worker/restart/race/fault gate remain outstanding. See the [QA index](docs/qa/README.md).

## Repository guide

| Path | Purpose |
| --- | --- |
| `apps/web` | Responsive React UI |
| `apps/api` | Fastify health and injected owned game routes |
| `apps/worker` | Durable event polling |
| `packages/domain`, `packages/contracts`, `packages/application` | Rules, DTOs and verified-principal boundary |
| `packages/persistence` | PostgreSQL migrations, catalog registry, commands, activities, reports and event runner |
| `content/releases/ms1-v1` | Immutable starter catalog and balance; [content guide](content/README.md) |
| `packages/test-support`, `tests`, `scripts` | Isolated test fixtures, integration/unit tests and smoke |
| `docs` | [Roadmap](docs/ROADMAP.md), [design baseline](docs/design/README.md), [decisions](docs/decisions/README.md), [QA](docs/qa/README.md), [releases](docs/RELEASES.md) |

Follow [AGENTS.md](AGENTS.md) and the [GitHub workflow](docs/GITHUB_WORKFLOW.md): branch from current main, Q0 before story implementation, exact-head CI and documented review before merge, verify main afterward. No production deployment, paid external dependencies, or new gameplay rules without Product Owner approval.
