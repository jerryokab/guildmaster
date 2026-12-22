# Roadmap

## Current stage: MS0 Foundation Setup (in progress)
Product Owner approved Greenlight and stack. Private remote verified: jerryokab/guildmaster (main). Foundation import verified (51 tracked files and exact matching Git tree); GitHub Foundation CI manual run #3 and automatic push/PR runs #5/#6 passed. No public release or gameplay.

- DEV-001: local Git project, design baseline, ADRs and roadmap; private remote, write access and foundation import verified.
- DEV-002: locked install, typecheck/lint/build and local smoke passed; actual DB verified using PostgreSQL 17.12, local browser render/Docker workflow unverified.
- DEV-003: CI positive and negative paths verified: #3/#5/#6 passed; deliberate failing test in isolated draft PR #2 made PR CI #9 fail (exit 1). PR #2 closed unmerged. **Blocked on enforced merge gate**: `main` is unprotected; ruleset endpoint reports private repo requires GitHub Pro or public visibility. No plan/visibility changes authorized; no merge-blocking proof. PR #1 remains open pending review and successful checks.
- DEV-004: clock/random fixtures, isolated dedicated test DB and nonproduction guard checked. Gameplay fixtures not built.
- DEV-005: foundation ADRs drafted; D02 identity and D03 schema/event/transaction contracts to be reviewed before MS1; D11 staging remote budget later.

See docs/qa/foundation-setup.md for exact evidence and limitations. Next: Product Owner decision on mandatory branch/review protection (keep private; no paid upgrade without approval). Verify enforced failing-check merge gate before DEV-003 completion; review CI warnings separately, verify browser/Docker Compose, review DEV-005/MS0 and relevant Q0 decisions before DEV-006.
