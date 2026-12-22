# Roadmap

## Current stage: MS1 Domain Foundation — DEV-008 (attribute/chance/risk rules)
Product Owner approved Greenlight and stack. Private remote and exact foundation tree verified in jerryokab/guildmaster. MS0 gate approved for transition to MS1 technical preparation on 2026-12-22; see [MS0 review](qa/ms0-review.md). No public release, real accounts or gameplay.

- DEV-001: Pass; approved scope/stack/private repo and matching foundation import, documented review workflow.
- DEV-002: Pass for Linux CI workflow; actual Docker Compose, both DBs, real Chrome at 1280 and emulated 390 px, API/worker smoke and cleanup; PR #3 CI #17. Physical mobile/Windows not tested.
- DEV-003: Pass under ADR-0003 approved manual gate; PR #1 and CI #14 green. PR #3 CI maintenance and warning follow-up passed #17; no server-enforced branch protection or full security audit.
- DEV-004: Pass for foundation harness; request correlation and isolated DB verified on PR #4 and main CI #22. Domain fixtures remain for MS1.
- DEV-005: Pass for technical design baseline (ADR-0004 D02, ADR-0005 D03/D10, ADR-0006 D11 plan). Staged synthetic test identities, later vetted managed OIDC, stable internal account ID and one guild per account initially; no provider or spend. Actual staging, backup restore, authentication and story-specific decisions deferred.

DEV-006 Done: A PR #7 / main CI #34; B PR #9 / main CI #42; C PR #11 / [main CI #50](https://github.com/jerryokab/guildmaster/actions/runs/51021473613), final acceptance in [PR #11](https://github.com/jerryokab/guildmaster/pull/11#issuecomment-7945281359). Schema 0001–0005 verified; full S-01/R-18/V-05 remain partial. DEV-007 Done: Q0 PR #12; implementation PR #13 / [main CI #60](https://github.com/jerryokab/guildmaster/actions/runs/51032622162), [final acceptance](https://github.com/jerryokab/guildmaster/pull/13#issuecomment-7946996914). Catalog MS1-v1 (four starter missions, start profile, English and balance) validated; C-02 current schema pass, C-01/07/08 partial. DEV-008 Q0: [ADR-0011](decisions/0011-dev-008-chance.md), D04 technical contract for safe attributes, chance/risk/display, draw and separate eligibility. Ready only after Q0 PR integration; next separate PR implementing pure domain rules and tests. DEV-009–014 planned. No gameplay or publication.
