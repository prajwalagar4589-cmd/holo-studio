# ADR-0001: Primary Frontend and Prototype Integration

**Date:** 22 December 2026  
**Status:** PROPOSED — not approved by founder or Claude.  
**Decision owner:** Prajwal (founder).  
**Prepared by:** ChatGPT/Codex.

## Context

The repository contains two overlapping frontend paths:
1. A React/Vite + React Three Fiber application under the repository root. It currently hosts the pen assembly workspace and is being migrated toward a canonical scene model.
2. An imported standalone HTML/Three.js dashboard under claude-build/, with a separate Python server and real-estate/floor-plan experiments.

Maintaining both as independent product applications would duplicate interaction, rendering, scene state and backend integration. Deleting either before its features are audited would risk losing useful work.

## Options considered

### Option A — React/Vite becomes the primary application; migrate selected dashboard capabilities
**Pros**
- Existing React scaffold has a build, tests and CI workflow.
- TypeScript and component boundaries support modular growth.
- Canonical scene and domain modules can be integrated without embedding a second application.
- Easier to share one scene state, undo system, viewport and navigation shell across manufacturing/property workspaces.

**Cons**
- Requires deliberate porting of dashboard features and server contracts.
- Some standalone interactions may need redesign rather than copy/paste.
- Migration can take longer than keeping the existing dashboard temporarily.

### Option B — Standalone dashboard becomes primary; React scaffold is archived
**Pros**
- Preserves the more developed standalone prototype and its current visual experiments.
- Potentially quicker to demo existing dashboard-specific features.

**Cons**
- Existing single-file structure is harder to test and modularize as product scope expands.
- Would need a new build/test architecture and typed domain boundaries.
- Existing React work and CI would be stranded or duplicated.

### Option C — Maintain two independent applications
**Pros**
- Each prototype can evolve without immediate migration.
- Useful for short-lived feature comparisons.

**Cons**
- Duplicates scene model, controls, UI, API, tests and documentation.
- Risks inconsistent geometry semantics and diverging workflows.
- Increases support and maintenance burden.

## Proposed decision

Choose **Option A** as the target direction: React/Vite is the primary product shell. Keep claude-build/ intact as a reference and migration source until each useful feature is ported and tested. Do not delete or rewrite the standalone dashboard as part of unrelated work.

This is a proposal only. Do not treat it as approved until Prajwal explicitly accepts it after Claude's technical review.

## Migration plan

1. Preserve both implementations and their history.
2. Stabilize the canonical scene schema and domain tests.
3. Move one capability at a time behind React modules:
   - viewport/selection;
   - assembly hierarchy and explode/reassemble;
   - gesture adapter;
   - property scene editor/walkthrough;
   - AI proposal and file workflows.
4. Reuse or replace backend routes only after API contracts and security review.
5. Add parity tests for each migrated capability.
6. Keep the standalone implementation available until the replacement passes tests and the founder accepts the migration.
7. Archive or remove duplicated code only in a dedicated reviewed PR.

## Consequences if approved

- Root React/Vite app becomes the canonical user-facing application.
- claude-build/ remains a reference/prototype archive during migration.
- New product features should be implemented in modular React/domain code unless an approved exception exists.
- Both manufacturing and real estate use the same scene core with separate domain modules.

## Review questions

- Does Claude identify any standalone feature that would be materially harder to port than expected?
- Does the founder agree React/Vite is the primary long-term shell?
- Is there a reason to keep a second independent app after migration?
