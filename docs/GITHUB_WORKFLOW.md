# GitHub workflow

## Integration
- Start from the latest `main` and create one small branch per approved story; target `main` in a pull request.
- Review the diff and document technical/QA findings on the PR. Product Owner approval is required for scope changes; do not claim independent GitHub approval when reviewer and author share an account.
- Require completed successful Foundation CI `check` for the latest PR head (including locked install, typecheck, lint, unit tests, build, actual Compose and PostgreSQL integration, Chrome browser/process smoke). CI checks the actual PR head SHA contains current main, not only the temporary merge commit.
- Before merge, verify main/head again, confirm the head includes latest main and checks/review are current, and pass the expected head SHA to the merge operation. If either ref has moved, stop and update/re-run/re-review as appropriate.
- Never merge a draft, stale, failing or unreviewed PR. Never push directly to main, force-push or delete main. Do not merge `qa/dev-003-negative-ci` (closed negative PR #2).
- After merge, verify main and its CI; update roadmap, decisions, QA and release documentation as relevant. No publication or paid services without explicit Product Owner approval.

## Enforcement limitation
[ADR-0003](decisions/0003-repository-integration-policy.md) records the Product Owner-approved manual alternative for DEV-003 (2026-12-22). Main has no GitHub-enforced protection on this private repo; green CI and the ancestry check alone do not prevent manual override/direct push. A deliberate failing CI test was verified in [PR #2](https://github.com/jerryokab/guildmaster/pull/2), [run #9](https://github.com/jerryokab/guildmaster/actions/runs/51001684364), closed unmerged. Server-side merge denial was not tested or claimed. No automatic release or live gameplay.

## Evidence
Use exact PR head, review, run/job links and logs as build/test evidence. Do not claim game QA passes from foundation checks. Ordinary CI does not upload separate build artifacts; revisit artifact/retention policy in maintenance. Check logs for warnings. CI uses Chrome/ChromeDriver on Ubuntu 24.04 and a disposable Compose project; no uploaded artifacts by default.

## Documentation synchronization

- Current project status lives in [ROADMAP.md](ROADMAP.md); [README.md](../README.md) is the local onboarding and actual implemented scope, [RELEASES.md](RELEASES.md) separates internal gates from published releases, and [QA](qa/README.md), [decision](decisions/README.md) and [design](design/README.md) indexes explain evidence and baselines.
- During each story PR, update current capability descriptions, local commands if changed, roadmap/next task, acceptance criteria and relevant decisions/QA. Mark implementation pending acceptance until the verified exact-head review and postmerge main pass; put the exact final result and remaining limitations in the PR conversation.
- Before any new implementation, reconcile the previous accepted result in the living roadmap and relevant README/release entry. If the entry points are stale, use a documentation-only PR following the same review/CI workflow. Historical design, ADR and QA scopes remain preserved; link current evidence rather than retroactively relabeling historical test cases.
