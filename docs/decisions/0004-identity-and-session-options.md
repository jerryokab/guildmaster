# ADR-0004: Identity and session options (D02)

> **Record reconciliation (2026-12-23):** Decision-time scope is preserved below. Related story acceptance: [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51007825449). Later implementation and decisions may extend this scope; see the [living roadmap](../ROADMAP.md) and [decision index](README.md). This does not revise the decision or imply full game QA.

Status: **Accepted baseline, 2026-12-22. No real account implementation authorized.**

## Requirements
The user owns a guild across devices; server must verify identity and ownership for every guild-scoped read/mutation. Display name/banner are not identity. No credentials in the repository or telemetry, no client-authoritative progression, no live-auth service or paid infrastructure in MS0. Keep test identities synthetic and isolated. Actual production/staging login must be vetted before external testing.

## Options (not mutually exclusive)
| Approach | Benefits | Tradeoffs |
| --- | --- | --- |
| Local synthetic identities (development/test only) | Free, reproducible tests, no real account data, fast two-account ownership tests | Cannot be real cross-device sign-in; must hard-fail in any distributed/live build |
| Managed identity / established OIDC provider (later) | Mature identity, verification, session/recovery capabilities; no game-owned passwords | Provider dependency, quotas/privacy/availability and possible cost; need official documentation and explicit budget review before choosing |
| Self-host a vetted identity service/library (later) | More deployment/data control | Operational responsibility for security, sessions, recovery, abuse, availability and upgrades; not a custom password system |
| Own password/auth implementation | Maximum custom control | Unnecessary security and operational risk; not recommended |

Decision: staged managed identity approach, not a local-only game: use isolated synthetic identities for MS1/2, stable provider-independent account IDs, then integrate a vetted managed OIDC identity before external/private distributed staging (or evaluate self-hosted alternative if justified). No provider selected, no external registration or spending. Do not expose a debug login endpoint or trust arbitrary client-provided account IDs. Test authentication is available only in explicit nonproduction/test configuration and must fail closed in live builds. Test identities injected at a server adapter boundary, not a browser-local save.

## Account model and API baseline
- Stable internal account UUID; external identity reference unique by issuer + subject (not mutable email/name). Provider-neutral session principal. No password storage in gameplay database.
- One guild per account initially; unique owner constraint in MS1. Multi-guild UI/economy requires separate product decision. Guild display names need not be unique unless PO requests that; do not identify by display name.
- Use same-origin HTTPS secure HttpOnly session cookie / established session management in external staging; CSRF defense for state changes, expiry/revocation, no credentials logged. Exact provider, cookie settings, lifetime, consent/recovery policy to review before real auth.
- Every authenticated route gets principal from server adapter; guild and all subordinate object IDs scoped to the owner, 401 missing/expired authentication and generic 404 for foreign resources to avoid existence disclosure; 403 if authenticated but operation is forbidden without disclosing foreign IDs. No trust in client guild ID.
- Guild name length/character policy, banner catalog/validation, and onboarding UX remain Product Owner choices before DEV-011. No new gameplay rules approved here.

## Decision record · 2026-12-22
Product Owner requested a review of account/identity alternatives, then replied “Gör det” (go ahead) to the recommended path. Recorded interpretation: local synthetic test identities in MS1/2, vetted managed OIDC before distributed staging, and one guild per account initially. No provider, external registration, fee, actual login, or new gameplay authorized. Review concrete identity integration, privacy and session details before external access. ADR-0005/0006 are accepted as planning baselines, not implementation evidence.
