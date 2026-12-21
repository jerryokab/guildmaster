# Roadmap

## Current stage: MS0 Foundation Setup (in progress)
Product Owner approved Greenlight and stack. Private remote verified: jerryokab/guildmaster (main). Foundation import in progress; GitHub CI not yet verified. No public release or gameplay.

- DEV-001: local Git project, design baseline, ADRs and roadmap; remote existence and write access verified; foundation import pending verification.
- DEV-002: locked install, typecheck/lint/build and local smoke passed; actual DB verified using PostgreSQL 17.12, local browser render/Docker workflow unverified.
- DEV-003: GitHub CI definition; equivalent checks locally pass. Actual GitHub workflow and branch/review protection not verified.
- DEV-004: clock/random fixtures, isolated dedicated test DB and nonproduction guard checked. Gameplay fixtures not built.
- DEV-005: foundation ADRs drafted; D02 identity and D03 schema/event/transaction contracts to be reviewed before MS1; D11 staging remote budget later.

See docs/qa/foundation-setup.md for exact evidence and limitations. Next: verify foundation import and GitHub CI, review MS0 gate and relevant Q0 decisions before DEV-006.
