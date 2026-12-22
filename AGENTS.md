# Guildmaster repository rules

- Read docs/ROADMAP.md, docs/design/Spelprojekt-Studiostart.md, docs/design/Development-Backlog.md and relevant decision/QA notes before work.
- Scope only the current approved milestone and story. Do not implement gameplay in MS0. Ask the Product Owner before new game rules, external spend, publication, or scope expansion.
- English player-facing UI and code. Domain names are member/class, not Knight-specific logic.
- Server is authoritative for progression, time, rewards and inventory. No local client gameplay simulation or production test/debug APIs.
- Keep content/balance separate from rule code; preserve stable IDs and historical snapshots. Test integrity against real PostgreSQL before marking relevant features done.
- Branch from current `main`; no direct pushes, force pushes or deletion of `main`. Use small PRs targeting `main`; merge only after documented technical/QA review, successful Foundation CI `check` on the exact latest PR head, and verified current-main ancestry. Recheck main immediately before merge; use the expected head SHA. Never merge a failing/stale/draft PR. Follow docs/GITHUB_WORKFLOW.md and ADR-0003; the manual policy is not GitHub-enforced protection. Update ROADMAP, decision notes, QA evidence and release records where relevant. Never commit secrets, local build output, or real user data.
