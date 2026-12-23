# MS1 Domain Foundation review · DEV-014 / Q1

> **Verified story/gate disposition (2026-12-23 reconciliation): Accepted within its original scope.** [PR #28](https://github.com/jerryokab/guildmaster/pull/28#issuecomment-7952732160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51069314177). This is historical QA for the named story/gate; earlier pending and deferred statements below describe that point in time. Later feature coverage and still-open full QA requirements are tracked in [QA index](README.md) and [roadmap](../ROADMAP.md). No independent approval or public release is implied.

2026-12-22. Q0 [plan](dev-014-q0.md), PR #27. This gate is scoped to the MS1 dev foundation, not a game release. Acceptance only after exact-head Foundation CI, technical/QA desk review, current-main ancestry, merge and successful main CI with evidence in PR conversation. Product Owner requested DEV-014; technical review is same-account under ADR-0003, not independent review.

## Story evidence and scope
| Story | Status subject to gate | Evidence |
| --- | --- | --- |
| DEV-006 A/B/C | Pass (schema foundation) | PR #7/#9/#11; [QA A](dev-006a.md), [B](dev-006b.md), [C](dev-006c.md). Migrations 0001–0007 on blank and forward upgrade, preservation/constraints, rollback/rerun. Future activity, events and rewards are schema only. |
| DEV-007 | Pass (MS1-v1) | [QA](dev-007.md), PR #13 / CI #60; manifest, version references, English labels, integer profiles and current catalog negative fixtures. M001–M004 only. |
| DEV-008 | Pass (pure rules) | [QA](dev-008.md), PR #15 / CI #68; valid chance boundaries, hard eligibility, exact risk/rounding and deterministic draw. No mission command/outcome persistence. |
| DEV-009 | Pass (pure progression + atomic gold ledger) | [QA](dev-009.md), PR #17 / CI #78; exact XP curves/carry/cap, overflow and real concurrent ledger/race/rollback. Actual XP rewards later. |
| DEV-010 | Pass (synthetic principal/receipt boundary) | [QA](dev-010.md), PR #19 / CI #86; invalid identity, ownership, receipt replay/conflict/rollback. No live authentication. |
| DEV-011 | Pass (founding) | [QA](dev-011.md), PR #21 / CI #96; ASCII 3–32 alphanumeric, 6 colors/3 patterns, one guild/account, grasslands, 0 gold/XP/members, L1 cap2. |
| DEV-012 | Pass (MS1 recruitment) | [QA](dev-012.md), PR #23 / CI #106; 10,000 candidates, price 27/29/30/32/33, first free only once, stable lazy six-hour pool, paid price boundary/cap, races/rollback. Full offline rotation later. |
| DEV-013 | Pass (functional scoped UI) | [QA](dev-013.md), PR #25/#26 / [CI #118](https://github.com/jerryokab/guildmaster/actions/runs/51064215266); Chrome 1280/390 px, real create/hire/reload/isolation, invalid input and insufficient gold, all candidate controls reachable. Main CI #114 mobile overlap corrected and retested. |

## QA requirement matrix
Pass means pass **within current MS1 scope**; Partial identifies broader requirement not yet fully covered. Deferred features are not falsely passed.
| Requirement | MS1 assessment | Evidence / later work |
| --- | --- | --- |
| S-01 | Pass current routes; Partial overall | All five game routes scoped to verified identity and own guild; foreign guild/candidate and scope receipt denied, no owner ID leak; future offer/run/item/report/receipt endpoints not implemented. |
| S-02 | Pass synthetic boundary; Partial overall | DEV-014 valid request on each of five routes with missing, unknown, expired, revoked and unmapped synthetic sessions (25 combinations) returns 401; no state effect. Actual provider/cookie/CSRF/revocation mechanics deferred. |
| S-03 | Pass current commands; Partial overall | Strict DTOs reject forged owner/gold/XP/seed, invalid/negative quote; stable error envelope; stale free/insufficient funds/duplicate/receipt conflict rejected with unchanged DB. Chance/duration etc. future commands deferred. |
| G-01 | Pass synthetic internal flow; Partial real login | Both accounts establish separate guilds, chosen name/banner, same region, 0 gold/XP/members and L1 cap2; two separately verified return sessions reread after recruit; real cross-device authentication deferred. |
| G-02 / S-04 founding | Pass current name/banner policy | Invalid name, invalid banner, extra fields rejected without partial rows; 18 valid combos and DB constraints via DEV-011. |
| G-03 | Pass | Two independent strongest-first hires at zero gold; stats/class copied, level1 XP0, no gold ledger movement, exactly one member and same result on retry; desktop/mobile UI verified. |
| G-04 | Pass backend | DEV-012 exact 29 gold reject / 30 gold success; rollback + ledger reconciliation; current UI cannot earn gold until MS2. |
| G-05 | Pass backend | DEV-012 full guild rejects even with funds, competing last-slot requests exactly one commits. |
| G-06 | Pass MS1 | 10,000 deterministic seeded samples, 85 tuples, bounds/variation and exact checked pricing, synthetic second class; new live class not added. |
| G-07 / R-08 | Partial | Stable lazy rotation and stale offer checks + concurrency; full offline catch-up/version changes deferred DEV-029. |
| G-10–12 / M-01–04 / O-03 | Pass pure relevant unit checks; Partial overall as applicable | XP/cap/chance/eligibility and risk exact; mission start/resolve, training, rewards, UI and equipment not implemented. |
| R-07 / R-18 / V-05 | Partial | Scoped receipts, atomic ledger/DB migration fixtures; full events, reward bundle, old gameplay saves/restore future. |
| C-01 | Pass current MS1-v1; Partial full catalog | M001–004, class/profile, attributes, English labels and version references. Remaining M005–026/items and branches deferred. |
| C-02 | Pass current schema | Invalid duration/difficulty/reward/reference/text/handler/profile/config rejected; original valid after negatives. |
| C-03/C-07–09 | Partial | Synth class/data-driven expansion, English checks and config behavior covered; complete future classes/effects/catalog and full runtime activation deferred. |
| UX-01 | Pass initial synthetic flow | Real Chrome UI, clear create and free action, actual DB-backed hire, reload, insufficient funds. |
| UX-07 | Partial | Named controls/focus/mobile; full keyboard-only / 200% zoom audit, physical device, aesthetics deferred. |

## New integrated Q1 smoke
One new disposable PostgreSQL schema from zero, all seven migrations applied then rerun zero, trusted MS1-v1 catalog registered; two synthetic accounts create and recruit within their own scopes using identical request keys, then independently authenticate a second synthetic session and read guild/roster/recruitment. Assert no owner IDs leaked in HTTP JSON, no ledger rows on free hire, 2 member rows/6 attrs/4 receipts, independent IDs, price formula and stable pools, original receipt results. Capture full ordered JSON rows of nine game tables before/after denied operations; invalid founding must leave empty state, 25 bad-session route combinations, cross-guild/candidate, malformed IDs/forged data, stale price/insufficient/duplicate/conflicting receipt produce no persisted effect. Ordinary API composition must expose health only. Existing blank/concurrent/upgrade migration, unit/content, real DB, desktop/mobile browser and shutdown/cleanup checks remain unchanged. No production data, new migrations or gameplay.

## Risks, decision and next milestone
- No known blocking MS1 defect after successful final exact-head + main CI; test result and acceptance recorded in PR conversation. Manual GitHub integration safeguards remain approved ADR-0003; no server-enforced branch protection or independent security audit.
- No real sign-in, external staging, public release, full production authentication/CSRF, backup/restore, physical-device UX, final artwork, full offline/event processing or full catalog. Persistent client retry across reload not implemented. These are deferred rather than passed.
- Q1 scope is domain/core foundation; Q2 requires actual persisted activity/worker/training/mission/reward/report/UI loop and race/fault/return tests. No Q2 or public beta approval here.
- Next: DEV-015 Q0 (activity states, due events, locking and exact transactional transition model). Review D03, ADR-0005/0009/0012/0013 and DEV-015 QA prior to coding. No new game rule, cost, provider, publication or MS2 implementation authorized by this QA PR itself.
