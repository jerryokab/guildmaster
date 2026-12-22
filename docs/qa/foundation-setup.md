# Foundation Setup · MS0 status report

Product Owner approved Greenlight Review and TypeScript/React/Node.js/PostgreSQL. Verified private GitHub repository: jerryokab/guildmaster. Local development first; no public distribution, real account auth, paid provider or gameplay in MS0.

## Local delivery
- Separate local Git project, version-controlled design baseline and simulation sources/results; README, AGENTS, ROADMAP, ADRs and release log.
- Runtime Node 24.24.0, npm 11.21.3; exact package versions and generated package-lock.json. React 19.3.1, Fastify 5.12.10, pg 8.23.1, TypeScript 6.0.3, Vite 8.4.5 as resolved by package registry in this environment. No claim these are universally latest or production-vetted. Docker Compose spec for PostgreSQL 17 development database and separate test database. React connection-check shell, Fastify health route, DB adapter and worker connection/shutdown harness; no game-specific state or events.
- Modular boundaries for domain, application, contracts, persistence, content schema, test support. Empty/not-yet-implemented content directories intentionally have no active gameplay data. Schemas and rules in later milestones.
- CI workflow for typecheck/lint/unit/build and real PostgreSQL integration test. Isolated test helpers / explicit environment guards; no real user data, secrets or live test grant endpoints.

## Verification (MS0 checks only)
| Check | Result | Notes |
| --- | --- | --- |
| npm ci from clean source copy and offline package cache | PASS | 179 packages installed; 4 unit tests and web build passed in copy. |
| npm run check | PASS | Typecheck, lint, 4 unit tests, Vite build. |
| API integration via Fastify injection | PASS | Health JSON, unknown test grant endpoint rejected. |
| API and Vite local HTTP readiness | PASS | HTTP responses retrieved from local ports. |
| Browser visual/interaction smoke | BLOCKED | System Chromium wrapper lacks executable; no desktop/mobile render or click verified. |
| Real PostgreSQL DB transaction test | PASS | PostgreSQL server 17.12 via isolated temporary embedded-postgres binaries; actual connection and rollback checked. Temporary DB destroyed after shutdown. Docker Compose not executed because Docker CLI is absent. Initial socket failure resolved by configuring test PostgreSQL to use loopback TCP only. |
| Worker startup/connectivity and shutdown | PASS | Actual isolated PostgreSQL dev DB; no event processing. |
| CI workflow on GitHub | PASS | [Foundation CI run #3](https://github.com/jerryokab/guildmaster/actions/runs/50829755868) on commit `d16f7c8cf1fa5827eae193e3ae2462b4e9429a9a`: clean install, typecheck, lint, 4 unit tests, Vite production build, 1 real PostgreSQL integration test; all job steps succeeded. Manual dispatch; automatic push [#5](https://github.com/jerryokab/guildmaster/actions/runs/50830156455) and PR [#6](https://github.com/jerryokab/guildmaster/actions/runs/50830178131) also passed. |
| Deliberately failing unit test (remote CI) | PASS (negative test) | [PR #2](https://github.com/jerryokab/guildmaster/pull/2), [CI #9](https://github.com/jerryokab/guildmaster/actions/runs/51001684364): `check` failed with expected assertion and exit 1; closed unmerged. No enforced merge-blocking proof. |
| Branch/review protection and required check enforcement | APPROVED DEVIATION | `main` reports `protected: false`; no required checks; private ruleset API returns 403 requiring GitHub Pro or public visibility. Product Owner accepted manual alternative on 2026-12-22 (ADR-0003); server-side denial NOT RUN. |
| Game QA v0.1 | NOT RUN | MS0 checks are not game test passes. |

The initial local test command used a tsx CLI IPC pipe which this environment does not permit; switching to Node's supported tsx import hook fixed it. Lint initially found an undefined process global in the integration runner; explicit import fixed it. Clean installation from the lockfile succeeded. npm emitted a warning about the esbuild postinstall approval list; tests and build succeeded with the platform binary already installed. No claim of full dependency security review.

## Task states and gate
| DEV | State | Remaining |
| --- | --- | --- |
| DEV-001 | In progress | Approved scope/stack/owner/name, local repo and baseline docs; GitHub repository/access and foundation import verified (51 files; matching Git tree). |
| DEV-002 | Local validated, review pending | Fresh install/check, real DB and worker shown; intended Docker Compose flow and actual browser render not executed. |
| DEV-003 | Acceptance under approved deviation | Positive and negative CI verified; manual merge/review procedure approved, ancestry check added. Final latest-head CI/review/integration evidence in PR #1. No enforced merge gate. CI warnings/artifact maintenance separate. |
| DEV-004 | Local foundation validated | Clock/random fixtures, dedicated DB guard and nonproduction guard; synthetic domain fixtures only when MS1 model exists. |
| DEV-005 | Draft | ADRs and local-first setup choices; D02 session/name/banner and D03 schema/transaction/event/API contracts need approved next-step design; D11 remote staging/budget deferred. |

MS0 is NOT done. Next: complete reviewed green integration of PR #1 under ADR-0003; review CI warnings separately, verify browser/Docker Compose, review remaining DEV-005/Q0 decisions, and only then proceed to DEV-006. No gameplay, paid provider, public release or real accounts established. Keep core implementation dependent on Q0.

## Repository import verification
The private remote `jerryokab/guildmaster` was initialized with a README and the complete 51-file local Git tree `f315ed1d9c802d68674c912b8f415b2828f6943e` was imported at commit `1f3de5d9304162c4bb78809876addb5f7cb5def9`. Local and remote tree hashes matched exactly. GitHub is now the canonical project repository. The independent local seed history is retained as a backup, not a synchronized checkout. Branch review and protection are not yet enforced or verified.

## GitHub CI evidence
Manual run [#3](https://github.com/jerryokab/guildmaster/actions/runs/50829755868) completed successfully on 2026-12-21 (job `check`, ID 156873631752). PostgreSQL 17.12 service was healthy and rollback verified; 5/5 tests passed. No failed steps. Non-blocking warnings: checkout/setup-node v4 target deprecated Node 20 runtime (runner forced Node 24); npm esbuild lifecycle script approval warning; Node punycode/url.parse deprecation warnings; PostgreSQL reports a redundant ROLLBACK in test cleanup after a successful rollback. Review/resolve these in a separate tested maintenance change; do not blindly approve install scripts. No production security review claimed. CI uses a Docker PostgreSQL service, not the local Compose stack.

## DEV-003 follow-up · 2026-12-22
- Verified automatic push CI #5 (job `check`, 156874987319) and PR CI #6 (job `check`, 156875058440) on PR #1 head `502610229e3c8df429bb9e2d56b52affe3e4f244`: all steps succeeded including npm ci, npm run check and npm run test:integration. Both triggers are proven; no game QA inferred.
- Negative control: isolated branch `qa/dev-003-negative-ci` from main, commit `ebac4ceb113acb4271a657355582faa2b724a5aa` adds only a deliberately failing test. Draft PR #2 CI #9 (job 157456054930) completed with failure: typecheck and lint passed, 4 baseline unit tests passed, 1 intentional assertion failed (`DEV-003 intentional CI failure`), exit 1; build and integration did not run. PR #2 was closed without merge. Do not merge this QA branch. This proves CI failure propagation only, not the merge gate.
- GitHub branch metadata reports main `protected: false`, enforcement off, empty required check contexts. Detailed protection endpoint returns 403 (integration lacks access); rulesets API returns 403 with message to upgrade to GitHub Pro or make repository public. No rules configured, no merge attempt on failing PR, no purchase or visibility change. The repository remains private.
- Proposed enforced policy for approval/configuration: require a pull request before merge into main, successful `check` status (Foundation CI), up-to-date branch, review approval from an eligible reviewer other than the author, and no bypass, force pushes or deletion. With a single contributor, an eligible independent reviewer must be identified before requiring approval. Verify via a fresh isolated negative PR without ever merging failing content; record the explicit server-side merge denial due to required check (not draft status alone).
- At the time of this follow-up, manual policy was not equivalent to enforced protection and DEV-003 remained blocked pending Product Owner decision (superseded by ADR-0003 below). PR #1 was reviewed for documentation-only scope and evidence. No gameplay, new spending or release.
- Evidence retention: GitHub Actions run/job links and logs are the current build/test evidence; the workflow does not upload a separate build or test artifact. These are DEV-003 setup checks, not game QA IDs. Artifact retention/reporting policy remains part of CI maintenance review.

## DEV-003 acceptance decision · 2026-12-22
Product Owner approved keeping the current private/free GitHub arrangement and using the manual quality gate instead of enforced branch protection/independent mandatory approval/server-side failing-check merge denial. See [ADR-0003](../decisions/0003-repository-integration-policy.md) and [repository workflow](../GITHUB_WORKFLOW.md). Prior documentation-only head `6cdb20f44567da6c2eaabdf6b005a808b8a552ab` passed push [#10](https://github.com/jerryokab/guildmaster/actions/runs/51002049996) and PR [#11](https://github.com/jerryokab/guildmaster/actions/runs/51002061679). The updated CI checks current-main ancestry from the actual PR head SHA. Review latest workflow runs and PR #1 for final integration evidence. No enforced merge denial claimed; the manual gate is a deliberate exception. MS0 remains in progress.
