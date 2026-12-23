# DEV-006C QA · mission and activity persistence

> **Verified story/gate disposition (2026-12-23 reconciliation): Accepted within its original scope.** [PR #11](https://github.com/jerryokab/guildmaster/pull/11#issuecomment-7945281359) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51021473613). This is historical QA for the named story/gate; earlier pending and deferred statements below describe that point in time. Later feature coverage and still-open full QA requirements are tracked in [QA index](README.md) and [roadmap](../ROADMAP.md). No independent approval or public release is implied.

2026-12-22. Q0: ADR-0009 / PR #10, [CI #45](https://github.com/jerryokab/guildmaster/actions/runs/51020253263); merged at 9476db51871077a3b87f3375d549a8e06ba0c9e6, main CI #46 successful. Implementation acceptance pending exact-head CI and documented TD/QA review.

| Check | Oracle in isolated PostgreSQL |
| --- | --- |
| Full manifest | Blank/concurrent application 0001–0005 and zero on rerun; historical A/B tests remain pinned. |
| Upgrade | Existing version-4 synthetic account/guild/roster/stat/ledger/content preserved by 0005; injected missing table rolls back SQL and history, no new offer table; successful forward retry. |
| Offers/runs | Five slot range, per-slot and urgent uniqueness, two independent guilds, typed template reference, invalid snapshot/start deadline, unique run/offer, foreign offer rejection. Due after accepted urgent deadline allowed. |
| Participants/activities | Cross-guild and nonparticipant FKs, distinct parallel activities, one blocking activity per member including awaiting decision without due, release after terminal state; immutable identity and snapshots. |
| Scheduler | One typed target, cross-guild rejection, dedup key, claim token/lease checks, valid delivery state, reject processed time before due; immutable payload. |
| Reports/grants/receipts | Unique report/run, correct participant recipient, positive reward amount, account/guild exclusive scoped receipt & digest, independent scope uniqueness, append-only snapshots, separate report read. |
| Transaction | Explicit guild row lock, staged offer/run/participant/activity/event/report/grants, XP, gold and ledger; duplicate receipt triggers complete rollback then successful retry; read committed report/balance/XP. Synthetic SQL fixture, not actual command/reward handler. |
| Foundation | Exact-head locked install, typecheck/lint/unit/build, actual Compose and DB migration twice, isolated DB integration, Chrome API/worker smoke and cleanup; verify main again after merge. |

Scope limits: S-01/R-18/V-05 remain partial; no actual auth/use-case replay, scheduler or lease recovery, concurrent command race, restore exercise, production roles, or full game QA. Lifecycle and cross-table semantic rules (including solo participant count, immutable final outcome enforcement through application, offer slot refill/cooldown consistency, correct reward totals, catalog manifest validity) require future use cases. Privileged DBA operations outside row trigger guarantees. No seed content, new rule, release or external service. Next: DEV-007 Q0 only after DEV-006 acceptance.
