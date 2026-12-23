# ADR-0003: Repository integration policy (DEV-003)

> **Record reconciliation (2026-12-23):** Decision-time scope is preserved below. Related story acceptance: [PR #1](https://github.com/jerryokab/guildmaster/pull/1#issuecomment-7942132122) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51004289012). Later implementation and decisions may extend this scope; see the [living roadmap](../ROADMAP.md) and [decision index](README.md). This does not revise the decision or imply full game QA.

**Status:** Accepted by Product Owner, 2026-12-22.

## Decision
Keep `jerryokab/guildmaster` private on the existing GitHub plan. Use a documented manual merge gate backed by automated Foundation CI and a current-main ancestry check. No paid upgrade or public exposure. The Product Owner explicitly accepted this alternative to the original DEV-003 requirement for GitHub-enforced review/required-check protection and the server-side failing-check merge denial. MS0 is not otherwise waived.

## Rationale and limits
GitHub reports main unprotected, required checks off, and rulesets unavailable on the current private-repository plan. Controlled negative PR #2 demonstrated CI fails on a deliberately failing unit test (run #9); it was closed unmerged. This proves failure detection, NOT technical merge prevention. Direct pushes and manual overrides remain technically possible. The manual gate forbids both. Technical/QA review of the exact PR head must be documented; for the current single-owner workflow an assistant review is not an independent GitHub approval, and Product Owner approval is required for scope changes. If an independent reviewer becomes available, use their review as well. Never self-approve on GitHub.

## Required procedure
See [GITHUB_WORKFLOW.md](../GITHUB_WORKFLOW.md). Before each merge, inspect the latest PR head and main, verify review and green Foundation CI `check`, verify the head includes latest main, and merge using expected head SHA. Do not merge a failing, draft or stale PR. If head/main changes, re-review/re-run CI as needed. Maintain the negative-control record and do not merge its branch.

## Revisit
Reconsider enforced protection and independent mandatory approvals when the project adds contributors, needs compliance controls, or before external distribution/staging if required by Q0/release review. No plan upgrade without separate approval. CI warnings, browser/Compose verification and DEV-005 remain separate MS0 work.
