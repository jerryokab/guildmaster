# Roadmap

## Current stage: MS1 Domain Foundation — DEV-006B (second schema slice)
Product Owner approved Greenlight and stack. Private remote and exact foundation tree verified in jerryokab/guildmaster. MS0 gate approved for transition to MS1 technical preparation on 2026-12-22; see [MS0 review](qa/ms0-review.md). No public release, real accounts or gameplay.

- DEV-001: Pass; approved scope/stack/private repo and matching foundation import, documented review workflow.
- DEV-002: Pass for Linux CI workflow; actual Docker Compose, both DBs, real Chrome at 1280 and emulated 390 px, API/worker smoke and cleanup; PR #3 CI #17. Physical mobile/Windows not tested.
- DEV-003: Pass under ADR-0003 approved manual gate; PR #1 and CI #14 green. PR #3 CI maintenance and warning follow-up passed #17; no server-enforced branch protection or full security audit.
- DEV-004: Pass for foundation harness; request correlation and isolated DB verified on PR #4 and main CI #22. Domain fixtures remain for MS1.
- DEV-005: Pass for technical design baseline (ADR-0004 D02, ADR-0005 D03/D10, ADR-0006 D11 plan). Staged synthetic test identities, later vetted managed OIDC, stable internal account ID and one guild per account initially; no provider or spend. Actual staging, backup restore, authentication and story-specific decisions deferred.

DEV-006A Done: PR #7 / main CI #34. DEV-006B Q0 integrated via PR #8 / [ADR-0008](decisions/0008-dev-006b-schema.md). Implemented migrations 0003/0004, immutable version references, guild progression, typed member/stat references and append-only gold ledger. Acceptance requires exact-head CI and review in implementation PR (see [DEV-006B QA](qa/dev-006b.md)). DEV-006 remains In Progress. Next after acceptance: DEV-006C Q0 for offer/run/participant/activity/event/report/receipt and transaction contracts. DEV-007–014 remain planned. No gameplay or real accounts.
