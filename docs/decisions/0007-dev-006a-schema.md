# DEV-006 Q0 · persistence first slice (DEV-006A)

> **Record reconciliation (2026-12-23):** Decision-time scope is preserved below. Related story acceptance: [PR #7](https://github.com/jerryokab/guildmaster/pull/7#issuecomment-7943551662) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51011837898). Later implementation and decisions may extend this scope; see the [living roadmap](../ROADMAP.md) and [decision index](README.md). This does not revise the decision or imply full game QA.

Date: 2026-12-22. **Ready for DEV-006A only** after this documentation PR is integrated. PO go-ahead to DEV-006; TD/QA desk review under ADR-0003, not independent review. No new game rules. Sources: TDD §5/7/10, DEV-006, ADR-0004/0005, MS0 GO PR #5, QA S-01/R-18/V-05.

## Exact schema reviewed
PostgreSQL 17, dedicated trusted `guildmaster` schema; test-only random schema names in the dedicated local test DB (never reset dev). All columns NOT NULL; no implicit defaults except server-created timestamp. IDs provided by the trusted server/fixture, never display names, no actual login or guild creation use case.
| Migration/table | Columns and constraints |
| --- | --- |
| Runner / schema_migrations | version integer PK CHECK >0; name text UNIQUE nonempty; checksum text CHECK 64 lowercase hex; applied_at timestamptz DEFAULT transaction_timestamp(). |
| 0001 / accounts | id uuid PK; created_at timestamptz DEFAULT transaction_timestamp(). |
| 0001 / account_identities | issuer text CHECK nonempty, subject text CHECK nonempty, composite PK (issuer, subject); account_id uuid FK accounts(id) ON DELETE RESTRICT; index account_id. No passwords/email; only synthetic fixtures this phase. Case-sensitive opaque identifiers, no trimming/mapping. Multiple identity references may map to a stable account; linking policy and auth are NOT implemented. |
| 0002 / guilds | id uuid PK; owner_account_id uuid UNIQUE FK accounts(id) ON DELETE RESTRICT; save_schema_version integer CHECK >0; revision bigint CHECK >=0; created_at timestamptz DEFAULT transaction_timestamp(). Unique owner index serves owner lookup. No cascade, no guild transfer/delete interface. |
Schema version is the applied migration number; per-guild save version is a separate positive integer (initial fixture uses 1), content-release and rules versions live separately in later versioned definition tables (DEV-006B/C); do not conflate. Guild name/banner/start region and onboarding remain DEV-011 Q0; progression fields and ledger DEV-006B. No placeholder gameplay data.

## Migration contract
- Numbered 4-digit contiguous SQL files in packages/persistence/migrations, canonical LF/UTF-8; SHA-256 over exact SQL bytes. Read packaged files, reject malformed names/gaps/duplicates, no empty SQL.
- One acquired client, one transaction, transaction-scoped advisory lock (fixed application key, serializes migrations in database), create trusted schema/history, set local search_path to target and pg_catalog; verify applied rows are exact prefix by version/name/checksum. All pending transactional DDL and history committed together; on failure roll back, release client (discard on rollback failure). No migration on API/worker startup. No destructive operation or automatic downgrade. SQL files trusted reviewed source (no transaction control/nontransactional DDL).
- Explicit local development command only: APP_ENV=development, loopback PostgreSQL URL named guildmaster_dev; no prod command or connection fallback. Test runner uses existing guarded test pool, verifies actual current_database; migration tests use unique disposable schemas, clean up only those created by test. No test routes.
- Persistence read boundary: parameterized guild id AND owner account id, return no row for foreign/missing; return minimal record; owner ID supplied by trusted server principal in DEV-010, not arbitrary client. DB FK/unique constraints are integrity, not endpoint authorization; direct DB role is trusted and not player-accessible. Future cross-guild FKs via (guild_id, id) for child relations. Guild-scoped writes + real auth in DEV-010.
- Each later slice gets distinct schema Q0 and PR.

## Acceptance and test oracle
Real PostgreSQL integration, synthetic UUIDs only. Blank migration applies 1/2, rerun no changes/history duplicate. Upgrade from 0001 with account + identity preserved by 0002. Concurrent migrators serialize; history exactly once. Tampered checksum/unknown/newer history fail closed without DDL. Broken second migration rolls back all work in batch; prior committed data unchanged. Duplicate issuer+subject, missing account, second guild same owner, nonpositive save version and negative revision rejected with SQLSTATE. Two accounts/guilds independently stored; owned lookup returns own row, foreign/nonexistent returns nothing, no public API. Validate manifest naming/sequence and local env guard; run foundation CI, record exact head/job and main after merge.
S-01 partial (DB lookup, not all endpoints), R-18 partial (only ownership and version constraints; ledger/activity later), V-05 partial (forward schema + preserved synthetic identity, not game save/restore). All full QA cases deferred. No physical device or security audit claims.

## Remaining DEV-006
B: member, attribute, guild progression, ledger and content/version references. C: offer/run/participant/activity/event/report/receipt constraints and transaction baseline. Exact schema review for each; DEV-006 not Done until all slices and acceptance verified. No gameplay handlers or real auth. 
