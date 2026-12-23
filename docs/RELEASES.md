# Releases and internal milestone record

**No production release has been published.** Restricted Railway Test staging was deployed on 2026-12-23; live authenticated gameplay QA remains pending. The repository has npm package version 0.0.0; the milestone names in the production plan are targets, not published version tags or deployment claims. GitHub Releases was empty at the 2026-12-23 documentation reconciliation.

| Date | Internal milestone / acceptance | Evidence |
| --- | --- | --- |
| 2026-12-22 | MS0 Foundation Setup accepted; GO for MS1 preparation | [MS0 review](qa/ms0-review.md) · [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51007825449) |
| 2026-12-22 | MS1 Domain Foundation Q1 PASS; GO for MS2 preparation | [MS1 review](qa/ms1-review.md) · [PR #28](https://github.com/jerryokab/guildmaster/pull/28#issuecomment-7952732160) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51069314177) |
| 2026-12-23 | DEV-022 core gameplay UI accepted within MS2; Q2 not yet passed | [DEV-022 QA](qa/dev-022.md) · [PR #44](https://github.com/jerryokab/guildmaster/pull/44#issuecomment-7988084588) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51303221611) |

| 2026-12-23 | Restricted Railway Test deployment active; HTTPS health passed, live gameplay QA pending | [PR #47](https://github.com/jerryokab/guildmaster/pull/47) / [main CI #220](https://github.com/jerryokab/guildmaster/actions/runs/51338453621) · [deployment evidence](RAILWAY_TEST.md) |

The current local test build supports founding, recruitment, training, starter solo missions, recovery, automatic rewards and immutable history in the synthetic browser fixture. Ordinary API startup is health-only, production sign-in and public distribution remain disabled; restricted staging uses an explicitly provisioned tester adapter. DEV-023 is the next internal gate; MS2 acceptance has not occurred. See [roadmap](ROADMAP.md) and [local test instructions](../README.md).

Record actual production releases separately only after explicit Product Owner authorization, applicable quality gates, deployment, and verified version/commit/environment. CI success and a merged PR are not publication.
