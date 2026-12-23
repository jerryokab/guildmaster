# ADR-0001: Greenlight and initial stack

> **Record reconciliation (2026-12-23):** Decision-time scope is preserved below. Related story acceptance: [PR #5](https://github.com/jerryokab/guildmaster/pull/5#issuecomment-7942787604) / [main CI](https://github.com/jerryokab/guildmaster/actions/runs/51007825449). Later implementation and decisions may extend this scope; see the [living roadmap](../ROADMAP.md) and [decision index](README.md). This does not revise the decision or imply full game QA.

Status: Accepted by Product Owner in the project conversation.
Decision: proceed with MS0 Foundation Setup, TypeScript, React, Node.js and PostgreSQL. Local first; no public deployment or paid services. GitHub repository owner/name require confirmation before remote creation. Technical underlay: modular monolith; app/API/worker processes, explicit domain/application/contracts/persistence/content boundaries.
Consequence: no gameplay or provider-specific authentication/ads in MS0. All later stories require Q0 and the applicable design decisions.

Owner/name confirmed by Product Owner: jerryokab/guildmaster, private. Remote creation, private visibility and write access verified. Initial README commit created on main; foundation import follows.
