# Branch integration plan

**Status:** Planning note only. No merge, rebase, cherry-pick or architecture decision is authorized by this document. Founder review remains required.

## Current open work

| PR | Branch | Base | Scope |
|---|---|---|---|
| [#1](https://github.com/prajwalagar4589-cmd/holo-studio/pull/1) | `claude-import/initial-codebase` | `main` | Import legacy standalone dashboard, Python service and project history |
| [#2](https://github.com/prajwalagar4589-cmd/holo-studio/pull/2) | `codex/real-estate-walkthrough-spec` | PR #1 branch | Canonical scene architecture, property geometry/navigation, evidence and AI proposal foundations |
| [#3](https://github.com/prajwalagar4589-cmd/holo-studio/pull/3) | `chore/revert-unreviewed-main-docs` | `main` | Remove accidentally direct-to-main documentation so reviewed copies can be introduced deliberately |
| [#4](https://github.com/prajwalagar4589-cmd/holo-studio/pull/4) | `codex/part-inspector-measurement` | `main` | Manufacturing inspector, measurements, material/mass estimates and variants |
| [#5](https://github.com/prajwalagar4589-cmd/holo-studio/pull/5) | `codex/prototype-build-checks` | PR #4 branch | Build-envelope/minimum-feature checks and inspector interaction fixes |
| [#6](https://github.com/prajwalagar4589-cmd/holo-studio/pull/6) | `codex/imported-mesh-metrics` | PR #5 branch | Geometry-based triangle-mesh analysis foundation |
| [#7](https://github.com/prajwalagar4589-cmd/holo-studio/pull/7) | `codex/property-plan-tracing` | PR #2 branch | User-traced floor-plan to property draft and first-person walkthrough integration |

All seven PRs are open and unmerged. PR #1 currently reports a mergeability conflict; check its latest diff and branch state before any integration.

## Important integration conflict

PR #2 and PR #4 both change the React/Vite application shell, especially `src/main.tsx` and styling, but they have different scene models:

- PR #2 uses the canonical scene schema, stable entity IDs, property workspace and semantic property model.
- PR #4 uses a smaller legacy parts array and primitive-specific manufacturing inspector.

Merging both application shells as if they were independent features risks replacing one workspace with the other or leaving duplicate state models. PR #5's prototype checks are tied to the PR #4 primitive scene. PR #6's mesh analyser is format-independent and is the easiest manufacturing foundation to port into the canonical scene. PR #7 is built on the PR #2 property architecture.

## Recommended consolidation path

1. **Resolve PR #3 deliberately.** If the founder approves the cleanup, merge it before PR #2 reintroduces the reviewed specification documents. Do not merge PR #3 after PR #2, because it would remove those documents. If PR #2 is merged first, close PR #3.
2. **Review PR #1 and PR #2 as one import/architecture sequence.** Preserve the legacy dashboard and README history as reference material, but keep its data/model binaries out of the repository until licensing and security checks are complete.
3. **Use the canonical scene architecture from PR #2 as the proposed integration target.** This is a recommendation, not an accepted ADR. It already supports stable entity IDs, relationships, transforms, revisions and property entities.
4. **Port manufacturing features from PR #4/#5 into that canonical scene rather than merging their whole application shell.** Adapt inspector calculations to canonical part entities and geometry asset references. Preserve the PR #5 interaction fixes.
5. **Port PR #6's mesh analysis as a geometry-asset service.** Feed it triangulated buffers from a future importer; do not expose a mass estimate for invalid/open meshes.
6. **Integrate PR #7 after the PR #2 property base.** Keep floor-plan evidence local, preserve measured/inferred provenance and retain the explicit limitation that this is manual geometric reconstruction, not AI photorealism.
7. **Retire duplicate shells only after parity checks.** Compare the consolidated workspace against legacy manufacturing workflows (BOM, section cut, assembly steps, scripted demo) and the property workflow before removing or archiving anything.

## Validation gates before founder review

- One application shell and one canonical scene/asset model.
- No loss of PR #2 property geometry/navigation or PR #4 manufacturing inspector capability.
- CI passes on the consolidated target branch.
- Browser E2E covers part selection/measurement, build checks, imported-mesh analysis, floor-plan calibration/tracing, opening placement and first-person door traversal.
- Legacy archive binaries, datasets and CC BY-NC demo geometry remain excluded unless rights and repository handling are approved.
- No paid AI provider, external upload or production data transfer without explicit approval.

## Merge policy

Do not merge PRs automatically. Do not force-push shared branches. Keep PR stacks explicit, update their base only after the parent is reviewed, and record the exact integration commit and CI run in the root README and project status.
