# Roadmap

## Current stage: MS1 Domain Foundation — DEV-006C (third schema slice)
Product Owner approved Greenlight and stack. Private remote and exact foundation tree verified in jerryokab/guildmaster. MS0 gate approved for transition to MS1 technical preparation on 2026-12-22; see [MS0 review](qa/ms0-review.md). No public release, real accounts or gameplay.

- DEV-001: Pass; approved scope/stack/private repo and matching foundation import, documented review workflow.
- DEV-002: Pass for Linux CI workflow; actual Docker Compose, both DBs, real Chrome at 1280 and emulated 390 px, API/worker smoke and cleanup; PR #3 CI #17. Physical mobile/Windows not tested.
- DEV-003: Pass under ADR-0003 approved manual gate; PR #1 and CI #14 green. PR #3 CI maintenance and warning follow-up passed #17; no server-enforced branch protection or full security audit.
- DEV-004: Pass for foundation harness; request correlation and isolated DB verified on PR #4 and main CI #22. Domain fixtures remain for MS1.
- DEV-005: Pass for technical design baseline (ADR-0004 D02, ADR-0005 D03/D10, ADR-0006 D11 plan). Staged synthetic test identities, later vetted managed OIDC, stable internal account ID and one guild per account initially; no provider or spend. Actual staging, backup restore, authentication and story-specific decisions deferred.

DEV-006A Done: PR #7 / main CI #34. DEV-006B Done: PR #9 / main [CI #42](https://github.com/jerryokab/guildmaster/actions/runs/51019125105), final acceptance recorded in PR #9 on 2026-12-22. DEV-006C Q0 integrated PR #10 / main CI #46 ([ADR-0009](decisions/0009-dev-006c-schema.md)). Implemented forward migration 0005 and isolated PostgreSQL acceptance tests; [QA](qa/dev-006c.md). DEV-006C and DEV-006 completion require exact-head CI and documented review in implementation PR and postmerge verification (see PR conversation). Next after acceptance: DEV-007 Q0 (catalog schema, localization, validation and applicable D04 choices). DEV-007–014 planned. No gameplay or real accounts. Full S-01/R-18/V-05 remain partial.
