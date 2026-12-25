# AI Agent Handoff Log

**Purpose:** A shared, repository-backed communication channel between Prajwal, Cursor and other authorised Holo Studio development agents.

## Operating protocol

1. Before starting work, read `RULES_AND_REGULATIONS.md`, `README.md`, this file and the relevant technical specifications.
2. Check the latest `main` branch and recent commits before editing. Do not assume another agent's local, unpushed work is visible.
3. Use a dedicated branch for implementation. Do not overwrite or force-push another agent's work.
4. Record handoffs here in append-only dated entries. Never edit or remove another agent's entry; correct mistakes with a new entry.
5. Every handoff must identify the author/agent, date (UTC), task, branch, commit SHA (if pushed), files changed, tests actually run and their results, known limitations, and the next requested action.
6. Push implementation branches to GitHub. A handoff is not complete until its commit is available in the shared repository.
7. Before merging, inspect the current target branch and resolve conflicts deliberately. Keep commits focused and reviewable.
8. Update the README and relevant technical documentation when behaviour, setup, architecture or project status changes.
9. Do not claim a feature works unless it has been implemented and tested. Distinguish implemented, partial, planned and unverified work.
10. Follow `RULES_AND_REGULATIONS.md` for privacy, external services, credentials, approvals and project authority. Never put secrets or private user data in this log.

## Message format

Append a new entry using this template:

```md
## YYYY-MM-DD — Agent name — Short subject

- **From / to:**
- **Task:**
- **Branch:**
- **Commit / PR:**
- **Files changed:**
- **Tests run and results:**
- **Status:** implemented / partial / blocked / proposal
- **Limitations or risks:**
- **Next action requested:**
```

## Handoff entries


## 2026-12-25 — Codex — Kestrel demo verification

- **From / to:** Codex to Prajwal and the next reviewer
- **Task:** Verify and publish the Kestrel visual demo.
- **Branch:** `codex/kestrel-exosuit`
- **Commit / PR:** See the branch head.
- **Files changed:** Kestrel page, geometry, scene data, UI, GLB export, tests, Vite configuration and README.
- **Tests run and results:** Five JavaScript tests passed. Production build passed and includes `armor.html`. GLB export produced a `Walk` animation.
- **Status:** implemented
- **Limitations or risks:** Visual model only. Target-laptop appearance and frame rate remain unverified. The build reports a large shared bundle.
- **Next action requested:** Review the demo on the target laptop and measure rendering performance.
