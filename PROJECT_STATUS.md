# Holo Studio — Project Status

**Last updated:** 22 December 2026  
**Branch:** claude-import/initial-codebase  
**Status:** Early prototype and architecture consolidation. Claude review pending.

## Product direction
- Primary: manufacturing R&D, product design and prototyping.
- Secondary: real-estate/architectural visualization and builder sales-office walkthroughs.
- Core: responsive 3D workspace, assembly hierarchy, selection, exploded views, small hand gestures, AI-assisted structured geometry proposals, undo/redo and specialist-tool export.
- Intensive build work planned after JEE Advanced, around May 2027. Preparatory engineering/documentation may continue meanwhile.

## Repository and prototype
- GitHub repository: private.
- Existing React/Vite scaffold: present on the default branch; preserve until a migration decision is reviewed.
- Claude standalone dashboard: imported as claude-build/holo-studio-dashboard.html.
- Claude local server/API adapter: imported as claude-build/server.py.
- Full supplied Claude README: preserved in docs/CLAUDE_BUILD_README_ARCHIVE.md.
- Import manifest: docs/IMPORT_MANIFEST.md.
- Floor-plan validation module and unit tests: added under claude-build/.
- Import branch: claude-import/initial-codebase.
- Draft PR: https://github.com/prajwalagar4589-cmd/holo-studio/pull/1.

## Verified in this work session
- Python syntax compilation was reported for source scripts and test scripts in the uploaded archive.
- Browser E2E could not start because the Playwright Chromium executable was unavailable.
- No real webcam, NVIDIA API, local GPU training or founder-laptop performance test has been run.
- The new geometry validator has been written, but its test suite must be executed in a configured environment before it can be called passing.
- Large dataset files, model binary, training scripts, example plans and screenshot assets are documented as not yet committed; check docs/IMPORT_MANIFEST.md before assuming they exist in Git.

## Main technical risks
1. Two overlapping front-end approaches need a deliberate integration decision.
2. Initial floor-plan validation was too permissive; new checks need tests and further geometry/domain validation.
3. AI-generated geometry needs preview/accept/undo, provenance and stronger validation.
4. Dataset provenance and commercial-use rights must be confirmed.
5. Actual target-machine performance and camera ergonomics remain unmeasured.

## Immediate next milestone
Complete repository audit, architecture decision and canonical scene schema; then prove a reliable assembly interaction loop before broadening AI or holographic hardware work.

## Status rules
Only mark a feature complete after evidence and applicable tests. Keep measured, partial, planned, blocked and untested items distinct. Append dated updates rather than deleting history.


## 23 December 2026 — Dashboard review update

- Added a root-level Windows launcher for the imported standalone dashboard: `scripts/Run-Standalone-Dashboard.ps1`.
- Added `docs/DASHBOARD_INTEGRATION.md` describing the two dashboard shells and a safe integration path.
- Added `docs/PRODUCT_PROGRESS.md` with capability status, evidence and remaining work.
- Important: the exact Freecode archive differs from the earlier `claude-build/` import and has not yet been published as a GitHub source branch. The launcher runs the existing imported prototype, not a falsely labelled Freecode copy.
- No PR has been merged. Exact source reconciliation and unified dashboard architecture remain pending.
