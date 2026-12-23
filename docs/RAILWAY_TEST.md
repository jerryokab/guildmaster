# Railway Test deployment (private; not production)

Status as of 2026-12-23: [Guildmaster Test](https://guildmaster-game-test.up.railway.app) deployed in [Guildmaster – Test](https://railway.com/project/8463df53-2e9f-4266-bf93-0987eb4fe887), environment `test`. Empty PostgreSQL 18 instance and volume replaced with PostgreSQL 17 after explicit owner approval. All three services online; game HTTPS health verified. Trial $5 credit explicitly authorized; no paid plan or added payment method. Actual ongoing usage must be monitored; free availability is not guaranteed. Live authenticated gameplay QA and Q2 remain pending.

## Implemented runtime

Dockerfile builds the existing Vite client and uses the same server-side persistence/game rules and real event runner. Runtime image excludes local browser fixture and tests. Dedicated entry requires `APP_ENV=staging` and Railway environment name `test`; ordinary development/production guards remain. Both services run serialized forward-only migrations and immutable catalog registration. They use the separate PostgreSQL 17 instance and private host only. For this restricted staging, the migration/game/worker database credentials are initially shared; least-privilege separation and backup/restore remain required before production. No destructive reset or debug API.

HTTP Basic on HTTPS is a restricted staging adapter, **not production OIDC**. Unique explicitly provisioned tester usernames and high-entropy randomly generated 32-byte tokens; only SHA-256 token hashes (not human password hashes) in Railway variable `STAGING_TESTER_HASHES`. Configure a JSON object mapping usernames to lowercase 64-hex SHA-256 hashes. Do not commit credentials; distribute actual tokens privately through an approved channel. Usernames are stable staging identities: token rotation preserves progression, removed users are denied; never reassign another person's username. Provision verified accounts at startup, not fixtures. The API resolves the existing verified-principal capability, rejects wrong/missing auth and foreign origins, and protects game HTML/assets/API; health is non-sensitive. No public sign-up, cookie/session or production account recovery. This explicit restricted staging exception to ADR-0004 was reviewed in PR #47; not a production authentication design. HTTPS terminates at Railway; no exposed DB/worker ports.

## Configuration and deployment

1. Only after exact-head PR CI/review and postmerge main CI, use the existing private project. PostgreSQL 17 with persistent volume, database name dedicated to staging (Railway template's `railway` database is acceptable only on this separate instance). Disable public TCP proxy. Preserve the volume on redeploy.
2. Game and worker from reviewed main using the root Dockerfile. Both set `APP_ENV=staging`, `STAGING_DATABASE_NAME` to actual database name, `DATABASE_URL` using Railway private database reference. Set `STAGING_ROLE=game` or `worker`. Worker has no public domain or tester credentials. Railway supplies PORT for game. Conservative resource limits; no paid plan or card.
3. Reserve Railway HTTPS domain for game, set `STAGING_ORIGIN` to its exact HTTPS origin (no trailing slash), securely set `STAGING_TESTER_HASHES` before launch. Health check `/api/health`. No test database URL or local env.
4. Verify deployment revision, private database/network, auth challenge, bad credentials, foreign mutation origin, existing server ownership; actual recruit/train/mission, closed browser, report, reload/redeploy, persistent account/guild and exactly-once effect. Inspect worker logs and health, no secrets. Check actual resource usage, stop services before trial credit exhaustion or allow free-plan automatic stop rather than upgrade. No guarantee of continuous availability. Free plan may sleep or stop and next access catches up authoritative time.

## Deployment evidence — 2026-12-23

- Code revision `196d54956da95bb105617b1ca3c2b5eacacbca9f` (merge PR #47); reviewed head `b65c63a4ba1bd83c6d9181e639cb278e7969d91a`, [PR CI #219](https://github.com/jerryokab/guildmaster/actions/runs/51335227692), [main CI #220](https://github.com/jerryokab/guildmaster/actions/runs/51338453621), [review](https://github.com/jerryokab/guildmaster/pull/47#issuecomment-7993516555).
- PostgreSQL 17 with new persistent volume, private host only; old empty PostgreSQL 18 and volume removed with approval. `guildmaster-game` and `guildmaster-worker` sourced from main with Wait for CI, root Dockerfile; only game has public domain. Worker configured with private DB reference, role worker, staging environment; game role, origin, password hash map and health check set. No credential values here.
- Game deployment `cb2e90f1-515e-4566-8a6c-5a7401fde10b` active; Railway showed all three services Online. Initial health probe during startup failed briefly, then succeeded at 14:58:07 Stockholm local time. Independent browser visit to [HTTPS health](https://guildmaster-game-test.up.railway.app/api/health) returned `{"status":"ok","service":"api","milestone":"MS2"}`. Unauthenticated root navigation did not expose game content; browser returned invalid-auth-credentials and could not handle the native Basic authentication prompt. This is not a complete live auth test.
- GitHub repository visibility is intended private; connector reports public. Do not commit credentials or real user data; owner must reconcile visibility separately. No visibility change performed.

## QA disposition

| Check | Result |
| --- | --- |
| Exact-head and main Foundation CI, 89 unit / 36 real PostgreSQL integration tests, Docker and Chrome/process smoke | PASS in CI; not live gameplay |
| Dedicated PostgreSQL 17, persistent volume, isolated services, HTTPS health | Observed ready in Railway |
| Live valid/invalid authorization, protected assets/API and foreign mutation origin | Partial: unauthenticated root blocked; valid session and remaining live checks not run |
| Live guild founding, recruit, train, mission, report and reward | Not run |
| Close/reopen, real elapsed time, exactly-once reward, worker processing independent of API catch-up | Not run |
| Redeploy/restart persistence, multiple tester ownership, backup/restore, measured ongoing cost | Not run |
| DEV-023 integrated Q2 gate | Pending |

### Live follow-up
Use the existing privately provisioned tester credentials (never paste them into GitHub/chat). Found a guild, recruit, note gold/attributes/XP; start a training action and close the browser until its real deadline, reopen and check attribute and availability; start an eligible mission, wait away, return, inspect report, reward and recovery as applicable. Reload and verify no double settlement. For worker-only verification, inspect durable event processing evidence prior to an API catch-up request. Verify the same account survives a controlled redeploy and that another provisioned tester cannot access it. Record observations without passwords, and verify resource consumption against the authorized credit. Do not claim full live QA or Q2 before these checks pass.
