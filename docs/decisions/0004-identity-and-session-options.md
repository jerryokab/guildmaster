# ADR-0004: Identity and session options (D02)
Status: **Proposed — Product Owner review requested, 2026-12-22. No account implementation authorized.**

## Requirements
The user owns a guild across devices; server must verify identity and ownership for every guild-scoped read/mutation. Display name/banner are not identity. No credentials in the repository or telemetry, no client-authoritative progression, no live-auth service or paid infrastructure in MS0. Keep test identities synthetic and isolated. Actual production/staging login must be vetted before external testing.

## Options (not mutually exclusive)
| Approach | Benefits | Tradeoffs |
| --- | --- | --- |
| Local synthetic identities (development/test only) | Free, reproducible tests, no real account data, fast two-account ownership tests | Cannot be real cross-device sign-in; must hard-fail in any distributed/live build |
| Managed identity / established OIDC provider (later) | Mature identity, verification, session/recovery capabilities; no game-owned passwords | Provider dependency, quotas/privacy/availability and possible cost; need official documentation and explicit budget review before choosing |
| Self-host a vetted identity service/library (later) | More deployment/data control | Operational responsibility for security, sessions, recovery, abuse, availability and upgrades; not a custom password system |
| Own password/auth implementation | Maximum custom control | Unnecessary security and operational risk; not recommended |

Recommendation: staged approach, not a local-only game: use isolated synthetic identities for MS1/2, stable provider-independent account IDs, then integrate a vetted managed OIDC identity before external/private distributed staging (or evaluate self-hosted alternative if justified). No provider selected, no external registration or spending. Do not expose a debug login endpoint or trust arbitrary client-provided account IDs. Test authentication is available only in explicit nonproduction/test configuration and must fail closed in live builds. Test identities injected at a server adapter boundary, not a browser-local save.

## Account model and API proposal
- Stable internal account UUID; external identity reference unique by issuer + subject (not mutable email/name). Provider-neutral session principal. No password storage in gameplay database.
- Recommendation: one guild per account initially; unique owner constraint in MS1 if confirmed. Multi-guild UI/economy requires separate product decision. Guild display names need not be unique unless PO requests that; do not identify by display name.
- Use same-origin HTTPS secure HttpOnly session cookie / established session management in external staging; CSRF defense for state changes, expiry/revocation, no credentials logged. Exact provider, cookie settings, lifetime, consent/recovery policy to review before real auth.
- Every authenticated route gets principal from server adapter; guild and all subordinate object IDs scoped to the owner, 401 missing/expired authentication and generic 404 for foreign resources to avoid existence disclosure; 403 if authenticated but operation is forbidden without disclosing foreign IDs. No trust in client guild ID.
- Guild name length/character policy, banner catalog/validation, and onboarding UX remain Product Owner choices before DEV-011. No new gameplay rules approved here.

## Decision requested
1. For the future real-account path, choose staged managed identity (recommended), staged vetted self-hosted identity, or defer the choice while staying strictly local; actual provider/cost not approved.
2. Confirm one guild per account for first version or request multiple guilds (latter requires scope review).
3. Review the technical contract in ADR-0005. DEV-005/MS0 remains pending; do not implement gameplay or identity before applicable Q0 approval.
