# ADR-0018 — DEV-016 worker and catch-up

> **Record reconciliation (2026-12-23):** Decision-time scope is preserved below. Related story acceptance: [PR #32](https://github.com/jerryokab/guildmaster/pull/32#issuecomment-7983753742) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51275375504). Later implementation and decisions may extend this scope; see the [living roadmap](../ROADMAP.md) and [decision index](README.md). This does not revise the decision or imply full game QA.

Status: accepted technical baseline after Q0 integration; 2026-12-23.

## Scope
Use DEV-015 durable per-guild head, claim lease, logical due time and atomic handler/processed marker. No gameplay handler, new content, production deployment, or client time trust. The real training and mission effects belong to later stories.

- One bounded worker pass discovers eligible guild heads in due order (16 guilds), processes at most 32 events per guild; API catch-up at most 8 events per request. Poll every second; retain 30-second claim lease. These are operational defaults, not balance rules.
- Discovery is advisory; the existing guild lock and claim/process verification are authoritative. Never skip an earlier unprocessed event or steal a live lease. Expired claims recover after restart; unsupported kinds fail closed and remain durable. A failing guild must not stop other guilds.
- Dispatch exact server-owned handler kinds. No fixture handler in normal runtime; no generic effect-free completion of active activities.
- API verifies principal and ownership before catch-up. Owned reads must check for overdue events in their consistent snapshot; mutations recheck after acquiring the guild lock before new effects. If blocked or bounded catch-up remains incomplete, return a stable retryable syncing error, without new gameplay effects. Receipt replay remains historical. Current founding of a new guild is unaffected.
- Use authoritative server clock for eligibility, event due time for logical effects. Test injected clocks only through trusted code. No browser/debug endpoint.

## Q1 evidence
Real PostgreSQL: deterministic order, bounds, live and expired leases, concurrency, handler failure/rollback, isolated guilds, retry after restart, stale read/command refusal, ownership before catch-up. Verify actual worker/API smoke and regressions; document any remaining partial requirements. No release.
