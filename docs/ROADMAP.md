# Roadmap

## Current stage: MS0 Foundation Setup (in progress)
Product Owner approved Greenlight and stack. Private remote verified: jerryokab/guildmaster (main). Foundation import verified (51 tracked files and exact matching Git tree); GitHub Foundation CI manual run #3 and automatic push/PR runs #5/#6 passed. No public release or gameplay.

- DEV-001: local Git project, design baseline, ADRs and roadmap; private remote, write access and foundation import verified.
- DEV-002: locked install, typecheck/lint/build and local smoke passed; actual DB verified using PostgreSQL 17.12, local browser render/Docker workflow unverified.
- DEV-003: positive and negative CI paths verified (#3/#5/#6/#9/#10/#11); Product Owner accepted the manual merge gate in ADR-0003 (2026-12-22) instead of enforced branch protection. Current-main ancestry check and documented workflow in PR #1; acceptance requires reviewed green latest head and integration. GitHub does not enforce this policy. CI warnings/artifact maintenance remain separate.
- DEV-004: clock/random fixtures, isolated dedicated test DB and nonproduction guard checked. Gameplay fixtures not built.
- DEV-005: foundation ADRs drafted; D02 identity and D03 schema/event/transaction contracts to be reviewed before MS1; D11 staging remote budget later.

See docs/qa/foundation-setup.md and PR #1 for exact DEV-003 acceptance evidence. Next after reviewed green integration of PR #1: review CI warnings separately, verify browser/Docker Compose, review DEV-005/MS0 and relevant Q0 decisions before DEV-006.
