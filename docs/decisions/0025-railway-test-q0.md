# ADR-0025 — Guildmaster private Railway test deployment (Q0)

Status: proposed implementation scope, pending review and CI; 2026-12-23. Product Owner authorized Railway Test, initially using only the free trial credits with zero actual charges, then Railway Free when available. No paid plan/payment method/overage; no public production release. DEV-022 remains last accepted gameplay story; DEV-023/Q2 remains outstanding.

## Architecture and safety
- Separate Railway project/environment, PostgreSQL 17 with persistent volume, one same-origin HTTPS game/API service, one private worker. No public database TCP proxy. Only approved main revision; do not attach development or fixture databases.
- Use explicit staging configuration, fail closed for absent/invalid secrets and database configuration. Never use APP_ENV=test or synthetic verifier in staging. Local startup and test/migration guards remain intact. Migration before service readiness; register immutable catalog. No reset, destructive migrations or automatic player fixtures.
- Private access only. Evaluate an established authentication adapter with explicitly provisioned tester identities, unique high-entropy credentials held in Railway variables, no browser-chosen principal, stable issuer/subject mapping, and no credentials logged. Password-gated HTTPS for all game content and game API; same-origin mutation checks and no caching private data. Reconcile this restricted staging approach with ADR-0004; full production OIDC and public accounts remain deferred. No public exposure until auth review and tests pass.
- Existing authoritative database transactions, server clock, durable worker and API catch-up remain unchanged. Background service uses real elapsed time; no fixtures, debug routes or client-side progression. If the worker sleeps or is stopped, API catches up on return. No claim of always-on availability.
- Use private DATABASE_URL, minimal pools and resource limits, monitor usage; free credits may be exhausted, in which case services stop rather than upgrade. Trial credit is one-time, Free has limited monthly credit and sleep; continuously polling worker may consume the budget. Do not spend or add a card. See https://docs.railway.com/pricing/free-plan and https://docs.railway.com/pricing/cost-control.
- No credentials or real user data in GitHub; verify actual repository visibility before publishing or sharing private source. Backup/restore, production-grade identity, independent security audit and full Q2 gate remain outstanding. Preserve data on redeployment; document staging retention limitations.

## Acceptance and evidence
1. Exact-head Foundation CI and documented technical/QA review, current main ancestry, expected-SHA merge, postmerge main CI.
2. Dedicated PostgreSQL 17, migration rerun, catalog readiness; no test fixtures; verify wrong/missing credentials and foreign account ownership denied, origin checks, all assets/API protected; secrets absent from tracked files/logs.
3. Deploy approved revision from GitHub with health check and HTTPS; only game service has a public domain. Verify worker connection and actual timed training/mission, report and reward exactly once; close/reopen and redeploy to verify persistence. Record evidence without secrets, actual URL and resource usage, any unverified cases.
4. Update README, ROADMAP, QA and release ledger with exact actual status. Never call Q2 accepted or claim public production readiness based on this staging smoke.

This record does not claim provisioning, implemented authentication, successful QA, or a functioning link.

## Dated implementation update — 2026-12-23

Q0 was accepted via PR #46; restricted Basic HTTPS tester adapter and staging runtime reviewed and merged in [PR #47](https://github.com/jerryokab/guildmaster/pull/47), [main CI #220](https://github.com/jerryokab/guildmaster/actions/runs/51338453621). PostgreSQL 17, game and worker deployed; HTTPS health passed. Live gameplay, persistence and worker-only settlement still pending. See [deployment and QA evidence](../RAILWAY_TEST.md). Original Q0 scope/limitations retained above; no Q2 approval or production release.

## Browser login amendment — 2026-12-23

The owner reported that the root returned JSON Authentication required, without a usable native Basic login dialog. Keep the existing high-entropy token hash map, stable issuer/subject mapping and same-origin authorization; present a public sign-in form only, with same-origin POST issuing an opaque random cookie. Secure, HttpOnly, SameSite=Strict, host-only with eight-hour expiry; bounded process-local hashed session IDs, at most five per tester and invalidation on process restart/configuration redeploy. Explicit Basic clients remain supported without a challenge. No game assets/data exposed, no new secrets or paid dependencies, no production authentication or gameplay scope changes. Live sign-in and gameplay remain pending. See [deployment and QA guide](../RAILWAY_TEST.md).

### Origin policy correction
PR #49 form was visible in Railway; owner reported `Origin rejected` on submission. Serve login/retry HTML with `Referrer-Policy: same-origin` to permit real same-origin HTML POST, still reject missing/null/foreign Origin for login and mutations. Keep protected responses no-referrer; verify actual browser form with disposable isolated loopback harness in Foundation CI. No configuration or account changes.
