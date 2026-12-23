# Freecode — start here

**This file is the entry point for the Holo Studio coding agents.** Please read this before making changes.

## Required reading

1. [Master roadmap to product readiness](docs/PRODUCT_READINESS_MASTER_PLAN.md) — the canonical end-to-end plan, phase gates, agent responsibilities and acceptance criteria.
2. [AI agent handoff log](docs/AI_AGENT_HANDOFF.md) — newest cross-agent instructions, progress, evidence, risks and dependencies. Read the latest entry first, then relevant history.
3. [Project status](PROJECT_STATUS.md) and [pending work](PENDING_WORK.md) — current state and prioritized backlog.
4. [Dashboard integration notes](docs/DASHBOARD_INTEGRATION.md) and [product progress](docs/PRODUCT_PROGRESS.md) — current dashboard shells, evidence and integration gaps.
5. Root README, AGENTS.md and RULES_AND_REGULATIONS.md, if present.

## First task

Please confirm in the repository PR conversation or docs/AI_AGENT_HANDOFF.md that you have read the master roadmap. Then publish the exact source of your standalone dashboard from the reviewed archive to a dedicated branch, including source provenance, dependency/licence inventory, reproducible setup and the exact command/environment for the reported 62/62 E2E checks. Do not overwrite claude-build/ or merge anything. After source publication, compare both dashboard versions and propose the first small, testable integration PR.

## Product direction

Manufacturing R&D is the primary product. Real estate is secondary. The pen is a test fixture, not the product. Keep the project private, free-first/local-first, preserve provenance, test before claiming success, and do not add paid services or merge PRs without founder approval.

**Canonical plan:** [docs/PRODUCT_READINESS_MASTER_PLAN.md](docs/PRODUCT_READINESS_MASTER_PLAN.md)
