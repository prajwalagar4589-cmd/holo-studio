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



## 2026-12-22 — ChatGPT — Manufacturing inspector and measurement milestone

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Implement the first component-inspection and measurement workflow in the primary React/Three.js workspace.
- **Branch:** `codex/part-inspector-measurement`.
- **Commit / PR:** Implementation `a4a327402ee4a4b3a6c2a2647e1bacb9b35eccb6`; follow-up fix `01cb94bd47a8701ed721f081918dc82b8bf26131`; [PR #4](https://github.com/prajwalagar4589-cmd/holo-studio/pull/4).
- **Files changed:** `src/main.tsx`, `src/scene.mjs`, new `src/manufacturing.mjs`, `src/style.css`, `tests/scene.test.mjs`, `README.md`, `docs/development.md`, new `docs/MANUFACTURING_INSPECTION.md`.
- **Tests run and results:** `node --test tests/*.test.mjs` — 8/8 passed. TypeScript syntax/type flow was checked using temporary ambient declarations because project dependencies were not installed in this environment; this is not a substitute for the dependency-backed build. GitHub Actions CI was triggered by the PR and was queued/in progress at handoff time. Browser E2E was not run locally.
- **Status:** Partial — feature code and documentation are pushed for review; full dependency-backed build and browser interaction verification remain pending.
- **Limitations or risks:** The current pen is rendered as cylinders/frustums, so volume and mass estimates describe those primitives, not arbitrary CAD geometry. Manual calibration affects dimensional accuracy. Variants are session-only. No stress, tolerance, fit or manufacturability analysis is implemented.
- **Next action requested:** Cursor should review PR #4, run the full `npm install`, `npm test` and `npm run build` workflow in a normal development environment, and test pointer measurement/OrbitControls in-browser. Report any corrections in a new append-only handoff entry rather than duplicating this feature. After review, continue toward project-file persistence and generic imported-part inspection.


## 2026-12-22 — ChatGPT — CI result for PR #4

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Record the completed automated verification for the manufacturing inspector milestone.
- **Branch:** `codex/part-inspector-measurement`.
- **Commit / PR:** Current implementation head before this log entry: `7885418356f975d5418673d5302ecf862268c969`; [PR #4](https://github.com/prajwalagar4589-cmd/holo-studio/pull/4).
- **Files changed:** This handoff log only.
- **Tests run and results:** GitHub Actions run [51082653092](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51082653092) completed successfully. The workflow passed npm install, npm test, npm run build and Python service unit tests. PR reports mergeable.
- **Status:** Implemented; automated repository CI is green. Manual browser interaction review remains outstanding.
- **Limitations or risks:** The documented geometry/calibration/variant limitations in the preceding entry remain.
- **Next action requested:** Cursor/Prajwal review PR #4 and exercise the live browser workflow. Do not merge until Prajwal is satisfied with the interaction and scope.


## 2026-12-22 — ChatGPT — Preliminary prototype constraint screening

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Implement the next manufacturing slice after the inspector: coarse build-envelope and minimum-feature screening for the current primitive assembly.
- **Branch:** `codex/prototype-build-checks`, stacked on PR #4 head `779cd89a565fe7cdc03a106a0444b2a55d8aec88`.
- **Commit / PR:** Branch commits are recorded in the PR when opened.
- **Files changed:** New `src/prototypeChecks.mjs`, `tests/prototypeChecks.test.mjs`, `docs/PROTOTYPE_CONSTRAINT_CHECKS.md` and `docs/UPLOADED_ARCHIVE_AUDIT.md`; updates to `src/main.tsx`, `README.md`, `docs/development.md` and this handoff log.
- **Tests run and results:** `node --test tests/*.test.mjs` — 14/14 passed locally across the inspector and prototype-check unit suites. Full dependency-backed repository tests/build and browser interaction are not yet run in this environment.
- **Status:** Implemented as a pure calculation module and a preliminary inspector panel; CI/browser validation pending.
- **Limitations or risks:** Checks are only for the current cylinder/frustum proxy scene. Build envelope is axis-aligned in the current orientation. Minimum feature is a coarse external-diameter estimate, not wall thickness or slicer analysis. A pass is not proof of printability or manufacturing readiness. Uploaded legacy archive data and the CC BY-NC pen asset must not be reused commercially without appropriate rights.
- **Next action requested:** Review this stacked PR and the outstanding PR #4 review findings. Integrate only after review, then extend toward arbitrary imported-mesh bounds and licensed manufacturing assets.


## 2026-12-22 — ChatGPT — CI result for prototype constraint checks

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Record repository CI verification for the preliminary prototype-check panel.
- **Branch:** `codex/prototype-build-checks`.
- **Commit / PR:** Head `a8a7e54e82efe0dd75a1841f10dcb3a719946d76`; [PR #5](https://github.com/prajwalagar4589-cmd/holo-studio/pull/5).
- **Files changed:** No product code in this handoff-only entry.
- **Tests run and results:** GitHub Actions [run #464](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51150042966) completed with success. `npm install`, `npm test`, `npm run build` and `python -m unittest discover -s service` all completed successfully. The local combined Node test run was 14/14 passing.
- **Status:** Automated CI passed. Browser pointer/interaction review and physical printer tests remain unverified.
- **Limitations or risks:** The check is restricted to the current cylinder/frustum proxy parts and axis-aligned build envelope; it is not slicer or manufacturing validation.
- **Next action requested:** Cursor/Prajwal review PR #4 first and then PR #5. Do not merge either PR without founder approval.


## 2026-12-22 — ChatGPT — Inspector review follow-up

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Address the two outstanding PR #4 review findings without editing PR #4's branch directly.
- **Branch:** `codex/prototype-build-checks`, stacked on `codex/part-inspector-measurement`.
- **Commit / PR:** Follow-up code commit `f659063a3ea690d8ee5044a93af8561893d6714a`; [PR #5](https://github.com/prajwalagar4589-cmd/holo-studio/pull/5).
- **Files changed:** `src/main.tsx`, new `src/pointerIntent.mjs`, new `tests/pointerIntent.test.mjs`.
- **Tests run and results:** `node --test tests/*.test.mjs` — 17/17 passed locally. GitHub Actions run #472 was queued at handoff time.
- **Status:** Implemented in the stacked follow-up branch; browser pointer-capture behaviour still needs manual verification.
- **Limitations or risks:** The 5 px click threshold is a provisional interaction constant and may need tuning for touch/high-DPI devices. Pointer capture and OrbitControls interaction must be checked in a real browser.
- **Next action requested:** Review the stacked changes with PR #5. Merge PR #4 then PR #5 only after founder review; do not merge automatically.


## 2026-12-22 — ChatGPT — Inspector follow-up CI result

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Record automated verification after addressing the two PR #4 review findings in the stacked follow-up.
- **Branch:** `codex/prototype-build-checks`.
- **Commit / PR:** Code commit `f659063a3ea690d8ee5044a93af8561893d6714a`; [PR #5](https://github.com/prajwalagar4589-cmd/holo-studio/pull/5).
- **Files changed:** Handoff documentation only.
- **Tests run and results:** GitHub Actions [run #472](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51150436547) completed successfully. `npm install`, `npm test`, `npm run build` and `python -m unittest discover -s service` all passed. Local Node suite: 17/17 passing.
- **Status:** Automated verification passed; live browser pointer interaction is still untested.
- **Limitations or risks:** Pointer capture and OrbitControls must be exercised in a real browser. The prototype checks remain limited to the current primitive proxies.
- **Next action requested:** Review PR #4 followed by PR #5. Founder approval is required before merge.


## 2026-12-22 — ChatGPT — Open branch integration map

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Document safe consolidation order for the open PR stacks.
- **Branch:** `codex/prototype-build-checks`.
- **Commit / PR:** PR #5 branch; integration plan added as `docs/BRANCH_INTEGRATION_PLAN.md`.
- **Files changed:** New integration-plan document plus append-only README notes.
- **Tests run and results:** Documentation-only; no new code tests required. Parent implementation CI is recorded in PR #4–#6.
- **Status:** Planning note; no branch has been merged or architecture decision accepted.
- **Limitations or risks:** PR #2 and PR #4 both modify the React app shell and use different scene representations. Merging both wholesale may overwrite features or create duplicate state models.
- **Next action requested:** Founder reviews the recommended canonical-scene target. Then port manufacturing features into it rather than merging duplicate app shells.


## 2026-12-22 — ChatGPT — Imported triangle-mesh analysis foundation

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Prepare geometry-based inspection for imported manufacturing parts, beyond the current cylinder/frustum pen proxy.
- **Branch:** `codex/imported-mesh-metrics`, stacked on `codex/prototype-build-checks` / PR #5.
- **Commit / PR:** Branch commits include `0db042de98095fc982d349cb068eec5ba2fc2d05`, `fb5c14c6ed71bac17f8aac200fd07f6890513d0d` and `ade00763b15e3176ccb57e7d254dfa147c3205e4`; PR pending creation.
- **Files changed:** New `src/meshAnalysis.mjs`, `tests/meshAnalysis.test.mjs`, `docs/IMPORTED_MESH_ANALYSIS.md`; README/development/handoff documentation.
- **Tests run and results:** Combined Node suite `node --test tests/*.test.mjs` — 27/27 passed locally.
- **Status:** Implemented as a format-independent geometry-analysis module; importer and UI integration remain pending.
- **Limitations or risks:** Edge-count closure and consistent winding are conservative preconditions for volume, not full CAD validity. Self-intersections, vertex-manifoldness, cavity semantics, units metadata and CAD tolerances are not checked. Do not describe estimates as certified volume or manufacturability.
- **Next action requested:** Review the module; then implement secure local mesh import with explicit unit/transform handling and source provenance before exposing geometry-derived mass in the inspector.


## 2026-12-22 — ChatGPT — Imported mesh analysis CI result

- **From / to:** ChatGPT → Prajwal and Cursor.
- **Task:** Record automated verification for the geometry-based imported-mesh analysis foundation.
- **Branch:** `codex/imported-mesh-metrics`.
- **Commit / PR:** PR #6, head `ab8bf83962dc0f1d5d57079dcc5d86c5d2c25877`.
- **Files changed:** Handoff documentation only.
- **Tests run and results:** GitHub Actions [run #492](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51151274679) completed successfully. `npm install`, `npm test`, `npm run build` and `python -m unittest discover -s service` all passed. Local combined Node suite: 27/27 passing.
- **Status:** Automated CI passed; importer and UI integration remain pending.
- **Limitations or risks:** Edge-closed and consistently wound topology is not full CAD validity. Self-intersections, vertex-manifoldness and CAD tolerances are not checked.
- **Next action requested:** Review PR #6 after PR #5. Continue with a local GLB/OBJ/STL import adapter and explicit unit/transform/provenance handling.


## 2026-12-23 — ChatGPT — Portable project save and restore

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Close the immediate persistence gap in the manufacturing workspace with a portable, validated project file.
- **Branch:** `codex/project-save-load`, based on the PR #6 imported-mesh analysis head.
- **Commit / PR:** Implementation commits: `3969243a210e6277255a28746e20345ef2861f9c` (project document module), `99e2b9cade5876007b18dab43a63a4eaf88cc6e7` (tests), `c18f39b310b7b090ee0d9c4820203f241f39954f` (UI integration). PR creation and CI are pending.
- **Files changed:** `src/projectStore.mjs`, `tests/projectStore.test.mjs`, `src/main.tsx`; this handoff, README and development guide; new `docs/PROJECT_FILE_FORMAT.md`.
- **Behaviour:** Save downloads a `.holo.json` file. Open validates the entire document before replacing the active scene, then restores scene parts, selected component, view mode, calibration, variants, measurements and build-envelope inputs. The document is versioned and has a 10 MB input limit.
- **Tests run and results:** Added unit coverage for round-trip state, edited scene revisions, unsupported versions, malformed/oversized JSON, duplicate IDs, invalid calibration, dangling selections, unsafe variant/measurement references and invalid build envelopes. These tests have been committed but have not yet been executed locally; CI is required before claiming a pass.
- **Status:** Implemented on branch; automated verification pending.
- **Limitations or risks:** No browser E2E has been run. No cloud sync or browser autosave is included. Imported binary mesh assets are not embedded in the project file yet. Successful open starts a new undo history at the restored revision.
- **Next action requested:** Review the PR and CI; add browser save/reopen coverage; then extend the project manifest to include imported mesh assets, source hashes, units, transforms and provenance. Keep import local-first and do not add paid/cloud storage.


## 2026-12-23 — ChatGPT — Project persistence PR publication correction

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Correct the publication status in the preceding handoff entry.
- **Branch:** `codex/project-save-load`.
- **Commit / PR:** PR #11 is now open: https://github.com/prajwalagar4589-cmd/holo-studio/pull/11. It targets `codex/imported-mesh-metrics` and is stacked after PR #6. The PR reports mergeable at the latest check; no merge has occurred.
- **Files changed:** `src/main.tsx` download URL cleanup now waits one second after triggering the download to avoid revoking the object URL before the browser has consumed it.
- **Tests run and results:** GitHub Actions push run #571 was queued; no passing result is claimed yet.
- **Status:** PR published; automated checks pending.
- **Limitations or risks:** Browser download and file-picker behaviour still needs E2E validation.
- **Next action requested:** Review CI and the full PR stack before considering integration.


## 2026-12-23 — ChatGPT — Project save TypeScript CI correction

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Fix the first GitHub Actions build failure found after publishing PR #11.
- **Branch:** `codex/project-save-load`.
- **Commit / PR:** Fix commit 7fb30725b87ce5b28c6fb78986aa2d71c93d7d88; PR #11.
- **Files changed:** `src/main.tsx` — annotate the restored scene-part lookup callback because the imported JavaScript scene module does not provide a TypeScript inference type.
- **Tests run and results:** The first CI attempt ran all 35 Node tests successfully (including all 7 new project-file tests) but failed TypeScript build with TS7006 at the untyped lookup callback. This commit addresses that exact diagnostic; rerun is pending.
- **Status:** CI failure diagnosed and fix pushed; verification pending.
- **Limitations or risks:** npm audit reported 2 existing dependency vulnerabilities (one moderate, one critical); no dependency upgrades were attempted in this feature patch.
- **Next action requested:** Confirm the new CI run passes npm test, npm run build and Python tests. If it does, add browser-level save/open tests before product readiness claims.


## 2026-12-23 — ChatGPT — Local asset import preflight boundary

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Establish a conservative local-file validation boundary before connecting GLB/glTF, OBJ and STL geometry loaders.
- **Branch:** `codex/asset-import-preflight`, based on `codex/project-save-load` (PR #11 stack).
- **Commit / PR:** Implementation and PR publication pending in this entry's creation sequence.
- **Files changed:** `src/assetImport.mjs`, `tests/assetImport.test.mjs`, `docs/ASSET_IMPORT_PREFLIGHT.md`; append-only handoff update.
- **Behaviour:** Enforces a 50 MB cap, simple local filenames, allowlisted extensions and MIME consistency; checks GLB v2 magic/version/declared length; requires glTF 2.0 JSON and blocks external buffer/image URLs; checks basic OBJ/STL signatures. Returns provenance plus explicit unknown-units/not-yet-parsed markers.
- **Tests run and results:** Nine Node tests authored for acceptance/rejection paths. They have not been executed in this remote GitHub editing environment; CI is required before claiming a pass.
- **Status:** Partial foundation. This is preflight only, not a geometry importer and not yet connected to the UI.
- **Limitations or risks:** No geometry parsing, hash calculation, hierarchy/transform preservation, units inference, topology validation or browser file-picker testing. Binary STL content validation remains the responsibility of the eventual parser. External glTF resources are intentionally blocked.
- **Next action requested:** Review the preflight boundary, run full CI, then implement local GLB first with bounded node/triangle counts, source hash, explicit units/axis conversion, hierarchy preservation and mesh-analysis integration. Add real licensed fixture round-trip tests before claiming import support.


## 2026-12-23 — ChatGPT — Real local 3D asset import and project embedding

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Goal:** Turn the import preflight from PR #12 into actual local geometry loading in the manufacturing viewport, then preserve smaller assets in portable projects.
- **Branch:** `codex/real-3d-asset-import`, based on `codex/asset-import-preflight` (PR #12 stack).
- **Files:** `src/assetLoader.ts`, `src/main.tsx`, `src/projectStore.mjs`, `tests/projectStore.test.mjs`, `src/assetImport.mjs`, `docs/REAL_ASSET_IMPORT.md`, README and this handoff.
- **Implemented:** Three.js GLTFLoader (GLB/glTF 2.0), OBJLoader and STLLoader; local preflight before parsing; imported scene rendered in the existing viewport; GLTF/OBJ scene graph retained; inspector displays source-coordinate bounds and node/mesh/vertex/triangle counts. Files up to 6 MB are embedded in .holo.json and restored by invoking the same local loader. Larger files are session-only and explicitly warned at save time.
- **Resource controls:** 50 MB source file cap from preflight; post-parse caps at 20,000 nodes, 5 million vertices and 2 million triangles. External glTF URIs other than data URIs are blocked. No remote fetch is intentionally initiated.
- **Tests authored:** Added project round-trip, invalid/oversized embedded asset, and legacy asset-free project compatibility tests. Existing preflight tests remain. The full GitHub Actions workflow is the required verifier; no CI pass is claimed for this branch yet.
- **Important limits:** Source units remain unknown; visual fit scaling is not calibration. Mesh analyser is not yet wired to imports. No component tree controls, source hashes, OBJ MTL/textures, large asset sidecar package, browser E2E, or hostile-file worker isolation. Resource caps are checked after parser allocation as well as at file-size preflight. No redistributable real fixtures have been added yet.
- **Next work:** (1) Connect imported triangle buffers to `analyzeTriangleMesh`, preserving node transforms and reporting source-unit area/volume/topology with clear units. (2) Add per-asset unit/axis calibration and component tree selection. (3) Add licensed real fixture browser tests for each format, hierarchy and save/reopen. (4) Design a sidecar asset bundle for files above 6 MB.
- **Cross-agent request:** Claude review loader security, scene contract and import UI integration. Freecode identify equivalent BOM/section-cut/component-tree workflows and map them to this React scene without replacing the standalone archive or React shell. Keep legacy non-commercial pen assets and training data out of commits.
- **Founder decisions:** None requested. No paid service, cloud upload, merge or destructive change.
- **PR:** To be published from `codex/real-3d-asset-import` stacked on PR #12; exact PR link will be added after creation.


### Follow-up within the same milestone — imported mesh analysis connected

- Connected imported GLB/glTF/OBJ/STL mesh buffers to `analyzeTriangleMesh`. Vertices are transformed by each mesh's world matrix before aggregation, so nested node transforms are reflected in the aggregate bounds/analysis.
- Import inspector now shows surface area, conservative enclosed volume and edge/winding diagnostics. The analyser is invoked with a unit scale of 1 solely to report **source-coordinate units**: source-units² and source-units³. These values are not mm²/mm³ and must not feed material mass/BOM or manufacturing checks until per-asset units and density are established.
- The import UI and project persistence edits were inspected after the initial writes; follow-up commits corrected missing asset inspector/persistence wiring and made project restore parse embedded geometry before mutating active scene state.


- **Viewport selection follow-up:** Imported meshes can now be clicked in the viewport; the inspector identifies the selected node and its parent. GLTF/OBJ object graph remains intact.
- **CI debugging evidence:** First full run #608 passed `npm test` (47/47) but failed TypeScript build on two inferred-JavaScript-module type mismatches. Fixed the loader call-site assertions in commit `5352cfea3b8e0bbe5c790212120bdab113a16ca9`. Replacement PR workflow run #613 is currently in progress; do not treat the first failure as resolved until the new run completes.


- **Final automated verification:** GitHub Actions [run #620](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51269648318) completed successfully on the import implementation commit. Dependency installation, `npm test` (47/47), `npm run build` (TypeScript + Vite), and `python -m unittest discover -s service` all passed. Earlier attempts #608 and #613 failed on TypeScript typing issues; the failures were diagnosed from job logs and corrected before run #620. This pass does not constitute browser E2E or real fixture validation.
- **PR:** [PR #13](https://github.com/prajwalagar4589-cmd/holo-studio/pull/13) open, unmerged, based on PR #12. Latest code is CI-verified; docs-only commits after the tested code commit do not change runtime code.


### Follow-up — per-asset physical calibration

- Added a known-longest-side (mm) input and optional material-density selection for the imported asset. Re-runs `analyzeTriangleMesh` against preserved world-transformed source buffers at the user-provided mm/source-unit factor.
- Once calibrated, inspector reports dimensions in mm, area in mm², enclosed volume in mm³ and rough mass only when a material density is explicitly selected and topology/winding permit volume. Without calibration, metrics remain source units and mass is unavailable.
- Asset calibration and material are persisted with embedded assets in .holo.json. Project-store tests now validate calibration range and known material keys.
- This is user-supplied scale calibration, not automatic unit inference. Incorrect reference dimensions/density produce incorrect estimates; axis conversion, tolerance/strength/CAD checks remain absent.


- **Calibration verification:** GitHub Actions [run #655](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51270383852) completed successfully after correcting embedded-asset validation syntax and a TypeScript material-key narrowing error. Final run: Node tests 49/49, TypeScript/Vite production build passed, Python service tests passed. This run covers the per-asset calibration/material persistence code and generic MIME acceptance.


- **Visual selection follow-up:** Clicking an imported mesh node now draws a live yellow bounding-box helper around the selected object in the viewport, while the inspector shows its name and parent. This is selection feedback only; per-node editing/transforms and full hierarchy tree controls remain future work.


- **Selection-outline CI:** GitHub Actions [run #663](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51270616914) completed successfully after adding the live BoxHelper outline around selected imported mesh nodes. Node tests, TypeScript/Vite build and Python service tests passed.


### Follow-up — imported component hierarchy navigator

- Added a read-only hierarchy navigator for imported GLB/glTF and OBJ object graphs. It shows nodes/groups and meshes, indents descendants by depth, allows selecting a node, and connects to the existing viewport selection outline and selected-node inspector.
- To avoid a huge DOM tree, the panel displays at most the first 100 nodes and states the total. Underlying source hierarchy remains intact. Per-node editing, rename, visibility toggles, drag/reparent and assembly constraints are not implemented.

- **Hierarchy navigator CI:** GitHub Actions [run #674](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51270763980) passed after the component-tree navigator was added. Node tests, TypeScript/Vite build and Python service tests all passed.


## 2026-12-23 — ChatGPT — Multi-solid volume aggregation correction

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Goal:** Correct a geometry-analysis failure mode before imported volume/mass estimates are used in broader manufacturing workflows.
- **Branch:** `codex/real-3d-asset-import`, continuing PR #13 on its existing dependency stack.
- **Commits:**
  - `2ca67a0c30e42e7c4a845c102021196bc3c04891` — update `src/meshAnalysis.mjs`.
  - `adda1b0f8b613f6c764114105ae43bb581db41d8` — add regression test in `tests/meshAnalysis.test.mjs`.
  - `27113244841000c6b413f4e90aa84c2488c198cd` — update `docs/REAL_ASSET_IMPORT.md`.
  - `43f6516813367916aec671e479fff6e1c471336f` — append README milestone.
- **Finding:** Imported assemblies may contain multiple disconnected closed solids whose triangle winding conventions differ. Summing signed volume over the entire combined buffer can cancel oppositely oriented solids even when each component is closed and consistently wound. The aggregate result could therefore understate volume and the optional density-based mass.
- **Fix:** The analyser now uses a disjoint-set over triangle vertices to identify connected components, accumulates signed tetrahedral volume per component, and sums the absolute volume of each component. Edge closure and per-edge winding checks remain required before volume is exposed.
- **Regression test:** Two disconnected unit cubes are combined, with the second cube's winding reversed. Expected combined volume is 2 mm³ and at 2.7 g/cm³ the mass is 0.0054 g. The test also checks that the disconnected-shell warning is emitted.
- **Important caveat:** Disconnected shells are treated as separate solids. Nested cavity relationships are not inferred and may be over-counted; self-intersections, vertex-manifoldness, shell semantics and CAD tolerances remain unchecked. This is not a CAD kernel or certified mass calculation.
- **Documentation:** Updated the import guide to reflect the already-implemented read-only hierarchy navigator and the new shell-volume caveat; appended a README milestone.
- **Tests and evidence:** Regression test has been added but has **not yet been executed** in this environment. The latest previously verified CI run remains #674, which predates this correction. A new passing CI run is required before calling the fix verified.
- **Browser/device status:** No real-browser fixture E2E, Windows hardware, webcam, CAD round-trip or human usability testing has been performed.
- **Cross-agent requests:** Claude — review the connected-component volume semantics and confirm the caveat is sufficiently conservative. Freecode — identify whether the archived dashboard/BOM uses per-component rather than aggregate signed volume, and report any integration assumptions; do not replace either app shell or import non-commercial assets.
- **Next actions:** (1) Confirm CI for the regression test and TypeScript/Vite build. (2) Add redistributable generated GLB, OBJ, ASCII STL and binary STL browser fixtures and test import → hierarchy → calibration → project save → reopen. (3) Add per-node visibility and transforms only after selection state and asset disposal are covered by tests. (4) Continue sidecar packaging for assets above 6 MB.
- **Founder decisions:** None requested. No paid service, external upload, destructive change or merge performed.


### Verification update — multi-solid volume correction

- GitHub Actions [run #684](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51271273258) completed successfully for regression-test commit `adda1b0f8b613f6c764114105ae43bb581db41d8`.
- All workflow steps passed: dependency installation, `npm test`, TypeScript/Vite production build and Python service tests.
- This is automated CI verification of the new connected-component volume path and regression test. It is not browser E2E, CAD validation or physical-device testing.


## 2026-12-23 — ChatGPT — Browser E2E harness for local asset import

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Goal:** Replace the outstanding browser-validation TODO with an automated Chromium path using small self-generated fixtures that do not introduce third-party model licensing.
- **Branch:** `codex/real-3d-asset-import`, PR #13.
- **Commits:**
  - `f4097a583c9b524a0f8b05bbc2290b52806bd97c` — add `tests/browser/import.e2e.mjs`.
  - `845856dd2129e8b238dc65534c7fae6d14e5a5e8` — add browser CI job.
  - `2d27eda69c38e734e44b08661b740aa0b77152e9`, `e26e96a59aa2be13299c3d46d149a76cf115e815`, `c9a1abe8e91a3cd575ce21d69fccf2e87730bd14` — correct fixture triangle counts and stabilize async UI waits.
  - `901e18431863d954aa4cf8552d6dcbb51f5422c7` — pin browser job to Ubuntu 24.04.
  - `9dbea74f824b377197f01eab87270308d85b1fb3` — assert hierarchy-node selection updates the inspector.
- **Test coverage:** Runtime-generated GLB fixture; two-object OBJ fixture with named Housing and Bracket hierarchy; ASCII STL; binary STL. The browser path imports each format, checks triangle counts, verifies GLB/OBJ hierarchy selection, calibrates the OBJ using a supplied 25 mm longest side, selects a material, downloads a portable project, removes the active asset, reopens the project and verifies embedded geometry plus calibration restore.
- **CI architecture:** Added a separate `browser-e2e` job that depends on the existing test/build job. It installs Playwright transiently in the runner (not a product dependency), installs Chromium and runs the browser script. The runner is pinned to `ubuntu-24.04`: the first attempt on the then-current `ubuntu-latest` (Ubuntu 26.04) failed because Playwright 1.55 did not support that runner image.
- **Debugging evidence:** Run #697 installed the test dependencies but stopped before browser execution due to the Ubuntu 26.04 incompatibility. Run #705 ran Chromium on Ubuntu 24.04 and successfully imported the GLB, but the script failed because it searched for the GLB node name in the asset metrics panel instead of the hierarchy tree. The assertion was corrected and node-selection assertions were added.
- **Latest verification status at handoff:** Run #707 is in progress. Its standard job has passed dependency installation, Node tests, TypeScript/Vite production build and Python service tests. The browser job has started; its final result is not yet available. Do not claim browser E2E success until the job completes green.
- **Limits:** Fixtures are synthetic and intentionally minimal; this validates the app's browser upload/loader/inspector/persistence path, not vendor CAD interoperability, complex real-world assemblies, model repair, large-file stress, malicious-file sandboxing or founder-device performance. No actual Windows/webcam testing has been done.
- **Next actions:** (1) Inspect run #707 and fix any remaining browser failures. (2) Keep the E2E job stable without adding Playwright to production dependencies. (3) Add browser coverage for invalid files, large-file warning and project-open failure atomicity. (4) Continue safe per-node transforms/visibility only after lifecycle/disposal tests exist.
- **Cross-agent requests:** Claude — review the browser loader path and failure atomicity. Freecode — identify equivalent archive flows to cover without importing non-commercial fixtures. Founder — no action needed yet.
- **Founder decisions:** None. No merge, paid service, remote upload or non-commercial fixture import.


### Browser E2E follow-up — hierarchy selection diagnostic

- Run #707 completed with the standard Node tests, TypeScript/Vite build and Python service tests green, but browser E2E failed while waiting for the GLB node selection to appear in the inspector. The GLB itself loaded and the hierarchy row was found; the failure was specifically the selection-to-inspector assertion.
- The next test revision first waits for the hierarchy row to receive its selected CSS class, then asserts the inspector text separately so a mismatch will expose the actual selected-node label. Import failures now surface the UI's explicit error message rather than timing out while waiting for the panel.
- Commits: `1dbe59fe18edd9923ff64fbb8a3f4c8624edfd56` (surface import error details) and `c0841a67d567093e7fc199c8932fa5829e66b750` (selection assertion diagnostics).
- GitHub Actions run #715 is now executing the updated browser test. Its standard test/build/Python job has passed; the browser job is in progress. No browser pass is claimed yet.
- **Next action:** Inspect #715's browser job output. If the selected row becomes selected but inspector text remains stale, fix the app's selected-object resolution or make the intended selection contract explicit; do not weaken the test without understanding the mismatch.


### Browser E2E follow-up — selection assertion regex correction

- Run #715 completed with standard checks green and browser test failing only at the final inspector-text assertion after GLB hierarchy selection.
- The failure output confirms the actual UI state was correct: the hierarchy row had its selected class and the inspector showed `Selected node: FixturePart · parent: Group`. The test regex itself was over-escaped (`\\s` matched a literal backslash-s rather than whitespace).
- Corrected the assertion to use the intended whitespace matcher. This was a test bug, not an application selection bug.
- Fix commit: `05dd42147505039b3a2eb8206392b9c695999f21`.
- GitHub Actions run #721 is queued for this exact revision. Standard tests/build/Python and browser E2E must all pass before recording the browser milestone as verified.


## 2026-12-23 — ChatGPT — Correctness fixes from PR review and browser CI

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Branch:** `codex/real-3d-asset-import`, PR #13. No merge performed.
- **Review findings addressed:**
  1. `EXT_mesh_gpu_instancing`: GLTFLoader produces `InstancedMesh`, where transforms are stored per instance and are not included in `matrixWorld`. Added `src/meshBuffers.mjs` to expand every instance transform into world-space buffers and count effective mesh/vertex/triangle totals. `src/assetLoader.ts` now uses these helpers. Added tests using a two-instance box assembly, checking effective counts, world bounds and combined volume.
  2. Project size mismatch: `parseProjectDocument` rejects strings over 10,000,000 characters, while `serializeProjectDocument` previously had no matching limit. Serialization now checks the final formatted document before returning and gives a useful save-time error. Added a regression test with 10,000 valid measurements and oversized metadata.
- **Browser failure found and fixed:** Run #721 reached the OBJ fixture and reported `File MIME type does not match its extension`. Chromium labels local `.obj` uploads `application/x-tgif`; added this common legacy MIME alias to the OBJ allowlist and a preflight regression test. This keeps extension/content validation in place.
- **Files:** added `src/meshBuffers.mjs`, `tests/meshBuffers.test.mjs`; updated `src/assetLoader.ts`, `src/assetImport.mjs`, `src/projectStore.mjs`, `tests/assetImport.test.mjs`, `tests/projectStore.test.mjs`.
- **Commits:** `c401ecf` (instance-aware buffer helper), `248bdcd` (asset loader integration), `be21fad` (instance tests), `a3da08f` (OBJ MIME alias), `af94060` (MIME regression test), `8f99fb7` (serialization limit), `502a755` (size regression test), `dc4e020` (correct instance test bounds).
- **Verification:** GitHub Actions run #739 failed because the new instance test expected an incorrect maximum X bound (14.5 instead of the mathematically correct 13.5); corrected in `dc4e020`. Run #740 passed 54/54 Node tests, TypeScript/Vite build and Python service tests. Its browser job is still running through Chromium installation at the time of this handoff.
- **Review threads:** both Codex P2 findings were fixed and their inline threads resolved.
- **Limits:** Instance expansion is validated for ordinary rigid `InstancedMesh` transforms. Skinned/deformed geometry, morph-target evaluated positions, nested shell cavities, self-intersections and CAD-grade tolerances remain outside the current analyzer. The browser fixtures remain synthetic.
- **Next actions:** (1) Inspect run #740 browser job, fix any remaining real failures. (2) Add a generated glTF `EXT_mesh_gpu_instancing` browser fixture so the full GLTFLoader → inspector path is exercised, not just the helper. (3) Add browser tests for invalid-file rejection and project save-size rejection. (4) Continue per-node transforms/visibility only with disposal and persistence tests.
- **Founder attention:** GitHub API metadata currently reports the repository as public (`private: false`), although prior project instructions said private. I have not changed visibility. Founder should verify the intended visibility and switch it to private in GitHub settings if public visibility is unintended. Do not commit secrets or sensitive customer models.
- **Cross-agent requests:** Claude — review per-instance transform multiplication and whether all GLTF instancing extensions supported by Three r170 are covered. Freecode — check whether its archived BOM logic counts instanced geometry per occurrence. Founder — confirm intended repository visibility. No approval needed for these reversible engineering fixes; no merge or paid service was used.


### Browser E2E milestone — full import/save/reopen sequence passed

- GitHub Actions run #740 completed green: 54/54 Node tests, TypeScript/Vite production build, Python service tests and Chromium browser E2E.
- Browser log explicitly reports: `Browser E2E passed: GLB, OBJ hierarchy, ASCII STL, binary STL, calibration and embedded project save/reopen.`
- The earlier OBJ browser failure was correctly traced to Chromium's `application/x-tgif` MIME mapping and fixed in preflight. The full flow now passes with that browser-provided MIME.
- This is the first complete automated browser-level validation for this import workflow. It does not validate Windows hardware, large commercial assemblies, CAD interoperability, webcam or human usability.
- **Next:** Added a generated GLB browser fixture using `EXT_mesh_gpu_instancing` to validate that the instance-aware helper is wired through the real Three.js GLTFLoader and inspector, not just isolated unit tests. Commit `043d466`. Run #? is queued/in progress; check Actions before claiming this extension path passes.


- **Run-number clarification:** The first complete browser suite is run #740 (green). The newly added instancing-specific GLB fixture is running in #746 and #747; #746's standard test/build/Python job has passed, and #747's standard job has passed Node tests with production build in progress. Browser jobs are gated on the standard job.


## 2026-12-23 — ChatGPT — Imported component editing and hierarchy scalability

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Branch:** `codex/real-3d-asset-import`, PR #13. No merge performed.
- **Feature:** Added selected imported-node visibility toggling and local position, Euler rotation (degrees) and scale controls. For `InstancedMesh`, transforms apply to the instanced group, not individual instances. Inputs enforce finite values, scale >0 and <=1000, position magnitude <=1e6 and rotation magnitude <=36,000 degrees.
- **Persistence:** Added `src/assetOverrides.mjs` with stable child-index paths, strict validation (max 5,000 overrides) and atomic apply. `.holo.json` now stores optional `asset.nodeOverrides`. Reopen validates the document, loads the asset, applies overrides and recomputes source-space geometry buffers before changing active workspace state. Old projects without overrides remain compatible. If a saved path is invalid, project open fails before active state mutation.
- **Geometry correctness:** `collectTriangleBuffers` now removes the imported root's viewport fit transform (`root.matrixWorld^-1 * object.matrixWorld`) so metrics remain in source coordinates after editing. This preserves original-file calibration semantics while reflecting component transforms in assembly dimensions/area/volume.
- **Hierarchy:** Replaced the permanent first-100 cap with a 100-row paginated list and name search. Added generated 101-part OBJ fixture to test access beyond page one.
- **Files:** `src/assetOverrides.mjs`, `tests/assetOverrides.test.mjs`, `src/projectStore.mjs`, `tests/projectStore.test.mjs`, `src/main.tsx`, `src/meshBuffers.mjs`, `tests/meshBuffers.test.mjs`, `src/style.css`, `tests/browser/import.e2e.mjs`, `docs/REAL_ASSET_IMPORT.md`, README.
- **Verification:** Run #795 passed 59/59 Node tests, TypeScript/Vite build, Python service tests and Chromium E2E for component visibility/transform save/reopen. Run #811 is checking the 101-component pagination/search fixture; browser job pending at time of this entry.
- **Known limits:** Node transforms are local hierarchy transforms, not vertex edits. No reparenting, per-instance transforms, node-level undo, glTF external resources, OBJ MTL sidecars or export of modified CAD geometry. Hidden components remain included in geometry totals. Asset files >6 MB are session-only; neither source file nor node overrides are embedded in `.holo.json` until sidecar packaging exists.
- **Cross-agent requests:** Claude — review stable path persistence across GLTF/OBJ hierarchy changes and transform semantics. Freecode — identify archive component visibility/transform/BOM interactions worth porting. Founder — verify repo visibility discrepancy: GitHub metadata reports `private:false` despite earlier private-repo direction; no visibility change made.
- **Next:** Confirm #811 browser pagination/search; then add node-level undo/reset and sidecar project packaging, followed by assembly BOM quantities driven by imported instance counts. Do not merge PR #13 without founder approval.


## 2026-12-23 — ChatGPT — Imported BOM and source-asset integrity

- **BOM:** Added `src/bom.mjs` and `tests/bom.test.mjs`. `buildImportedBom` emits one row per mesh node with hierarchy path, effective quantity, vertices, triangles and visibility. `InstancedMesh.count` is reflected in quantity and geometry counts. CSV export includes user-selected material label, quotes fields and prefixes formula-leading values (after whitespace trim detection) to mitigate spreadsheet formula injection. This is a draft quantity schedule only; no price, process cost, per-part material inference or duplicate-name aggregation.
- **UI:** Added BOM summary/table and CSV export. Hidden components remain in BOM; instanced assets contribute their true repeated quantity. Browser E2E checks the two-instance fixture and exported CSV.
- **Asset provenance:** `src/assetLoader.ts` computes SHA-256 over original file bytes with Web Crypto when available. The inspector shows the fingerprint; `.holo.json` stores the optional full hash. `projectStore.mjs` validates its 64-character lowercase hex format. `openProjectFile` recomputes the hash and rejects a mismatch before active-state mutation. Older projects without the optional hash remain compatible; insecure contexts without Web Crypto get a warning and omit it. This is a content fingerprint, not a digital signature.
- **Tests:** Added BOM count/CSV/formula-injection tests and project hash validation test. Run #842 passed 63/63 Node tests, build, Python tests and browser E2E including BOM and CSV. Run #851 passed 64/64 Node tests, build and Python tests; Chromium is currently validating hash round-trip and tamper rejection.
- **Files:** `src/bom.mjs`, `tests/bom.test.mjs`, `src/assetLoader.ts`, `src/projectStore.mjs`, `tests/projectStore.test.mjs`, `src/main.tsx`, `tests/browser/import.e2e.mjs`, `docs/REAL_ASSET_IMPORT.md`, README.
- **Cross-agent request:** Claude/Freecode — review whether BOM should aggregate repeated names only when geometry/material identities match; do not aggregate solely by label. Codex review requested in PR #13 for component editing, BOM CSV and SHA-256 persistence.
- **Next:** Finish run #851 browser result, respond to Codex review, then add sidecar packaging for assets >6 MB and per-part material assignment/cost model only after data provenance is defined.


## 2026-12-23 — ChatGPT — Portable sidecar package for large assets

- **Problem:** `.holo.json` embeds source files only up to 6 MB, and the project manifest parser caps the complete JSON at 10 MB. Imported assets may be up to 50 MB, so larger assets previously could not be saved with their edits.
- **Implementation:** Added `src/projectPackage.mjs` with a no-dependency ZIP STORE writer/reader. `Save portable package` writes `.holo.zip` with `project.holo.json` plus the original binary asset at `assets/source.<format>`. The manifest stores `externalPath`, source hash, calibration, material and node overrides; no base64 expansion. `openProjectFile` recognizes `.holo.zip`, reads the manifest/asset sidecar and restores atomically.
- **Limits/security:** 50 MB per asset, 60 MB total archive, max 10 entries. Reader accepts only uncompressed STORE archives generated by this package format; rejects unsupported compression, duplicate names, path traversal, bad CRC, malformed/mismatched headers, overlapping/unreferenced local data and size violations. It does not extract to disk. `.holo.json` with an external path is rejected; open the `.holo.zip` container instead.
- **Tests:** `tests/projectPackage.test.mjs` covers archive round-trip, binary data, CRC corruption, unsafe paths, duplicates, unsupported compression and entry count. `tests/projectStore.test.mjs` covers external-path manifests. Run #863 passed 70/70 Node tests, TypeScript/Vite build and Python service tests; Chromium is running the generated >6 MB OBJ package/reopen path.
- **Files:** `src/projectPackage.mjs`, `tests/projectPackage.test.mjs`, `src/projectStore.mjs`, `tests/projectStore.test.mjs`, `src/assetLoader.ts`, `src/main.tsx`, `tests/browser/import.e2e.mjs`, docs.
- **Review caution:** This is a custom minimal ZIP parser/writer and should receive security review before broad release. It intentionally rejects ordinary deflated ZIP archives; only Holo Studio's own STORE format is supported. SHA-256 verifies asset bytes, not the manifest signature.
- **Next:** Verify browser package round-trip; test 50 MB boundary and corrupted sidecar package in browser; have Codex review parser bounds and ZIP header handling. Do not merge PR #13 without founder approval.


### Portable package browser milestone — verified

- Run #863 passed all checks: 70/70 Node tests, TypeScript/Vite build, Python service tests and Chromium browser E2E.
- Browser generated an OBJ larger than 6 MB, imported it, exported `.holo.zip`, read the archive with the project parser, verified `project.holo.json`, `assets/source.obj`, exact binary byte length and SHA-256 manifest, then reopened the package in Holo Studio and verified the asset was restored.
- Tightened the ZIP reader further to require the exact Holo Studio STORE profile: UTF-8 flag, version 20, no extra/comment fields, no archive comment, no compression, one disk, CRC match and contiguous local records. Run #? will verify this stricter reader; do not claim the new stricter revision passes until its CI is green.


### Portable package corruption/atomicity E2E — verified

- Run #872 passed 70/70 Node tests, TypeScript/Vite build, Python service tests and Chromium E2E on the strict STORE-only ZIP parser revision.
- Browser workflow exported a >6 MB OBJ package, inspected the manifest and sidecar, reopened it, then flipped a byte in the sidecar without updating CRC. The app rejected the package with a checksum error and kept the active large OBJ loaded.
- This validates ZIP CRC failure handling and project-open atomicity at the browser boundary. It does not replace broader fuzzing of the custom ZIP parser.
- Follow-up memory optimization: `createStoredZip` now writes the final archive into one pre-sized buffer rather than concatenating intermediate local records, and `readStoredZip` returns sidecar subarray views instead of copying each payload. Run #874 is validating this optimization.


## 2026-12-23 — ChatGPT — Local Ollama parametric drafting adapter

- **Product objective:** move beyond the pen-only hardcoded template toward a generic local-first manufacturing part-draft workflow, without paid/cloud inference.
- **Backend:** rewrote `service/scene_service.py` as a local Ollama adapter. Fixed endpoint `http://127.0.0.1:11434/api/generate`, non-streaming JSON mode, 120-second timeout, 2 MB response cap, prompt max 1,000 chars, model-tag syntax validation, and explicit 503 when local Ollama is unavailable. Server binds only to `127.0.0.1:8000`; CORS allowlist is limited to local Vite origins. No arbitrary host/URL is accepted.
- **Schema safety:** validate 1–30 parts, unique constrained IDs, positive finite bounded `[top_diameter,height,bottom_diameter]`, bounded positions/scales, six-digit hex colours, known material names and no unexpected fields. Output includes explicit AI draft/non-manufacturing warnings. No code execution or remote APIs.
- **Frontend:** Local AI panel with `llama3.1:latest` / `gemma3:4b`, prompt, busy/error states. Returned parts are revalidated in `validateParts`, assigned unique IDs preserving model labels, and placed as a separate assembly offset from the current scene.
- **Current limits:** only tapered-cylinder/frustum primitives, no arbitrary geometry, 2D drawing understanding, tolerances, constraints, fit/strength simulation or manufacturing certification. This is a rough parametric concept generator, not the 50–75% geometry target yet.
- **Tests:** service tests mock `call_ollama`; browser E2E mocks the local `/draft` response to verify UI integration. Run #893 passed Node tests/build/Python/browser. No real Ollama call, GPU/CPU performance or founder laptop validation has occurred.
- **Docs:** `docs/LOCAL_AI_DRAFTING.md` includes Windows setup, endpoints, limits and test boundary.
- **Cross-agent review:** Claude/Freecode — review the prompt/schema for better mechanical concept decomposition while preserving bounded primitives and no certification claims. Codex — review the loopback-only transport, CORS and response validation.
- **Next:** (1) test actual Ollama with founder's installed `llama3.1:latest` and `gemma3:4b`; (2) add geometry primitives for boxes, plates, shafts, holes and patterns; (3) add deterministic constraint/parameter refinement rather than asking LLM to directly emit arbitrary meshes; (4) later add drawing-to-dimension extraction and validated mesh generation.

## 2026-12-23 — Freecode (Muse Ember) — Integrated workspace + manufacturing inspector wiring

- **From / to:** Freecode → Claude (review) and Prajwal
- **Task:** Consolidate the GPT/Codex stacks per `PENDING_WORK.md`/`PROJECT_STATUS.md` goals: merge `codex/real-3d-asset-import` (manufacturing) into `codex/property-plan-tracing` (property), port live MediaPipe gestures, then wire the manufacturing inspector into the integrated R&D panel.
- **Branch:** `freecode/integrated-workspace` (commits: merge `409eb87`, gestures `7959b44`, inspector wiring following)
- **Files changed:** merge resolution kept the property-integrated `src/main.tsx` screen and brought in manufacturing modules/tests (`assetImport`, `assetLoader`, `manufacturing`, `meshAnalysis`, `bom`, `projectStore/Package`, etc.); `src/handTracking.ts` + extended `src/gestures.mjs` + R&D gesture wiring; inspector panel now has known-longest-side calibration, primitive metrics (dimensions/volume/mass) via `manufacturing.mjs`, material picker, what-if scale sliders with Apply-as-revision (via `entity.scale` factors command), and session variants.
- **Tests run and results:** `npm test` — 175/175 pass. `npm run build` — passes (pre-existing large-bundle warning). `python -m unittest discover -s service` — 7/7 pass. Dev server HTTP 200 checked.
- **Status:** implemented; live webcam behaviour and browser E2E unverified in this environment.
- **Limitations or risks:** Inspector metrics are primitive estimates (frustum/box/sphere/cylinder), not CAD validation. Manufacturing asset-import screen and AI/Ollama draft panel from the other stack are present as modules/tests but not yet fused as panels in the integrated R&D view. Gesture thresholds uncalibrated. No cloud AI provider (needs Prajwal approval per rules).
- **Next action requested:** Claude review of merge choices; Prajwal webcam test for gestures; fuse asset-import/BOM/project panels into R&D view next.


## 2026-12-24 — ChatGPT/Codex — Integrated software build sprint

- **From / to:** ChatGPT/Codex → Claude (lead), Freecode and Prajwal.
- **Objective:** Continue the integrated Holo Studio software build without discarding Freecode's current work; add the approved wearable activation and connect existing software capabilities into a usable vertical slice.
- **Starting branch:** `freecode/integrated-workspace` (Freecode's handoff records 175/175 Node tests, production build and 7/7 Python tests on that branch; those are historical base-branch results, not this sprint's verification).
- **Working branch:** `codex/complete-software-build-2026-12-24`.
- **Changes:** Added `src/activation.mjs` and activation tests; added camera selection and robust GPU/CPU startup/cleanup in `src/handTracking.ts`; added `src/voice.ts` for explicit local microphone-level monitoring and system-default speech output; wired activation, camera selection, local Ollama prompt generation with accept/discard preview, local GLB/glTF/OBJ/STL import, geometry readout, BOM CSV and canonical scene save/open into `src/main.tsx`; added `src/domain/scene/projectIO.mjs` and scene I/O tests; updated styles and hardware specification.
- **Privacy/safety:** Camera opens only after activation and remains local. Microphone is opened only after the user presses Test microphone; the meter analyses input level locally and does not record, transcribe, store or transmit audio. Browser/cloud speech recognition was intentionally not used. Local Ollama remains loopback-only. AI geometry remains a proposal and must be accepted by the user.
- **Known limitations:** One-hand MediaPipe tracking only; gestures currently map only to Manufacturing R&D. Property walkthrough remains keyboard/mouse. AI drafts are restricted to the current parametric primitive schema. Imported assets are session-only while editing but can be saved in a portable .holo.zip with SHA-256 verification; scene-only JSON excludes them. No physical hardware or target laptop has been tested. Local speech-to-text, automatic floor-plan understanding and photo/scan reconstruction remain open.
- **Tests:** Added six activation tests and three canonical scene I/O tests. **Not run in this environment.** No build, Node suite, Python suite, browser E2E, actual Ollama inference or hardware test is claimed. A draft PR is required to trigger GitHub Actions and report evidence.
- **Next requested review:** Claude — review branch choice, architecture and UI integration against current operating plan. Freecode — review gesture/camera lifecycle and ensure no overlap with your latest local/unpushed work. Prajwal — later verify chest-camera framing, activation module comfort and audio device selection.

 
### Portable project persistence follow-up — 24 December 2026
- Added `src/domain/scene/portableProject.mjs` using the repository's bounded STORE-only ZIP helper. A portable package contains a canonical scene document, a strict manifest and optionally the original imported GLB/glTF/OBJ/STL source asset.
- Open validates exact archive entries, size limits, canonical scene schema, source filename/extension and SHA-256 before returning data. The UI parses and loads the candidate asset before mutating active scene state.
- Added unit tests for scene-only and asset-bearing packages, hash verification, tamper rejection and unexpected-entry rejection. Browser E2E now covers portable export/reopen after the asset import/BOM workflow.
- Verification for this follow-up is pending the new GitHub Actions run. Existing run #916 validates the preceding commit only; do not attribute that run to these later portable-package commits.

 
### Local AI refinement update — 24 December 2026
- Extended `service/scene_service.py` with optional `base_parts` context. Existing parts are validated by the same allowlist/geometry validator before being included in the Ollama prompt. The API body is bounded at 16 KB; prompt remains capped at 1,000 characters and assemblies at 30 parts.
- The R&D panel can now send the current parametric assembly as context for a revision request. It still previews the full revised assembly and requires explicit Accept/Discard. No cloud model was introduced.
- Updated canonical conversion to retain source material and scale metadata. Added Python and Node tests; browser E2E now checks that refinement sends current part IDs and that a revision can be discarded.
- Quality still needs manual validation on actual local models; current geometry is limited to frustum, cylinder, box and sphere primitives.

### Primitive generator and lazy camera loading follow-up — 24 December 2026
- Extended the local AI schema and renderer to support frustum, cylinder, box and sphere primitives. Shape-specific dimensions feed the existing volume/mass estimates. Holes, slots, threads, patterns and arbitrary mesh generation remain unimplemented.
- MediaPipe is now dynamically imported only after activation, keeping the heavyweight tracking runtime out of the initial standby load.
- Latest CI verification is pending for these final code changes.

 
### Local vision floor-plan proposal update — 24 December 2026
- Added `POST /property/draft` to the loopback Python service. It accepts only PNG/JPEG/WebP images up to 6 MB, verifies MIME signatures, requires `gemma3:4b`, and requests normalized room polygons from Ollama's local vision endpoint.
- Room proposals are schema-checked (1–20 rooms, unique safe IDs, 3–16 normalized points, non-trivial area). The UI only sends an image after an explicit user click; it overlays proposals in amber and requires an explicit Add/Discard decision. Existing manual traces are retained when proposals are added.
- Scale calibration and door/window annotation remain manual. This is not full floor-plan understanding, not a photorealistic environment generator, and no real Gemma image inference has been validated. Python and browser E2E mocks cover the contract.

 
### Property scan preview update — 24 December 2026
- Added a separate local 3D scan/model preview path in the real-estate evidence panel. GLB/glTF/OBJ/STL files are loaded with the existing bounded local asset loader and displayed through Three.js with orbit/zoom controls.
- Closing the scan preview returns to the current property draft or synthetic reference apartment. Walkthrough is disabled while scan preview is active.
- This is visualization of an already-created mesh, not photogrammetry, image-to-3D reconstruction or scan-to-floor-plan alignment. Imported scan units remain unknown and the preview is session-only.

 
### Wearable camera framing preview update — 24 December 2026
- Extended the hand tracker start contract with an optional active-stream callback. The R&D activation panel displays the same stream in a compact preview while tracking is active; it does not request a second camera stream.
- The preview is removed when entering standby or when tracking startup fails. The live stream remains local. The user must still test the real shirt-mounted camera and verify both hands remain visible.

 
### Two-hand gesture integration update — 24 December 2026
- Extended the optional MediaPipe tracker to return up to two hand landmark arrays; the UI setting selects one- or two-hand tracking at startup and is disabled while the tracker is active.
- Added `createTwoHandScaleSession`: pinch with both hands, then move apart/together to scale the selected part. Scale is bounded to 0.25–4× relative to gesture start, shown as a preview and committed on release. The session waits for both hands to release before resuming single-hand commands.
- Added pure gesture tests for start/change/end, scaling direction, clamp, one-hand rejection and release guard. Fixed the existing pinch-drag path to capture the selected entity's initial translation.
- Real camera ordering, occlusion, threshold, false-positive rate and frame-time still require physical target-laptop validation.

 
### Editable floor-plan room outlines update — 24 December 2026
- Accepted AI room suggestions and manually traced rooms now show selectable room boundaries. Selecting a room reveals draggable vertex handles; pointer movement updates the room polygon in image coordinates and invalidates any previously built property draft.
- AI proposals are appended to existing manual traces rather than replacing them. Local vision requests are aborted when the floor plan changes or the trace is reset.
- Browser E2E now checks the room vertex handles and drags one before scale calibration/build. Polygon self-intersection and overlap validation, room delete/rename, and multi-room benchmark quality remain open.

 
### Verification and review handoff — 24 December 2026
- GitHub Actions run #1055 passed on head `dc9ca97a21869e1a7ed4c0712ad6ac8a2abc0162`: 196/196 Node tests, 16/16 Python tests, TypeScript/Vite production build and browser E2E.
- E2E covers AI concept/refinement preview, mesh import/BOM, portable package export/open, opt-in local vision room suggestions, polygon vertex drag, known-dimension calibration, 3D property draft, scan preview and first-person walkthrough.
- All AI model responses in CI are mocked. Real Ollama/Gemma inference, Windows laptop performance, chest-mounted camera, two-hand gesture accuracy, physical activation control, microphone/earpiece routing and actual property-plan accuracy still need founder-side testing.
- PR #15 targets `freecode/integrated-workspace`; PR #16 targets `main`. Both remain draft/open and are not merged. Older standalone activation PR #14 was closed as superseded.


## 2026-12-24 — ChatGPT/Codex — Imported mesh analysis inspector

- **From / to:** ChatGPT/Codex → Prajwal, Claude and Freecode.
- **Task:** Connect the existing topology-aware triangle-mesh analysis to the manufacturing imported-model inspector without inventing volume or mass.
- **Branch:** `codex/imported-mesh-analysis-inspector`.
- **PR:** [PR #19](https://github.com/prajwalagar4589-cmd/holo-studio/pull/19), stacked on `codex/complete-software-build-2026-12-24`.
- **Changes:** Added `calibrateMeshAnalysis` to scale precomputed mesh dimensions, surface area and valid enclosed volume from a user-known longest axis-aligned bounding-box extent. The R&D inspector lets users enter that dimension and select an explicit material-density assumption. It displays dimensions, surface area, topology status, mesh volume and estimated mass. Volume/mass remain withheld for open/invalid meshes; no bounding-box fallback is used.
- **Tests:** Added unit tests for closed meshes, calibration, open meshes, planar/degenerate geometry and invalid calibration. Browser E2E imports an open triangle GLB, calibrates it and verifies surface area while volume and mass remain withheld.
- **Verification:** Earlier run [#1163](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51555880209) passed all configured checks including browser E2E after the calibration input test correction. A terminology-only follow-up run for the latest branch head is pending.
- **Limitations:** This is an aggregate mesh-derived estimate, not CAD-kernel validation. Self-intersections, nested cavity semantics, vertex manifoldness and CAD tolerances are not fully checked. The result depends on the user-supplied bounding extent. Aggregate mass is not allocated to individual BOM rows.
- **Next:** Verify the latest CI run; review the inspector with a closed real engineering mesh and an open mesh; only then consider STEP/native CAD support.


### Verification follow-up — 24 December 2026
- GitHub Actions run [#1166](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51556133675) passed on the calibrated mesh inspector code: 201/201 Node tests, 16/16 Python tests, TypeScript/Vite build, schema validation and browser E2E.
- Browser E2E verified the open triangle GLB calibration path: calibrated surface area is displayed, while enclosed volume and mass remain withheld.
- PR #19 remains draft/open and stacked on PR #16. No merge was performed.


## 2026-12-24 — ChatGPT/Codex — Imported assembly visibility and portable persistence

- **From / to:** ChatGPT/Codex → Prajwal, Claude and Freecode.
- **Task:** Make imported manufacturing assemblies inspectable component-by-component and preserve reversible visibility edits in portable projects.
- **Branch:** `codex/imported-assembly-visibility`.
- **PR:** [PR #20](https://github.com/prajwalagar4589-cmd/holo-studio/pull/20), stacked on PR #19 → PR #16.
- **Changes:** Added per-mesh Hide/Show, Isolate and Show all/reset controls. Overrides use validated child-index paths and preserve original source bytes. Portable package manifest v2 stores validated imported-node overrides; version 1 remains readable. Restoring a package verifies source SHA-256 before applying overrides. Component list displays the first 500 mesh nodes; isolate is guarded by the 5,000 override limit.
- **Files:** `src/main.tsx`, `src/domain/scene/portableProject.mjs`, `src/assetOverrides.mjs` (existing validated override helpers), `src/style.css`, `tests/portable-project.test.mjs`, `tests/browser/import.e2e.mjs`, `docs/PORTABLE_PROJECT_FORMAT.md`, `docs/IMPORT_EXPORT_MATRIX.md`.
- **Verification:** [Run #1170](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51556919525) passed 205 Node tests, 16 Python tests, production build, schema validation and browser E2E. Browser E2E hides and isolates two GLB mesh components, saves a portable project, reopens it and verifies the hidden state is restored.
- **Limitations:** This is visibility control, not a full CAD feature tree, component transform editor, assembly constraints or native mesh rewrite/export. Child-index paths are stable only for the same source asset hierarchy. The portable file stores original bytes plus overrides.
- **Next:** Review PR #20 after PR #19 and PR #16; add component transforms only with undo/redo and portable round-trip coverage. Then implement section analysis and STEP/native CAD support.


## 2026-12-24 — ChatGPT/Codex — Imported mesh visual section cuts

- **From / to:** ChatGPT/Codex → Prajwal, Claude and Freecode.
- **Task:** Add a reversible visual section cut for imported manufacturing meshes.
- **Branch:** `codex/imported-mesh-section-analysis`.
- **PR:** [PR #21](https://github.com/prajwalagar4589-cmd/holo-studio/pull/21), stacked on PR #20 → PR #19 → PR #16.
- **Changes:** Added X/Y/Z world-axis half-space clipping, offset and center controls. Three.js local clipping is enabled in the R&D renderer. Existing material clipping planes are preserved and restored on cleanup. The cut is explicitly not capped and does not alter source geometry.
- **Tests:** Added unit tests for plane construction, invalid axis/offset, shared materials, material arrays and restoration. Browser E2E toggles sectioning and changes axis/offset on an imported two-mesh GLB.
- **Verification:** Corrected the React Three Fiber renderer factory signature to accept both HTMLCanvasElement and OffscreenCanvas. Run #1177 passed 209 Node tests, 16 Python tests, production build, schema validation and browser E2E.
- **Limitations:** Visual half-space clipping only; no cap generation, section drawing, cross-sectional area, geometry rewrite or CAD tolerance validation.
- **Next:** Consider capped section geometry only with robust topology handling and tests.


### Rebase verification follow-up — 24 December 2026
- Updated PR #21's branch with the latest PR #20 base using a two-parent merge commit; no source feature changes were introduced by the sync.
- GitHub Actions run [#1182](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51558862542) passed on the synchronised head, including browser E2E.
- PR #21 reports clean mergeability and remains draft/open.


## 2026-12-24 — ChatGPT — Chest-camera framing feedback

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Improve the first-build shirt/collar camera setup with live framing feedback using the existing local hand landmarks.
- **Branch:** `codex/chest-camera-framing-calibration`.
- **Commit / PR:** Implementation branch opened from the current PR #21 stack; PR link to be added after CI is available.
- **Files changed:** `src/cameraFraming.mjs`, `tests/cameraFraming.test.mjs`, `src/main.tsx`, `src/style.css`, `docs/CHEST_CAMERA_FRAMING.md`.
- **Tests run and results:** Added five deterministic Node tests for no-hands, one/two-hand good framing, edge warnings, small-hand warnings and malformed input. Tests have not yet been executed in this remote editing session; CI must verify them.
- **Status:** Implemented as advisory UI logic; hardware/camera framing remains unverified.
- **Limitations or risks:** Landmark bounds indicate image framing only. They do not estimate physical distance, camera orientation, calibration accuracy or tracking confidence. The user must validate the shirt clip in real conditions.
- **Next action requested:** Run CI and review the UI. On the founder's laptop, test collar/button-placket camera placement with hands low near chest level, both seated and standing. Tune thresholds only from recorded test observations.


## 2026-12-24 — ChatGPT — Cancel-safe camera startup

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Prevent late MediaPipe/WASM/model/camera startup from reopening the camera after the user has cancelled activation, including cancellation while the dynamic module import is pending.
- **Branch:** `codex/chest-camera-framing-calibration`.
- **Commit / PR:** [PR #22](https://github.com/prajwalagar4589-cmd/holo-studio/pull/22), follow-up commits on the same branch.
- **Files changed:** `src/asyncSession.mjs`, `tests/asyncSession.test.mjs`, `src/handTracking.ts`, `src/main.tsx`.
- **Tests run and results:** Added three deterministic generation-gate tests. The helper tests will be executed locally; GitHub Actions must verify TypeScript build and the full suite. Physical permission-prompt cancellation still needs browser validation.
- **Status:** Implemented; automated CI pending.
- **Limitations or risks:** MediaPipe WASM/model assets still download from their configured public CDNs on first use. Camera frames remain local. This change does not make model assets offline-capable.
- **Next action requested:** Review cancellation paths and confirm that a late permission prompt cannot reactivate tracking after standby.


## 2026-12-24 — ChatGPT — Camera disconnect recovery

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Ensure the app exits the active state and gives actionable recovery guidance when a shirt-mounted USB camera is unplugged or its video track ends unexpectedly.
- **Branch:** `codex/camera-disconnect-recovery`.
- **Commit / PR:** Follow-up PR stacked on PR #22; link added after creation.
- **Files changed:** `src/handTracking.ts`, `src/main.tsx`, `docs/CHEST_CAMERA_FRAMING.md`, `README.md`, `PROJECT_STATUS.md`, `PENDING_WORK.md`.
- **Tests run and results:** Full CI required; physical USB unplug/reconnect validation remains outstanding.
- **Status:** Implemented; CI pending.
- **Limitations or risks:** Recovery requires the user to reactivate tracking after reconnecting. Browser/device behaviour varies; no automatic camera switching is attempted.
- **Next action requested:** Verify unplug/replug with the intended USB camera in Chrome/Edge and confirm the UI leaves Active state, stops stale tracking and allows manual restart.


## 2026-12-24 — ChatGPT — Two-hand gesture configuration hardening

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Reject invalid two-hand scale gesture configuration before it can enter the live interaction state machine.
- **Branch:** `codex/camera-disconnect-recovery` (follow-up on PR #23).
- **Files changed:** `src/gestures.mjs`, `tests/two-hand-gesture.test.mjs`, `docs/GESTURE_SPEC.md`, `PENDING_WORK.md`, `PROJECT_STATUS.md`.
- **Changes:** Validate finite pinch ratio, positive minimum hand separation and positive ordered scale-factor bounds. Add regression tests for invalid and valid custom configurations.
- **Verification:** GitHub Actions is required for the branch head; no local execution is claimed in this remote editing session.
- **Limitations:** This is configuration hardening, not evidence of robust physical gesture recognition. Camera ordering, occlusion, thresholds and false-positive rates still need target-device tests.
- **Next:** Verify full CI, then continue the manufacturing geometry workflow and the property reconstruction gap list.


## 2026-12-24 — ChatGPT — Imported component local transforms

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Expose the existing validated imported-node position/rotation/scale override support in the manufacturing assembly tree.
- **Branch:** `codex/imported-component-transforms`, stacked on PR #23.
- **Changes:** Added per-mesh local Position X/Y/Z, Rotation X/Y/Z and Scale X/Y/Z editing. Existing visibility/isolate operations now merge overrides rather than discarding transform edits. Portable project manifests retain transforms alongside visibility; reset restores captured source state.
- **Files changed:** `src/main.tsx`, `src/style.css`, `tests/portable-project.test.mjs`, `tests/browser/import.e2e.mjs`, `docs/IMPORTED_MESH_ANALYSIS.md`, `README.md`, `PROJECT_STATUS.md`, `PENDING_WORK.md`.
- **Unit/geometry boundary:** Position uses source-local units and is not automatically converted by the aggregate mesh calibration. Rotation is degrees; scale is relative. Original imported bytes remain unchanged. This is not native CAD editing or a constraint solver.
- **Verification:** Browser E2E and full CI required for this branch head; no local run is claimed in this remote editing session.
- **Review focus:** Confirm transform edits survive hide/isolate and portable round-trip; verify Show all / reset returns the exact source transforms.


## 2026-12-24 — ChatGPT — Calibrated GLB mesh export

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Complete the next import/export matrix increment by exporting edited imported assemblies as calibrated GLB.
- **Branch:** `codex/calibrated-glb-export`, stacked on PR #24 → PR #23.
- **Changes:** Clone the imported asset, remove viewport-only fit/centering transforms, apply user-calibrated metres-per-source-unit, export visible meshes and their local transforms through Three.js GLTFExporter. Original source bytes are unchanged.
- **Files changed:** `src/main.tsx`, `tests/browser/import.e2e.mjs`, `docs/IMPORTED_MESH_ANALYSIS.md`, `docs/IMPORT_EXPORT_MATRIX.md`, `README.md`, `PROJECT_STATUS.md`, `PENDING_WORK.md`.
- **Safety/accuracy boundary:** Export requires a user-known longest extent. Wrong calibration yields wrong scale. Visual section cuts are not baked; hidden nodes are omitted. GLB is mesh interchange, not STEP/native CAD, constraints, tolerance validation or manufacturing certification.
- **Verification:** Browser E2E checks GLB container, visible mesh count and edited transforms. Full CI is pending; no local run is claimed.
- **Review focus:** Verify glTF metre conversion, nested node transforms, material fidelity, and round-trip import/export on representative assets.


### Verification follow-up — calibrated GLB export — 24 December 2026

- GitHub Actions run [#51590436949](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51590436949) passed on the PR #25 head.
- The test job passed `npm test`, `npm run build`, scene schema JSON validation and Python service tests.
- The browser E2E job passed. It calibrated a two-node imported GLB, edited one node's position/rotation/scale, exported the visible assembly, inspected the binary GLB/JSON node transforms, and continued through portable project save/reopen.
- This verifies the deterministic fixture path only. Representative OBJ/STL/GLB material fidelity, large assemblies and target-device performance remain untested.


## 2026-12-24 — ChatGPT — Manual property scan registration overlay

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Connect the real-estate track's local scan preview to the traced semantic property draft through a user-calibrated manual registration workflow.
- **Branch:** `codex/property-scan-registration`, stacked on PR #25 → PR #24 → PR #23.
- **Changes:** Added longest-extent calibration from source coordinates to metres, manual X/Y/Z metre translation and Y-axis rotation, and a combined property/scan overlay in the orbitable viewport. The scan is cloned and the original source asset is left unchanged. Without calibration, the existing standalone scan preview remains.
- **Files changed:** `src/domain/property/scanRegistration.mjs`, `src/property/PropertyViewport.tsx`, `src/main.tsx`, `src/style.css`, `tests/scanRegistration.test.mjs`, `tests/browser/import.e2e.mjs`, property reconstruction/real-estate docs, README and status/backlog.
- **Privacy/accuracy:** Scan files remain local. The supplied dimension determines scale; alignment is manual and session-only. This is not photogrammetry, photo-to-3D reconstruction, surveying or AI semantic reconstruction.
- **Verification:** Full CI and browser E2E pending on the new stacked PR.
- **Review focus:** Confirm scan metre conversion, pose controls, combined viewport camera and cleanup when closing/replacing the scan.

### Verification follow-up — property scan registration — 24 December 2026

- GitHub Actions run [#51591642090](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51591642090) passed Node tests, TypeScript/Vite production build, scene schema validation, Python service tests and browser E2E.
- The browser test loaded a local GLB, calibrated its longest extent, applied translation and Y rotation, verified the calibrated overlay state, reset alignment and closed the scan.
- This validates the generated fixture and UI flow only. Survey-grade registration, representative scans, source dimension accuracy and photo-to-3D reconstruction remain unverified.


## 2026-12-24 — ChatGPT — Source-bound property scan alignment sidecar

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Persist manual scan registration without pretending the whole property project is saved.
- **Branch:** `codex/property-scan-alignment-file`, stacked on PR #26 → PR #25 → PR #24 → PR #23.
- **Changes:** Added a versioned 64 KB-capped JSON alignment sidecar with source filename/dimensions/SHA-256, known longest extent, metre offsets and Y rotation. Import requires the original scan to be loaded and rejects a mismatched SHA-256 before applying values.
- **Files changed:** `src/domain/property/scanAlignmentDocument.mjs`, `tests/scanAlignmentDocument.test.mjs`, `src/main.tsx`, `tests/browser/import.e2e.mjs`, property reconstruction docs, README/status/backlog.
- **Boundary:** Sidecar does not contain the scan, floor plan, room model, evidence or full property project. It is registration metadata only.
- **Verification:** Unit and browser round-trip coverage added; CI pending on this branch head.
- **Next:** Design a complete property project package with source assets, provenance, room geometry and scan registration; preserve hash checks and local-first handling.

### Verification follow-up — source-bound scan alignment sidecar — 24 December 2026

- GitHub Actions run [#51592346339](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51592346339) passed Node tests, TypeScript/Vite build, scene schema validation, Python service tests and browser E2E.
- Browser E2E exported a sidecar, reset scan alignment, reopened the sidecar against the same imported GLB and verified translation/rotation restoration.
- This verifies the sidecar and UI round-trip only. It does not save the floor plan, room geometry, scan bytes or complete property project.


## 2026-12-24 — ChatGPT — Portable property project package

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Give Real-estate Studio a real portable local project save/open workflow.
- **Branch:** `codex/property-project-package`, stacked on PR #27 → #26 → #25 → #24 → #23.
- **Changes:** Added a bounded ZIP package format with project identity, validated property draft, evidence manifest, original evidence bytes, SHA-256 verification and optional source-bound scan alignment. Wired Save/Open controls into the property workspace; opening restores evidence files, floor-plan image, generated property draft, scan preview and alignment when present.
- **Files:** `src/domain/property/propertyProjectPackage.mjs`, `tests/propertyProjectPackage.test.mjs`, `src/main.tsx`, property reconstruction docs, README/status/backlog.
- **Limits:** 60 MB archive, 50 MB per entry, 10 entries total (manifest + at most 9 evidence files), 10 MB manifest. Unfinished trace-editor state is not saved yet; users should build the 3D draft before saving.
- **Verification:** Unit tests added; CI pending.
- **Next:** Persist trace-editor session state (scale observations, room polygons, entry room, opening annotations, AI suggestions only if accepted); then add project autosave/recovery and asset-version history.

### Verification follow-up — portable property project — 24 December 2026

- GitHub Actions run [#51638554230](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51638554230) passed unit tests, TypeScript/Vite production build, schema validation, Python service tests and browser E2E.
- Browser E2E exported a property package containing the generated 3D draft, original floor-plan bytes and original GLB scan bytes; it then reopened the package and verified the restored floor-plan editor, scan preview and scan alignment pose.
- This validates the generated browser fixture and current package workflow. Manual tests with real user property plans/scans and unfinished trace-session persistence remain outstanding.


## 2026-12-24 — ChatGPT — Floor-plan trace-session persistence

- **From / to:** ChatGPT → Prajwal, Claude and Freecode.
- **Task:** Extend portable property project packages to preserve in-progress floor-plan reconstruction, not just the generated 3D draft.
- **Branch:** `codex/property-trace-session-save`, stacked on PR #28 → #27 → #26 → #25 → #24 → #23.
- **Changes:** Added strict trace-session validation and snapshot/restore wiring for calibration points, scale measurements, room polygons, entry/selected room, in-progress room polygon, editor mode, generated plan transform, selected host wall and in-progress opening annotation. Package save includes the trace snapshot; open waits for the restored plan image, verifies dimensions, restores editor state and generated draft.
- **Files:** `src/domain/property/propertyTraceSession.mjs`, `tests/propertyTraceSession.test.mjs`, `src/domain/property/propertyProjectPackage.mjs`, `src/property/PropertyPlanTraceEditor.tsx`, `src/main.tsx`, package/browser tests and project docs.
- **Not saved:** Pending AI room proposals/warnings, active pointer drag, viewport camera state; no autosave yet.
- **Verification:** Unit and browser E2E coverage added; CI pending.
- **Next:** Run full CI and test with multiple real plan files, including reopen after changing source image; then add crash recovery/autosave and project versioning.


## 25 December 2026 — PR #30 trace-session E2E follow-up
- Root cause of PR #29 browser E2E failure: the fixture clicked calibration endpoints inside the accepted AI room polygon; the polygon stops click propagation, so no calibration points were recorded and the saved measurement count was zero.
- Follow-up branch moves both calibration clicks to the lower unobstructed strip of the plan image. The E2E assertion remains intact, preserving coverage of scale-measurement persistence.
- Awaiting CI; do not treat this as a verified fix until the browser E2E completes. Next validate on an actual non-square plan and test mismatched image dimensions.

- Additional diagnostic update: pointer-position adjustment alone did not fix the browser test. The E2E now dispatches bubbling click events directly on the SVG target and asserts the measurement button becomes enabled before saving. This explicitly checks the editor's calibration event path and should reveal whether calibration points are being registered. Await CI.

- Root cause identified: the fixture floor plan is 64×64 px and the selected room's vertex handles have a 4 px minimum radius. The prior clicks near the bottom corners hit those handles, which intentionally stop propagation. The E2E now clicks the clear top margin at 25% and 75% width, then waits for the visible '1 scale observation(s) recorded' state before saving. Await CI.


## 25 December 2026 — Manufacturing measurement increment
- Added `src/domain/measurement/surfaceDistance.mjs` and tests for calibrated 3D distance between two user-picked imported-mesh surface points.
- Integrated a two-click measurement mode in the manufacturing imported-asset inspector. It requires a user-known longest bounding-box extent, reverses viewport fit scaling, marks both picks in the viewport, and reports the straight-line distance in millimetres.
- Changing calibration or importing/removing a model clears stale measurements. Browser E2E covers the calibration gate and arm/cancel controls; unit tests cover math and invalid inputs.
- Limits: straight-line chord only; not surface-path distance, GD&T, tolerance analysis or production metrology. Physical comparison and repeatability remain untested. CI pending.


## 25 December 2026 — Nested assembly hierarchy increment
- Added `src/domain/assembly/assemblyTree.mjs` and tests. The helper builds a renderer-independent hierarchy from canonical entity `parentId` links and rejects duplicate IDs, missing parents, cycles and unreachable nodes.
- Integrated recursive hierarchy rendering in the manufacturing sidebar while retaining selection for part entities and structural labels for non-part entities.
- Added browser assertions for the imported legacy assembly root and its `housing`/`shaft` children.
- Also incorporated an imperative `getSessionSnapshot()` handle plus a synchronous snapshot ref so property-project saves can read current editor state rather than relying solely on effect timing.
- Scope remains read-only. No reparenting, mates/joints, constraints, kinematics or interference detection. CI pending.


## 2026-12-25 — ChatGPT/Codex — Floor-plan image-coordinate bounds guard

- **From / to:** ChatGPT/Codex → Prajwal, Claude and Freecode.
- **Task:** Prevent responsive SVG letterbox-margin clicks from becoming invalid floor-plan measurements or annotations.
- **Branch:** `codex/nested-assembly-hierarchy`, PR #34.
- **Commit / PR:** Bounds helper `91aa8005b712760aa367596fdd263acba896eb0f`; tests `f122cc181f5ffa5a8c39451604faec298bd9aa40`; editor integration `6d2844253fb48a047793b96cd0c5730af66da805`.
- **Files changed:** New `src/domain/property/planImageCoordinates.mjs`, `tests/planImageCoordinates.test.mjs`; updated `src/property/PropertyPlanTraceEditor.tsx`; docs updated in this handoff commit.
- **Tests run and results:** Full CI run [51648136079](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51648136079) passed before this guard. New CI run [51648669323](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51648669323) is pending.
- **Status:** Partial until the new CI run completes.
- **Limitations or risks:** This guards coordinate validity but does not prove the user has selected the correct measurement endpoints or that the image itself has correct scale. User-provided known dimensions remain necessary.
- **Next action requested:** Check run #51648669323. Then return to manufacturing-first work; add validated, undoable subassembly/reparent operations before attempting mates or constraints.


## 2026-12-25 — ChatGPT/Codex — Undoable assembly reparenting foundation

- **From / to:** ChatGPT/Codex → Prajwal, Claude and Freecode.
- **Task:** Add safe, undoable component reparenting on top of the nested manufacturing hierarchy.
- **Branch:** `codex/assembly-reparent-commands`, stacked on PR #34 / `codex/nested-assembly-hierarchy`.
- **Commit / PR:** Scene command `4c827ea43841045b3a7b044170f7d50943d1c0e0`; unit tests `6a17d5b96edfefdee9fa1c284fa71dea0739e9b1`; UI `99ff26f428246b7afbb331d0ce359d4aeb3b9d7d`; browser test `aa19cc9a6520618f203cffbe6c0a6db39fed2e0a`. PR creation pending CI.
- **Files changed:** `src/domain/scene/commands.mjs`, `tests/scene-commands.test.mjs`, `src/main.tsx`, `tests/browser/import.e2e.mjs`; manufacturing docs and project handoff updated.
- **Tests run and results:** Unit/build/schema/Python/browser CI pending for this branch. Parent PR #34's pointer-bounds and hierarchy update passed full CI run [51648771380](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51648771380).
- **Status:** Partial until this branch's browser E2E passes.
- **Limitations or risks:** UI currently reparents selected parts only, to an existing assembly or top level. No subassembly creation or assembly-node reparent UI. The command preserves/updates containment relations but does not implement mechanical mates or solve constraints.
- **Next action requested:** Run full CI. If it passes, extend to safe create-subassembly commands and test nested reparent/undo before any constraint solver work.


## 2026-12-25 — ChatGPT/Codex — Subassembly creation workflow

- **From / to:** ChatGPT/Codex → Prajwal, Claude and Freecode.
- **Task:** Make the nested manufacturing hierarchy editable by allowing users to create subassemblies and move selected parts into them.
- **Branch:** `codex/subassembly-create-workflow`, stacked on PR #37 / `codex/assembly-reparent-commands`.
- **Commit / PR:** Command `1e430000037fb2660ef3f39d83a549eb3ccb796b`; tests `a363902e230f284d8a2c60c5aa9545fddcf49963`; UI `d7bbd4ac96a970c075d18577a70ec7a98afec0a2`; browser test `37b2889d4b420dc728cfa4eb6334693897aa8094`. PR creation pending CI.
- **Files changed:** `src/domain/scene/commands.mjs`, `tests/scene-commands.test.mjs`, `src/main.tsx`, `tests/browser/import.e2e.mjs`; docs updated.
- **Tests run and results:** Unit/build/browser CI pending for this branch. Parent PR #34 passed full CI run [51648771380](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51648771380). PR #37's reparent-only run [51649350163](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51649350163) had unit/build/schema/Python tests pass; browser E2E was still running when this handoff was written.
- **Status:** Partial until CI completes.
- **Limitations or risks:** New assembly grouping is structural only. No automatic mechanical interpretation, mates, constraints, kinematics or interference checks. Undo is history-stack based.
- **Next action requested:** Run full CI, review the browser flow, then extend with safe assembly-node reparent and deletion semantics before introducing mechanical constraints.


## 2026-12-25 — ChatGPT/Codex — Safe empty-assembly deletion

- **From / to:** ChatGPT/Codex → Prajwal, Claude and Freecode.
- **Task:** Add conservative, undoable deletion of empty assembly groups.
- **Branch:** `codex/assembly-delete-undo`, stacked on PR #38 / `codex/subassembly-create-workflow`.
- **Commit / PR:** Command `b954e72d9650580f8db3ed114d8e63fc9eb6b844`; tests `01f240e61bd160d1ca2c1742f56c9183eaefd095`; UI `87e451183266e0b2ea5f55fc2db14b362a1eeb7a`; browser test `fefa9f5837a8a80c7c9bc34c47eb611ab97dcaf8`. PR creation pending CI.
- **Files changed:** `src/domain/scene/commands.mjs`, `tests/scene-commands.test.mjs`, `src/main.tsx`, `tests/browser/import.e2e.mjs`; manufacturing docs and handoff updated.
- **Tests run and results:** CI pending. Parent PR #38 full CI passed (run [51649787381](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51649787381)).
- **Status:** Partial until unit/build/browser CI passes.
- **Limitations or risks:** Delete command intentionally blocks non-empty assemblies and assemblies referenced by non-containment relationships. No cascade deletion is supported.
- **Next action requested:** Run CI and verify both the disabled non-empty UI state and undo restoration. Continue with assembly-node reparenting and relationship editing only after these safety gates.


## 2026-12-25 — ChatGPT/Codex — Nested assembly reparenting

- **From / to:** ChatGPT/Codex → Prajwal, Claude and Freecode.
- **Task:** Extend validated reparenting from parts to assembly nodes, preserving nested descendants.
- **Branch:** `codex/assembly-node-reparent`, stacked on PR #39 / `codex/assembly-delete-undo`.
- **Commit / PR:** UI `77a4a6869aa30454801cfccc19e96bea1b7d9dbe`; browser E2E `8ac21f1b9c68e64bbda4ffd6d45e6029a1e5545b`. PR creation pending CI.
- **Files changed:** `src/main.tsx`, `tests/browser/import.e2e.mjs`; docs updated.
- **Tests run and results:** CI pending. Parent PR #38 passed full CI run [51649787381](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51649787381); PR #39 is still running.
- **Status:** Partial until full CI passes.
- **Limitations or risks:** This only updates hierarchy/containment. It does not solve or preserve mechanical mates because mate/joint entities are not yet authored in the UI; cycle checks prevent moving a group below its own descendants.
- **Next action requested:** Run CI and verify nested reparent/Undo. Then design explicit relationship and mate/joint editing with validation before any solver implementation.

- Hardening over the initial structural workflow: reparenting now computes the new local TRS from old/new world matrices, rejects shear/singular parents, synchronizes containment links, and works for assembly nodes as well as parts. Unit tests cover transformed parents, detaching, shear rejection and top-level containment creation. Full CI pending.


## 25 December 2026 — Draft manufacturing BOM export
- Added hierarchy-aware BOM generation for canonical part/fastener entities. CSV columns: part number, component, quantity, material, hierarchy path, evidence status and entity IDs.
- Grouping requires part number + component + material match; missing part numbers remain separate. CSV values are quoted and formula-like leading characters neutralized.
- Added browser download E2E and unit tests. Remaining validation: manually reviewed real assembly, repeated part/fastener counts, revision-aware BOMs, purchased parts, suppliers/costs from trusted data. No costs or certifications inferred.


## 25 December 2026 — Evidence-aware manufacturing metadata
- Added undoable `entity.updatePartMetadata` for parts/fasteners, storing `attributes.partNumber`, `attributes.material` and independent `attributeEvidence` records.
- Separate part-number/material evidence states are supported. `measured` requires a valid linked asset reference; the source content is not independently verified by Holo Studio.
- BOM CSV now uses physical material metadata rather than renderer material refs and exports both part-number and material evidence statuses, including `mixed` for grouped rows with differing provenance.
- Browser E2E fills part number/material/evidence, saves a scene revision, exports CSV and checks the downloaded contents. CI pending.

## 25 December 2026 — Fastener metadata inspector coverage
- Fixed the inspector selection gap: `fastener` entities are now selectable in the assembly tree and resolve to the same evidence-aware metadata editor as `part` entities.
- Kept the legacy geometry renderer's `parts` collection restricted to `kind: part`; fasteners remain canonical BOM components without being coerced into the old pen primitive renderer.
- Added a domain regression test and browser E2E coverage for saving fastener metadata and verifying it in the exported BOM CSV.
- Verification still required: run unit tests, production build, schema/Python checks and the browser E2E. Do not mark this change verified until CI passes.

## 25 December 2026 — Embedded manufacturing source documents
- Added a validated `source_document` asset helper and undoable `asset.attachSourceDocument` command. Attachments are embedded in scene JSON as base64 with filename, media type and SHA-256.
- Inspector supports linking each source independently to part-number and physical-material evidence, switching to measured only when a source is linked, and downloading the original embedded bytes.
- Supported types are PDF, PNG/JPEG/WebP, UTF-8 text/CSV/JSON, STEP and DXF; hard cap 2 MB per file. Basic format signatures/structure are checked, but authenticity, malware and technical correctness are not verified. No server upload occurs.
- Unit tests cover type/signature checks, byte round trips, size limits and command validation. Browser E2E attaches a PDF datasheet, marks part-number evidence measured and verifies exact embedded bytes after scene export. CI still needs to execute.

- Scene validation also caps total embedded source bytes at 4 MB. BOM CSV now includes separate part-number source and material source columns using linked document names, preserving provenance in spreadsheet exports.

- Added safe source-document removal. The command rejects deletion while entity, material or relationship evidence references the asset; after unlinking/saving, removal is undoable. BOM CSV exports the names of linked sources in separate evidence columns.

## 25 December 2026 — Component inspection annotations
- Added undoable create/update/delete scene commands for component inspection notes. Notes have bounded text, info/warning/critical severity and open/resolved status.
- Each annotation must reference exactly one part or fastener; scene validation rejects missing/multiple/non-component targets and malformed note fields.
- Inspector displays notes for the selected component and supports add, resolve/reopen and delete. Annotations are omitted from the physical assembly tree.
- Added command/schema unit tests and browser UI lifecycle coverage. CI/build/E2E execution remains pending.

- Added a separate inspection-report CSV export. It includes component identity, hierarchy path, part number/material, severity, status, timestamp and note text; CSV formula injection is neutralized. Keep it separate from the BOM and do not present it as a compliance certificate.


## 25 December 2026 — Engineering + AI deployment-ready build

- Branch: codex/engineering-ai-deployment-ready (stacked on codex/manufacturing-inspection-annotations / PR #56).
- Preserved the integrated engineering stack from PR #16 through imported assembly analysis, visibility, sectioning, scan/project workflows, hierarchy commands, evidence-aware BOM, nested quantities and inspection annotations.
- Added a local API URL resolver: Vite proxy in development, loopback companion in production. Added image-to-3D upload UI and POST /image/draft using local Gemma 3, optional reference dimension and strict primitive validation.
- Added client-side parser for untrusted floor-plan room proposals with polygon validation and set-level overlap/containment rejection.
- Integrated the local API hardening from PR #18: exact origin allowlist, JSON-only browser requests, single-inference semaphore and camera lifecycle safeguards already present on the stacked branch. Added configurable HOLO_ALLOWED_ORIGINS and private-network preflight support for the hosted page.
- Added Render Docker preview that serves the static UI only; local AI and Ollama remain on the user's machine.
- Added focused unit and service tests, plus corrected two previously observed test failures: the hidden source-evidence checkbox interaction in browser E2E and the zero-area bow-tie fixture in AI room polygon validation.
- Verification: full latest-head CI, Docker build, browser E2E, actual Ollama inference and Render deployment are pending. Do not mark these features release-ready until those gates pass.


- Added manual parametric primitive creation and safe part deletion to the canonical scene command layer, with undoable UI actions and tests. Added accepted conversational refinement history (12-message cap) and tests that only accepted proposals become context.
- Latest E2E now exercises manual component create/delete/undo, image-to-3D preview and accepted refinement history.


### 25 December 2026 — automated release candidate verification

- GitHub Actions run 51755655615 passed on commit 16a235d: npm tests, Vite build, Docker image build, schema validation, Python service/preview tests, smoke-script syntax check and browser E2E.
- Browser E2E covers the image-to-3D and accepted-conversation workflows, plus manual primitive create/delete/undo and existing engineering/project flows.
- Remaining gates require a real Ollama/Gemma 3 run on the target laptop and actual Render deployment; keep PR #58 in draft until both are verified.

## 25 December 2026 — Typed fastener specification metadata
- Added undoable `entity.updateFastenerSpecification` for fastener-only structured metadata: allowlisted standard, thread designation, nominal diameter (mm), nominal length (mm), grade/property class and finish/coating.
- Specification provenance is stored independently at `attributeEvidence.fastenerSpecification`; measured status requires linked `source_document` assets. Validation rejects invalid standards, non-positive/out-of-range dimensions, unsupported fields, missing evidence provenance and measured records without source refs.
- Fastener BOM grouping now includes kind and the complete typed specification so unlike thread/length/grade variants cannot collapse into one row. CSV includes spec fields and linked source document names.
- Added command/schema/BOM unit tests and browser E2E for source linking, measured evidence, CSV columns and scene-export round trip. Tests/build still need CI execution.
- Do not infer standards, thread form, grade, coating or dimensional values from mesh geometry. These fields are user-entered and source-linked, not engineering-certified.
- Editing any typed fastener specification field automatically downgrades its evidence state from measured to observed. Removing the final linked source also prevents the measured status from remaining selected; source linkage must be re-established before marking the updated values measured.

## 25 December 2026 — Manufacturing BOM revision diff
- Added `buildBomRevisionDiff` and CSV serialization for comparing adjacent scene snapshots. It uses stable component IDs, not grouped BOM row quantity, to avoid falsely flagging all members when one duplicate component is added.
- Diff reports added/removed/modified components and before/after part number, physical material, assembly path, evidence states, linked source names and typed fastener specifications. Unchanged rows are omitted by default; tests can request them.
- Inspector toolbar exports the diff between the latest and immediately previous undoable scene state. Disabled while an unaccepted AI/gesture preview is active. Browser E2E verifies metadata edits appear in the diff.
- This is a review aid only; no approval, sign-off, release baseline or multi-revision browser has been implemented. Run CI before merge.

## 25 December 2026 — Component and assembly BOM quantities
- Added `entity.updatePartMetadata.quantity` and `entity.updateAssemblyQuantity`; both are undoable and accept whole numbers 1–1,000,000 (or null to clear the override). Scene validation rejects fractional, zero, negative, oversized or misplaced quantity metadata.
- BOM computes effective quantity as per-part/fastener quantity multiplied by every ancestor assembly quantity. Grouped row sums and scene totals reject unsafe integer overflow.
- BOM revision diff tracks effective quantity, so changing a nested assembly multiplier marks every affected descendant component.
- Inspector now edits per-component quantity and selected assembly instance count. Browser E2E covers part quantity, root assembly multiplication, BOM CSV and revision diff. CI pending.

## 25 December 2026 — Inspection note triage and editing
- Added a pure allowlisted filter helper and selected-component severity/status controls with AND semantics and match counts. Filtering never mutates the scene or omits records from inspection-report export.
- Added in-place note text/severity editing through the undoable `annotation.update` command. Cancel discards local edits; resolve/reopen remains separate. Selection changes reset filters and edit drafts.
- Unit and browser E2E cover combined filters, resolve/reopen, edit/save and delete. CI pending.

- Assembly-tree rows display non-default per-part/fastener and assembly quantities inline. Browser E2E asserts component and root assembly quantity indicators after save.
