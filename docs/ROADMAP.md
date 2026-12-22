# Roadmap

## Current stage: MS0 Foundation Setup (in progress)
Product Owner approved Greenlight and stack. Private remote verified: jerryokab/guildmaster (main). Foundation import verified (51 tracked files and exact matching Git tree); GitHub Foundation CI manual run #3 and automatic push/PR runs #5/#6 passed. No public release or gameplay.

- DEV-001: setup verified; approved scope/stack/private repo and matching foundation import, documented review workflow (see MS0 review).
- DEV-002: verified on clean Linux GitHub runner using actual Docker Compose and both DBs, real Chrome at 1280 and emulated 390 px, API/worker smoke and cleanup; PR #3 CI #17. Physical mobile/Windows not tested.
- DEV-003: accepted under ADR-0003 manual gate; PR #1 merged and CI #14 green. PR #3 CI maintenance and warning follow-up passed #17; no server-enforced branch protection or full security audit.
- DEV-004: foundation test harness and isolated DB verified; request correlation QA in MS0 review PR; domain fixtures later.
- DEV-005: reviewed technical proposals in ADR-0004 (D02), ADR-0005 (D03/D10) and ADR-0006 (D11 plan). Product Owner requested identity options review; D02 and contract approval pending. No gameplay or external auth.

Next: review docs/decisions/0004-identity-and-session-options.md with PO (account/identity), approve ADR-0005/0006 and Q0, then obtain explicit MS0 approval. See docs/qa/ms0-review.md and foundation-setup.md. DEV-006 is blocked.
