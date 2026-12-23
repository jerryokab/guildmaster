# Roadmap — current project status

**Updated 2026-12-23 (Railway Test deployment evidence after DEV-022).**
- **Current milestone: MS2 · First Playable Vertical Slice — in progress.**
- **Last accepted story: DEV-022 (playable core UI).** [PR #44 acceptance](https://github.com/jerryokab/guildmaster/pull/44#issuecomment-7988084588), gameplay baseline main `e970ee7f3ecd83efcdba09fc651584f5afa080ad`, [Foundation CI #194](https://github.com/jerryokab/guildmaster/actions/runs/51303221611): 86/86 unit, 36/36 real PostgreSQL integration tests, Chrome desktop 1280px and emulated mobile 390px, process smoke and cleanup.
- **Approved operational work (deployed, live QA pending):** Railway Test runtime [PR #47](https://github.com/jerryokab/guildmaster/pull/47), [main CI #220](https://github.com/jerryokab/guildmaster/actions/runs/51338453621); PostgreSQL 17, game and private worker online, HTTPS health passed. [Guildmaster Test](https://guildmaster-game-test.up.railway.app) requires provisioned tester credentials. The owner reported JSON Authentication required instead of the native Basic dialog; PR #49 made the sign-in form visible but the owner reported Origin rejected on submit. Referrer-policy correction and real Chrome form regression are being verified; exact Origin checks remain. Authenticated gameplay, persistence and actual worker settlement still require live verification. Temporary no-charge Trial explicitly authorized; no payment method or paid plan. See [ADR-0025](decisions/0025-railway-test-q0.md) and [deployment guide](RAILWAY_TEST.md).
- **Next gameplay gate: DEV-023 Q0** (integrated vertical-slice gate and demo). Not started; do not begin MS3 until Q2 passes.
- Package version 0.0.0; restricted external staging only, no production release, production login or paid plan. The isolated local browser fixture remains available; ordinary API startup remains health-only. Repository visibility must be reconciled separately: GitHub connector reports public despite the intended private-repository policy; no visibility change made.

## Milestones

| Milestone | Status | Exit |
| --- | --- | --- |
| MS0 Foundation Setup | Accepted 2026-12-22 | [Gate](qa/ms0-review.md) · [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51007825449) |
| MS1 Domain Foundation | Accepted 2026-12-22 (Q1) | [Gate](qa/ms1-review.md) · [PR #28](https://github.com/jerryokab/guildmaster/pull/28#issuecomment-7952732160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51069314177) |
| MS2 First Playable Vertical Slice | In progress — implementation DEV-015–022 accepted | DEV-023 Q2 still required |
| MS3 Mission operations | Planned, blocked by Q2 | DEV-024 onward |
| MS4 onward | Planned | [Production plan](design/Production-Plan.md) / [backlog](design/Development-Backlog.md) |

## Accepted story tracker

Accepted means within the reviewed story scope, not full game QA, independent approval or a release. QA family IDs may remain Partial or Deferred for later mechanisms. [QA index](qa/README.md) and [decision index](decisions/README.md) link the original evidence.

| Story | Status | Delivered scope | Acceptance / QA |
| --- | --- | --- | --- |
| DEV-001 | Accepted | Project scope, stack and private repo | [PR #4](https://github.com/jerryokab/guildmaster/pull/4#issuecomment-7942575804) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51006668760) · [QA](qa/foundation-setup.md) |
| DEV-002 | Accepted | Reproducible Linux Compose and Chrome/worker smoke | [PR #3](https://github.com/jerryokab/guildmaster/pull/3#pullrequestreview-6455478472) · [QA](qa/foundation-setup.md) |
| DEV-003 | Accepted | Manual integration gate (ADR-0003 approved deviation) | [PR #1](https://github.com/jerryokab/guildmaster/pull/1#issuecomment-7942132122) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51004289012) · [QA](qa/foundation-setup.md) |
| DEV-004 | Accepted | Isolated integration harness and request correlation | [PR #4](https://github.com/jerryokab/guildmaster/pull/4#issuecomment-7942575804) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51006668760) · [QA](qa/foundation-setup.md) |
| DEV-005 | Accepted | Identity, persistence, API and local-first plans | [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51007825449) · [QA](qa/ms0-review.md) |
| DEV-006 | Accepted | Persistence foundation A–C; migrations 0001–0005 | [PR #11](https://github.com/jerryokab/guildmaster/pull/11#issuecomment-7945281359) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51021473613) · [QA](qa/dev-006c.md) |
| DEV-007 | Accepted | Validated starter catalog, English, content/balance versions | [PR #13](https://github.com/jerryokab/guildmaster/pull/13#issuecomment-7946996914) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51032622162) · [QA](qa/dev-007.md) |
| DEV-008 | Accepted | Exact attribute, chance, risk and eligibility rules | [PR #15](https://github.com/jerryokab/guildmaster/pull/15#issuecomment-7947307353) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51034677015) · [QA](qa/dev-008.md) |
| DEV-009 | Accepted | Separate XP/capacity rules and checked gold ledger | [PR #17](https://github.com/jerryokab/guildmaster/pull/17#issuecomment-7947998745) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51039220747) · [QA](qa/dev-009.md) |
| DEV-010 | Accepted | Verified synthetic identity, ownership and atomic receipts | [PR #19](https://github.com/jerryokab/guildmaster/pull/19#issuecomment-7948473342) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51042341245) · [QA](qa/dev-010.md) |
| DEV-011 | Accepted | Guild founding; migration 0006 | [PR #21](https://github.com/jerryokab/guildmaster/pull/21#issuecomment-7949394577) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51048257052) · [QA](qa/dev-011.md) |
| DEV-012 | Accepted | Versioned candidate pool, free/paid hire; migration 0007 | [PR #23](https://github.com/jerryokab/guildmaster/pull/23#issuecomment-7951386431) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51060562589) · [QA](qa/dev-012.md) |
| DEV-013 | Accepted | Responsive founding, guild, roster and recruitment UI; mobile fix | [PR #26](https://github.com/jerryokab/guildmaster/pull/26#issuecomment-7951955815) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51064215266) · [QA](qa/dev-013.md) |
| DEV-014 | Accepted | MS1 Q1 integrated foundation gate | [PR #28](https://github.com/jerryokab/guildmaster/pull/28#issuecomment-7952732160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51069314177) · [QA](qa/ms1-review.md) |
| DEV-015 | Accepted | Guild-locked activity reservations and durable events | [PR #30](https://github.com/jerryokab/guildmaster/pull/30#issuecomment-7953881579) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51076811921) · [QA](qa/dev-015.md) |
| DEV-016 | Accepted | Bounded polling worker, durable claims and API catch-up | [PR #32](https://github.com/jerryokab/guildmaster/pull/32#issuecomment-7983753742) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51275375504) · [QA](qa/dev-016.md) |
| DEV-017 | Accepted | Training, cancel and atomic stat increase | [PR #34](https://github.com/jerryokab/guildmaster/pull/34#issuecomment-7985454160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51286240401) · [QA](qa/dev-017.md) |
| DEV-018 | Accepted | Stable starter board and one-time introduction | [PR #36](https://github.com/jerryokab/guildmaster/pull/36#issuecomment-7985736904) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51288039704) · [QA](qa/dev-018.md) |
| DEV-019 | Accepted | Member-specific mission preview and atomic start | [PR #38](https://github.com/jerryokab/guildmaster/pull/38#issuecomment-7987063505) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51296621647) · [QA](qa/dev-019.md) |
| DEV-020 | Accepted | No-choice mission resolution and timed recovery | [PR #40](https://github.com/jerryokab/guildmaster/pull/40#issuecomment-7987395748) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51298774595) · [QA](qa/dev-020.md) |
| DEV-021 | Accepted | Atomic gold/XP, progression, immutable reports/read status | [PR #42](https://github.com/jerryokab/guildmaster/pull/42#issuecomment-7987770343) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51301183353) · [QA](qa/dev-021.md) |
| DEV-022 | Accepted | Playable core UI, server timers, refresh and history | [PR #44](https://github.com/jerryokab/guildmaster/pull/44#issuecomment-7988084588) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51303221611) · [QA](qa/dev-022.md) |
| DEV-023 | Next — Q0 pending | Integrated Q2 gate and demo | [Backlog](design/Development-Backlog.md) |

DEV-006 slices: [PR #7](https://github.com/jerryokab/guildmaster/pull/7#issuecomment-7943551662) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51011837898) ([A QA](qa/dev-006a.md)); [PR #9](https://github.com/jerryokab/guildmaster/pull/9#issuecomment-7944910423) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51019125105) ([B QA](qa/dev-006b.md)); [PR #11](https://github.com/jerryokab/guildmaster/pull/11#issuecomment-7945281359) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51021473613) ([C QA](qa/dev-006c.md)). DEV-013 required a mobile navigation correction in PR #26 after PR #25/main CI #114; final acceptance is above.

## What is actually playable

- Guild name/banner, recruitment, roster/attributes, member and guild progression, gold/capacity.
- Three candidate offers, first hire free, later paid hire with validated price/capacity; one starter class.
- Three free attribute training actions; timed start/cancel/finish; server-authoritative availability.
- Registered immutable catalog `ms1-v1` / `ms1-rules-v1`: M001–M004, at most five logical board slots, once-only intro, distinct available templates, immediate refill for ordinary taken offers. This is not full roster-adapted generation.
- Solo mission preview/start with member requirements, exact chance/risk and accepted quote; persisted timers, outcome, recovery and automatic gold/XP settlement/immutable report.
- Owned read models, separate report read command, responsive English Guild/Members/Missions UI; browser reload and offline catch-up in test fixture. Real worker polls durable events; restricted staging deployed, production authentication/deployment disabled.

## Next concrete work: live Railway QA, then DEV-023

Complete the [live staging checklist](RAILWAY_TEST.md#qa-disposition), record evidence and confirm resource usage. Do not equate service readiness with gameplay acceptance.

1. Read [AGENTS](../AGENTS.md), [backlog DEV-023](design/Development-Backlog.md), [QA plan Q2](design/QA-Test-Plan.md), [MS1 gate](qa/ms1-review.md), ADR-0017–0024 and DEV-015–022 QA notes.
2. Q0: define exact integrated test scope, isolated PostgreSQL/API/worker/browser composition, deterministic clock/fault fixtures, Q2 requirement matrix and acceptance criteria. No gameplay or balance expansion.
3. Exercise creation → recruit → train/mission → close/reopen → outcome/recovery/reward/report → next decision; actual worker stop/restart, competing requests and injected transaction failure/retry. Verify ownership, state/time, gold/XP/ledger/receipt/report invariants. Test relevant recovery UI and document any remaining partial cases precisely.
4. Require exact-head Foundation CI, documented technical/QA review, current main ancestry and expected-head merge; then verify main and record Q2 disposition. Only if Q2 passes may DEV-024 Q0 begin.

## Outstanding boundaries

- Dedicated recovery browser path, full keyboard/200% zoom, physical devices (and Windows), load and independent security/audit, long offline/worker restart gate, staged backup/restore and real authentication remain unverified or deferred.
- Full generator/decline, urgent deadlines, parallel-operations hardening, mission cancellation/return, ads, inventory/shop, choices/side objectives and full content remain future stories. No new rules, external spend, or publication without Product Owner approval.
- Manual branch integration under [ADR-0003](decisions/0003-repository-integration-policy.md) is not GitHub-enforced branch protection.
- DEV-020 intermediate synthetic resolutions were not awarded; DEV-021 does not perform retroactive grants.

For detailed chronological Q0/implementation/review context through DEV-022 see [historical roadmap log](ROADMAP_HISTORY.md). Keep this page's current summary and accepted status tracker synchronized with the latest verified PR/main run.
