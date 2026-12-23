# Railway Test deployment (private; not production)

Status as of 2026-12-23: private Railway project [Guildmaster – Test](https://railway.com/project/8463df53-2e9f-4266-bf93-0987eb4fe887) and environment `test` created empty. Trial $5 credit explicitly approved by Product Owner, **zero actual charges**. Runtime implementation and tests pending PR acceptance; no deployment or public game link. Q2 remains pending DEV-023.

## Proposed runtime

Dockerfile builds the existing Vite client and uses the same server-side persistence/game rules and real event runner. Runtime image excludes local browser fixture and tests. Dedicated entry requires `APP_ENV=staging` and Railway environment name `test`; ordinary development/production guards remain. Both services run serialized forward-only migrations and immutable catalog registration. They use the separate PostgreSQL 17 instance and private host only. For this restricted staging, the migration/game/worker database credentials are initially shared; least-privilege separation and backup/restore remain required before production. No destructive reset or debug API.

HTTP Basic on HTTPS is a restricted staging adapter, **not production OIDC**. Unique explicitly provisioned tester usernames and high-entropy randomly generated 32-byte tokens; only SHA-256 token hashes (not human password hashes) in Railway variable `STAGING_TESTER_HASHES`. Configure a JSON object mapping usernames to lowercase 64-hex SHA-256 hashes. Do not commit credentials; distribute actual tokens privately through an approved channel. Usernames are stable staging identities: token rotation preserves progression, removed users are denied; never reassign another person's username. Provision verified accounts at startup, not fixtures. The API resolves the existing verified-principal capability, rejects wrong/missing auth and foreign origins, and protects game HTML/assets/API; health is non-sensitive. No public sign-up, cookie/session or production account recovery. This explicit restricted staging exception to ADR-0004 requires technical review before external exposure. HTTPS terminates at Railway; no exposed DB/worker ports.

## Configuration and deployment

1. Only after exact-head PR CI/review and postmerge main CI, use the existing private project. PostgreSQL 17 with persistent volume, database name dedicated to staging (Railway template's `railway` database is acceptable only on this separate instance). Disable public TCP proxy. Preserve the volume on redeploy.
2. Game and worker from reviewed main using the root Dockerfile. Both set `APP_ENV=staging`, `STAGING_DATABASE_NAME` to actual database name, `DATABASE_URL` using Railway private database reference. Set `STAGING_ROLE=game` or `worker`. Worker has no public domain or tester credentials. Railway supplies PORT for game. Conservative resource limits; no paid plan or card.
3. Reserve Railway HTTPS domain for game, set `STAGING_ORIGIN` to its exact HTTPS origin (no trailing slash), securely set `STAGING_TESTER_HASHES` before launch. Health check `/api/health`. No test database URL or local env.
4. Verify deployment revision, private database/network, auth challenge, bad credentials, foreign mutation origin, existing server ownership; actual recruit/train/mission, closed browser, report, reload/redeploy, persistent account/guild and exactly-once effect. Inspect worker logs and health, no secrets. Check actual resource usage, stop services before trial credit exhaustion or allow free-plan automatic stop rather than upgrade. No guarantee of continuous availability. Free plan may sleep or stop and next access catches up authoritative time.

## QA disposition

- Baseline DEV-022 accepted; Q0 scope PR #46 accepted, main CI #202 passed. Added unit coverage for credential parsing, denied routes, protected assets and POST origin gating; exact-head results pending.
- No live deployment, Docker image build, database persistence, separate worker restart or external security audit verified yet. Verify before marking test link delivered. No public release or Q2 pass.
