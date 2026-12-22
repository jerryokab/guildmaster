# DEV-006A · QA and acceptance
2026-12-22. Q0: [ADR-0007](../decisions/0007-dev-006a-schema.md), PR #6, Foundation CI #29. This slice is accepted only when the implementation PR's exact-head CI and documented review succeed. Evidence recorded in PR conversation and final main run.

| Case | Automated oracle |
| --- | --- |
| Manifest and guards | Unit tests: ordered versions, checksum changes, malformed names/gaps, unsafe schema, wrong env/DB/query override rejected. |
| Blank/repeat/concurrent migration | Real PostgreSQL: two concurrent invocations apply exactly two versions total; rerun zero, history unchanged. |
| Forward upgrade and ownership | Version 1 account/identity preserved through version 2; reject duplicate identity, missing owner, duplicate guild per account, invalid save version/revision, restricted delete; cross-owner and missing guild lookup return no row; exact large revision preserved as string. |
| History mismatch | Reject older manifest or changed SQL/checksum; existing data untouched. |
| Failure/rollback | Invalid second migration on blank DB leaves schema absent; on version 1 rolls back second migration and preserves prior rows/history; retry succeeds. |
| Development command | Disposable CI development database: explicit migrations twice, history count two. Test database separate; random schema per test, cleanup only those schemas. |
| Foundation regression | Locked install, typecheck/lint/unit/build, original integration check, Compose and Chrome/worker/API smoke. |

S-01 partial: scoped persistence query only, not auth or all endpoints. R-18 partial: owner/version constraints only, no ledger or reward engine. V-05 partial: first-slice migration and preservation, not old gameplay saves/restore. No real accounts, API authorization, actual deployment or recovery drills. Physical devices/Windows/security audit still not verified. DEV-006B/C remain required.
