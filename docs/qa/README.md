# QA and acceptance evidence

**Current implemented baseline:** DEV-022 accepted on 2026-12-23 ([PR #44 final acceptance](https://github.com/jerryokab/guildmaster/pull/44#issuecomment-7988084588), [main CI #194](https://github.com/jerryokab/guildmaster/actions/runs/51303221611)). 86/86 unit and 36/36 actual PostgreSQL tests, seven forward migrations/rerun, Chrome 1280px desktop and emulated 390px mobile, process smoke and cleanup passed. This is the latest gameplay baseline as of the documentation reconciliation, not a completed Q2 gate.

## Current gates

| Gate | Actual disposition |
| --- | --- |
| MS0 | Accepted ([review](ms0-review.md), [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51007825449)) |
| Q1 / MS1 | Passed for MS1 scope ([review](ms1-review.md), [PR #28](https://github.com/jerryokab/guildmaster/pull/28#issuecomment-7952732160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51069314177)) |
| DEV-015–022 | Individual stories accepted within scope; see below |
| Restricted Railway Test | Deployed; readiness checks passed, owner reported native auth prompt missing; PR #49 form visible but Origin rejected on submit; referrer-policy correction and real Chrome regression pending verification; authenticated live gameplay pending ([deployment evidence](../RAILWAY_TEST.md)) |
| Q2 / MS2 | **Pending DEV-023** — integrated worker/API/DB/UI, failure and restart evidence required |
| Q3–Q5 / later | Not run / deferred |

## Evidence records

| Document | Original scope acceptance |
| --- | --- |
| [DEV-006A · QA and acceptance](dev-006a.md) | [PR #7](https://github.com/jerryokab/guildmaster/pull/7#issuecomment-7943551662) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51011837898) |
| [DEV-006B QA · roster, progression, economy ledger and version schemas](dev-006b.md) | [PR #9](https://github.com/jerryokab/guildmaster/pull/9#issuecomment-7944910423) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51019125105) |
| [DEV-006C QA · mission and activity persistence](dev-006c.md) | [PR #11](https://github.com/jerryokab/guildmaster/pull/11#issuecomment-7945281359) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51021473613) |
| [DEV-007 QA · content catalog](dev-007.md) | [PR #13](https://github.com/jerryokab/guildmaster/pull/13#issuecomment-7946996914) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51032622162) |
| [DEV-008 QA · attributes, chance and eligibility](dev-008.md) | [PR #15](https://github.com/jerryokab/guildmaster/pull/15#issuecomment-7947307353) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51034677015) |
| [DEV-009 QA · XP, capacity and gold ledger](dev-009.md) | [PR #17](https://github.com/jerryokab/guildmaster/pull/17#issuecomment-7947998745) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51039220747) |
| [DEV-010 QA · verified identity, ownership, command receipts](dev-010.md) | [PR #19](https://github.com/jerryokab/guildmaster/pull/19#issuecomment-7948473342) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51042341245) |
| [DEV-011 QA · guild founding](dev-011.md) | [PR #21](https://github.com/jerryokab/guildmaster/pull/21#issuecomment-7949394577) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51048257052) |
| [DEV-012 QA · candidate generation and recruitment](dev-012.md) | [PR #23](https://github.com/jerryokab/guildmaster/pull/23#issuecomment-7951386431) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51060562589) |
| [DEV-013 QA · first functional UI](dev-013.md) | [PR #26](https://github.com/jerryokab/guildmaster/pull/26#issuecomment-7951955815) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51064215266) |
| [DEV-014 Q0 · MS1 foundation gate](dev-014-q0.md) | [PR #28](https://github.com/jerryokab/guildmaster/pull/28#issuecomment-7952732160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51069314177) |
| [DEV-015 QA · activity reservation and persistent event delivery](dev-015.md) | [PR #30](https://github.com/jerryokab/guildmaster/pull/30#issuecomment-7953881579) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51076811921) |
| [DEV-016 Q1 evidence plan](dev-016.md) | [PR #32](https://github.com/jerryokab/guildmaster/pull/32#issuecomment-7983753742) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51275375504) |
| [DEV-017 Q1 training](dev-017.md) | [PR #34](https://github.com/jerryokab/guildmaster/pull/34#issuecomment-7985454160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51286240401) |
| [DEV-018 Q1 starter mission board](dev-018.md) | [PR #36](https://github.com/jerryokab/guildmaster/pull/36#issuecomment-7985736904) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51288039704) |
| [DEV-019 — Q1 evidence plan](dev-019.md) | [PR #38](https://github.com/jerryokab/guildmaster/pull/38#issuecomment-7987063505) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51296621647) |
| [DEV-020 — Q1 evidence plan](dev-020.md) | [PR #40](https://github.com/jerryokab/guildmaster/pull/40#issuecomment-7987395748) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51298774595) |
| [DEV-021 — Q1 evidence plan](dev-021.md) | [PR #42](https://github.com/jerryokab/guildmaster/pull/42#issuecomment-7987770343) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51301183353) |
| [DEV-022 — core UI QA](dev-022.md) | [PR #44](https://github.com/jerryokab/guildmaster/pull/44#issuecomment-7988084588) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51303221611) |
| [Foundation Setup · MS0 status report](foundation-setup.md) | [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51007825449) |
| [MS0 Foundation review · 2026-12-22](ms0-review.md) | [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51007825449) |
| [MS1 Domain Foundation review · DEV-014 / Q1](ms1-review.md) | [PR #28](https://github.com/jerryokab/guildmaster/pull/28#issuecomment-7952732160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51069314177) |

The original [QA design and test plan](../design/QA-Test-Plan.md) retains stable case IDs, priorities and oracles. These story notes and acceptance PRs record scoped evidence, not a blanket Pass for every linked case family. Later acceptance extends the earlier scope; do not treat historical Not Run text as current status.

## Known coverage gaps and next gate

- Real PostgreSQL isolated tests cover the training/mission due-event transaction, different guilds, eligibility, receipt replay, rewards and failure/recovery, including races and rollback. DEV-016 covered separate-process durable claim recovery, not a hard kill or complete real-time restart test.
- DEV-022 Chrome journey covers founding/free recruitment, training/cancel, busy preview, offline training, accepted mission quote/start/reload, offline report and mark-read without extra gold. Recovery UI is implemented but lacks a dedicated browser scenario. Full keyboard/200% zoom, physical devices, Windows, independent security audit and load tests remain outstanding.
- The browser fixture uses API catch-up and a test-only clock; the ordinary worker polls its development schema, not the browser fixture schema. DEV-023 must exercise integrated actual API/worker/DB/UI with stop/restart, competing requests and failure/retry, and document Q2 in-scope Pass/Partial/Deferred cases, demo and limits. Do not claim MS2 accepted until Q2 passes.
- Restricted external staging is active; production sign-in, live staging gameplay acceptance, backup/restore, full catalog, choices/urgent/gear and production publication remain deferred. No real user data in GitHub.

See [README](../../README.md) for running isolated checks, [roadmap](../ROADMAP.md) for the next story, and [workflow](../GITHUB_WORKFLOW.md) for exact evidence and merge rules.
