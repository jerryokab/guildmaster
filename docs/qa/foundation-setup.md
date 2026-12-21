# Foundation Setup · MS0 status report

Product Owner approved Greenlight Review and TypeScript/React/Node.js/PostgreSQL. Verified private GitHub repository: jerryokab/guildmaster. Local development first; no public distribution, real account auth, paid provider or gameplay in MS0.

## Local delivery
- Separate local Git project, version-controlled design baseline and simulation sources/results; README, AGENTS, ROADMAP, ADRs and release log.
- Runtime Node 24.24.0, npm 11.21.3; exact package versions and generated package-lock.json. React 19.3.1, Fastify 5.12.10, pg 8.23.1, TypeScript 6.0.3, Vite 8.4.5 as resolved by package registry in this environment. No claim these are universally latest or production-vetted. Docker Compose spec for PostgreSQL 17 development database and separate test database. React connection-check shell, Fastify health route, DB adapter and worker connection/shutdown harness; no game-specific state or events.
- Modular boundaries for domain, application, contracts, persistence, content schema, test support. Empty/not-yet-implemented content directories intentionally have no active gameplay data. Schemas and rules in later milestones.
- CI workflow for typecheck/lint/unit/build and real PostgreSQL integration test. Isolated test helpers / explicit environment guards; no real user data, secrets or live test grant endpoints.

## Verification (local MS0 checks only)
| Check | Result | Notes |
| --- | --- | --- |
| npm ci from clean source copy and offline package cache | PASS | 179 packages installed; 4 unit tests and web build passed in copy. |
| npm run check | PASS | Typecheck, lint, 4 unit tests, Vite build. |
| API integration via Fastify injection | PASS | Health JSON, unknown test grant endpoint rejected. |
| API and Vite local HTTP readiness | PASS | HTTP responses retrieved from local ports. |
| Browser visual/interaction smoke | BLOCKED | System Chromium wrapper lacks executable; no desktop/mobile render or click verified. |
| Real PostgreSQL DB transaction test | PASS | PostgreSQL server 17.12 via isolated temporary embedded-postgres binaries; actual connection and rollback checked. Temporary DB destroyed after shutdown. Docker Compose not executed because Docker CLI is absent. Initial socket failure resolved by configuring test PostgreSQL to use loopback TCP only. |
| Worker startup/connectivity and shutdown | PASS | Actual isolated PostgreSQL dev DB; no event processing. |
| CI workflow on GitHub | NOT RUN | Remote verified and foundation imported; no push workflow run returned for commit 1f3de5d9304162c4bb78809876addb5f7cb5def9. Added manual workflow dispatch option; actual runner not verified. Local equivalent commands passed. |
| Game QA v0.1 | NOT RUN | MS0 checks are not game test passes. |

The initial local test command used a tsx CLI IPC pipe which this environment does not permit; switching to Node's supported tsx import hook fixed it. Lint initially found an undefined process global in the integration runner; explicit import fixed it. Clean installation from the lockfile succeeded. npm emitted a warning about the esbuild postinstall approval list; tests and build succeeded with the platform binary already installed. No claim of full dependency security review.

## Task states and gate
| DEV | State | Remaining |
| --- | --- | --- |
| DEV-001 | In progress | Approved scope/stack/owner/name, local repo and baseline docs; GitHub repository/access and foundation import verified (51 files; matching Git tree). |
| DEV-002 | Local validated, review pending | Fresh install/check, real DB and worker shown; intended Docker Compose flow and actual browser render not executed. |
| DEV-003 | In progress | Workflow configured/local check passed; remote CI and branch/review protections unverified. |
| DEV-004 | Local foundation validated | Clock/random fixtures, dedicated DB guard and nonproduction guard; synthetic domain fixtures only when MS1 model exists. |
| DEV-005 | Draft | ADRs and local-first setup choices; D02 session/name/banner and D03 schema/transaction/event/API contracts need approved next-step design; D11 remote staging/budget deferred. |

MS0 is NOT done. Next: verify the initial CI run, review remaining DEV-005/Q0 decisions, and only then proceed to DEV-006. No gameplay, paid provider, public release or real accounts established. Keep core implementation dependent on Q0.

## Repository import verification
The private remote `jerryokab/guildmaster` was initialized with a README and the complete 51-file local Git tree `f315ed1d9c802d68674c912b8f415b2828f6943e` was imported at commit `1f3de5d9304162c4bb78809876addb5f7cb5def9`. Local and remote tree hashes matched exactly. GitHub is now the canonical project repository. The independent local seed history is retained as a backup, not a synchronized checkout. Branch review and protection are not yet enforced or verified.
