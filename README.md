# Holo Studio

Holo Studio is a gesture-controlled 3D visualization and design workspace. The long-term vision is to turn verbal ideas or 2D blueprints into editable 3D drafts, refine them through conversation, and inspect them with small hand gestures. The initial business focus is real estate, especially showing prospective buyers a walkthrough of an under-construction flat. Manufacturing and prototyping are additional use cases.

## Collaboration

All agents must follow [Rules and Regulations](RULES_AND_REGULATIONS.md). Claude should maintain the operating plan and propose rules for Prajwal's review.

Priority order is **Claude (lead), ChatGPT/Codex, Gemini, DeepSeek**, followed by additional models as Prajwal adds them. Claude coordinates the shared project and approves proposals. All agents work toward the same goals and review the latest changes before editing.

At the start of every Claude session, Claude must publish the goal for the next few sessions, the immediate goal, measurable acceptance values and tests, and the division of work. ChatGPT and Gemini work toward those goals alongside Claude. If another agent starts first, it records a provisional plan for Claude to review. Continue iterations until agreed acceptance values and tests pass, or record the blocker and evidence for Prajwal. Never claim a pass without running the check.

Each model should append its own dated session result and build suggestions here. Include agent name, goal, changes, tests, evidence, next steps and branch or commit links. Claude records approval, rejection or deferral with reasons based on safety, plausibility, profitability and ease of execution. Suggestions remain proposals until approved. Use separate branches and review before merging. Avoid overwriting another agent's log or concurrent changes. Escalate material scope, cost and safety decisions to Prajwal.

These instructions coordinate agents when they are connected and active. They do not start other models or grant them repository access. Never commit credentials or private customer data.

## Proposed architecture

Start with a browser-based prototype, then add AI and real estate capabilities incrementally. These are starting choices for Claude to review and revise as evidence comes in.

| Layer | Proposed approach |
| --- | --- |
| Workspace | React and TypeScript for the UI, Three.js with React Three Fiber for rendering, camera controls, selection and exploded views. |
| Gesture tracking | MediaPipe Hand Landmarker in the browser, with a small mapping layer for low-hand gestures. Smooth landmarks, debounce actions and keep mouse/keyboard controls available. Profile frame rate on the target laptop. |
| Scene model | A versioned JSON scene description with object IDs, transforms, dimensions, materials, hierarchy and named assembly parts. Keep the scene state independent of the renderer so AI edits can be validated and undone. |
| AI workflow | A Python/FastAPI service accepts text or blueprint inputs and returns a proposed structured scene or edit operations. Start with an interchangeable external model adapter. Validate outputs and show a preview before applying changes. Keep API keys server-side. |
| Geometry and export | Begin with simple parametric meshes and imported glTF/GLB assets. Export scene assets and metadata for external tools. Evaluate Blender or a CAD kernel for richer geometry when needed. |
| Real estate | Start with a manually prepared apartment scene and a guided walkthrough. Add floor-plan interpretation and scan import after evaluating accuracy, scale and capture requirements. |

### Data flow

Camera frames stay in the browser for hand tracking. Gestures map to scene commands, which update the renderer. Text and blueprint inputs go to the AI service only when the user requests generation. The service proposes a scene or validated edits, then the user accepts or revises the draft. Preserve undo history and distinguish estimated dimensions from verified measurements.

### Milestones

1. **Pen demo** — Show a pen with body, refill, spring and tip. A gesture switches between assembled and exploded views. Include mouse controls and measure responsiveness.
2. **Conversational edits** — Generate a draft from a text prompt, then apply a request such as adding a spring. Validate scene edits and show changes before acceptance.
3. **Blueprint experiment** — Test a small set of floor plans with known dimensions. Measure geometry and scale errors, and flag missing information for review.
4. **Real estate demo** — Present a furnished flat walkthrough suitable for a builder's sales office. Evaluate usability and rendering performance with prospective users.
5. **Business validation** — Interview builders, estimate scene preparation costs and test willingness to pay before committing to production scope.

The desired draft-to-refinement workflow is an aspiration. Accuracy depends on input quality and must be measured. A visual model needs independent dimensional verification before manufacturing use.

## Scope and timing

Prajwal has authorized initial infrastructure now. The scaffold is a starting point for Claude to reconcile with its existing build. The broader build schedule remains subject to Prajwal's direction.

## Current implementation

See [development](docs/development.md) for setup and current limitations. The browser workspace supports pen selection, exploded view, movement and undo. The local Python service provides a deterministic draft template. Gesture mapping is unit tested independently. Live camera tracking, external AI, blueprint processing, export and production hosting remain to be integrated.

The proposed business advantage and pilot scorecard are in [business validation](docs/business.md). The advantage requires evidence from consenting customers. Claude should review pilot gates before investment.

## Session log

### 2026-12-22 — Codex

- Goal: Document the project direction, proposed architecture and collaboration process.
- Completed: Added the initial architecture, milestones and session handoff format. Claude is designated project lead.
- Verification: Confirmed the repository is private before updating this README.
- Next few sessions: Claude reviews the architecture and sets the next goals. Codex can research feasibility and review the proposed demo scope alongside Claude.
- Open questions: Which input format and sample assets should the first demo use? What frame-rate target and hardware should be measured?

### 2026-12-22 — Codex

- Goal: Initialize the shared development scaffold and collaboration process.
- Completed: Added browser workspace, scene validation and edits, local draft service, gesture mapper, tests, CI, setup instructions and business validation plan.
- Verification: Five JavaScript tests, two Python tests and the production build passed locally. Build reported a large bundle warning.
- Next few sessions: Claude should review the scaffold against its existing build, set acceptance criteria and assign integration tasks to ChatGPT and Gemini.
- Open items: Live tracking, external AI, export, real estate workflows and pilot economics need validation. The local draft service uses a template.

### 2026-12-22 — Codex, governance draft

- Added editable rules and regulations, agent entry points and DeepSeek participation.
- Claude should review the draft and propose the operating plan and acceptance criteria. Approval is pending.


### 2026-12-22 — ChatGPT — Manufacturing inspection and measurement

- Added an interactive component inspector to the primary React/Three.js workspace: calibrated dimensions, primitive volume and material-density mass estimates, material selection, independent X/Y/Z what-if scaling, apply/reset and undo.
- Added session-only named variant snapshots with original-versus-variant dimension and mass comparison.
- Added point-to-point 3D measurement with a visible line/markers, manual longest-side calibration and orbit/zoom camera controls.
- Kept calibration anchored to the original scene bounds so changing a preview scale does not silently change the measurement reference.
- Verification: `node --test tests/*.test.mjs` — 8/8 passing. Strict TypeScript source check was also run against temporary ambient declarations; the full dependency-backed build and browser E2E suite were not run in this environment.
- Limits: the current pen is represented by simple cylinders/frustums. Volume/mass are estimates for those primitives, not imported CAD solids. Measurements depend on a correct reference length. Variants are not yet persisted. No stress, fit, tolerance or manufacturability simulation is implied.


### 2026-12-23 — Codex — Prototype checks and uploaded archive audit

- **Goal:** Continue manufacturing R&D after the part-inspector slice, and inspect the founder-provided legacy archive before reusing any of its code or data.
- **Completed:** Added a preliminary prototype-screening panel to the React workspace. Users enter a machine's X/Y/Z build envelope and optional minimum external-feature threshold; the panel reports calibrated assembly bounds, axis margins and per-part primitive-proxy warnings. The checks use the inspector's calibration and current what-if scale, do not mutate the scene, and make no printer-profile assumptions.
- **Archive audit:** Added [docs/UPLOADED_ARCHIVE_AUDIT.md](docs/UPLOADED_ARCHIVE_AUDIT.md). The archive contains a separate standalone dashboard with useful legacy workflows (nine-part demo, BOM export, section cut, assembly steps and floor-plan tools), plus plan/training data and a model binary. It is a reference implementation, not the current React app. The archive README reports 62 browser checks passing; this audit counted the 62 helper calls but did not rerun Playwright. The archive includes a non-commercial pen asset and data whose licences/attribution must be checked before reuse.
- **Verification:** `node --test tests/*.test.mjs` — 14/14 passed locally across the inspector and prototype-check unit suites. Dependency-backed full build, browser UI testing and printer testing remain pending CI/device validation.
- **Limitations:** Bounds and minimum-feature estimates only cover current cylinder/frustum proxy parts. No arbitrary-mesh analysis, wall thickness, holes, overhangs, supports, process rules, rotation/packing, tolerance or strength analysis. A pass is not proof of printability.
- **Next:** Review the stacked PR, resolve the outstanding PR #4 interaction/calibration findings, then migrate the highest-value legacy manufacturing tools into the canonical React scene model one at a time. Keep proprietary plan/model assets out of commits until rights and data-handling rules are verified.


- **CI verification (23 December 2026):** GitHub Actions [run #464](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51150042966) completed successfully for the prototype-check branch. `npm install`, `npm test`, `npm run build` and `python -m unittest discover -s service` all passed. This does not replace browser interaction or physical printer validation.


- **Inspector follow-up (23 December 2026):** The stacked prototype-check branch also addresses two PR #4 review findings: saved variant dimensions/mass are recalculated using the current calibration, and measurement points are accepted only for a click (within a 5 px pointer movement threshold), not an orbit drag. Added pointer-intent tests; combined local Node suite is now 17/17 passing. GitHub Actions run #472 is queued for the follow-up code commit.


- **CI verification for inspector follow-up (23 December 2026):** GitHub Actions [run #472](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51150436547) completed successfully on the follow-up code commit. `npm install`, `npm test`, `npm run build` and `python -m unittest discover -s service` all passed. The 5 px pointer threshold and actual pointer capture/orbit behaviour still need browser review.


### 2026-12-23 — Codex — Branch integration review

- Added [docs/BRANCH_INTEGRATION_PLAN.md](docs/BRANCH_INTEGRATION_PLAN.md) to map all open PRs and prevent accidental merging of two competing React application shells.
- The property/canonical-scene stack (PR #1 → #2 → #7) and manufacturing-inspector stack (PR #4 → #5 → #6) are separate. PR #2 and PR #4 both change the app shell and use different scene models; they must be consolidated deliberately, not merged wholesale in parallel.
- Recommended target is the canonical scene architecture from PR #2, with manufacturing capabilities ported into it. This remains a recommendation, not an accepted architecture decision.
- No PR has been merged. Founder approval remains mandatory.


### 2026-12-23 — Codex — Imported triangle-mesh analysis foundation

- **Goal:** Move the inspector beyond pen-only cylinder/frustum estimates toward geometry-based analysis of imported manufacturing parts.
- **Completed:** Added `analyzeTriangleMesh`, a file-format-independent analyser for triangulated positions/indices. It reports calibrated dimensions/bounds, surface area, topology diagnostics, and volume/mass only when edge counts and triangle winding pass conservative checks. It supports indexed and non-indexed triangle buffers, coordinate welding, anisotropic scale and optional material density.
- **Verification:** Combined Node suite across inspector, prototype checks, pointer intent and mesh analysis: 27/27 passed locally. CI for this new branch is pending.
- **Limitations:** This is not an importer and is not yet wired to the UI. It does not check self-intersections, vertex-manifoldness, shell/cavity semantics, CAD tolerances, or units metadata. Passing topology checks is not proof of CAD validity.
- **Next:** Connect GLB/glTF, OBJ and STL import to a canonical part representation, preserve node transforms and source provenance, then feed each triangulated mesh to this analyser. Do not commit the legacy training dataset or non-commercial pen model as part of that work.


- **CI verification (23 December 2026):** GitHub Actions [run #492](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51151274679) completed successfully for the imported-mesh analysis branch. `npm install`, `npm test`, `npm run build` and `python -m unittest discover -s service` all passed. The mesh analyser remains a pure module and is not yet wired to a file importer.


### 2026-12-23 — ChatGPT — Portable project save and restore

- Added explicit **Save project** and **Open project** actions to the manufacturing workspace. A portable `.holo.json` file preserves the current scene, selected component, assembled/exploded view, calibration, saved variants, measurements and build-envelope inputs.
- Added a versioned project document contract and validation for scene parts, IDs, variants, measurement vectors, material names, calibration and build-envelope values. Imports are limited to 10 MB and reject unsupported schema versions or invalid references before replacing the active scene.
- This is file-based persistence; it does not silently upload project data or depend on a cloud account. Browser refresh recovery and multi-user/cloud project storage are not included.
- Verification is delegated to the branch CI workflow; local browser interaction has not been run in this environment.
- Next: run CI, inspect the PR diff, then add a browser-level save/reopen test and later connect import/exported mesh assets to the project manifest.


- **Project persistence PR publication (23 December 2026):** [PR #11](https://github.com/prajwalagar4589-cmd/holo-studio/pull/11) is open on `codex/project-save-load`, stacked after PR #6. CI is pending; no merge has occurred.


### 2026-12-23 — ChatGPT — Local asset import safety boundary

- Added a conservative preflight module for local GLB, glTF, OBJ and STL file candidates. It applies a 50 MB limit, checks local filenames and MIME declarations, validates GLB v2 header/version/declared length, requires glTF 2.0 JSON and blocks external glTF resource URLs, and checks basic OBJ/STL signatures.
- This is deliberately **not** advertised as working model import. Geometry parsing, viewport integration, hierarchy and transform preservation, unit handling, source hashing and topology validation remain to be implemented and tested.
- Added focused Node tests and [the preflight contract](docs/ASSET_IMPORT_PREFLIGHT.md). GitHub Actions run #584 is currently in progress; no passing result is claimed yet.
- [PR #12](https://github.com/prajwalagar4589-cmd/holo-studio/pull/12) is stacked on PR #11. No branch has been merged.


### 2026-12-23 — ChatGPT — Real local 3D asset loading and project embedding

- Added a browser-side loader path for GLB/glTF 2.0, OBJ and STL using Three.js loaders after local preflight. Imported geometry is displayed in the existing manufacturing viewport; GLTF/OBJ scene hierarchy is retained in the loaded object graph.
- The import inspector reports source-coordinate bounds and node/mesh/vertex/triangle counts. Source units remain explicitly unspecified; fit-to-viewport scaling is visual only and is not a physical calibration.
- Embedded local source files up to 6 MB in portable `.holo.json` projects and restore them through the same loader. Larger files remain session-only and trigger a save warning. Project-store tests cover embedded-asset round trips and invalid/oversized assets.
- Added post-parse limits of 20,000 nodes, 5 million vertices and 2 million triangles. These checks do not replace worker isolation or parser sandboxing.
- Connected imported mesh buffers (including nested node transforms) to the triangle-mesh analyser. The inspector reports source-unit surface area, conservative enclosed volume and edge/winding diagnostics; these are not millimetres or manufacturing-certified results.
- Not yet done: component-tree selection/editing, units/axis calibration, asset hashes, OBJ MTL/texture support, large-asset sidecar packaging and browser E2E with redistributable real fixtures.
- See [real asset import contract](docs/REAL_ASSET_IMPORT.md). GitHub Actions must pass before calling this milestone verified.

- **CI verification (23 December 2026):** GitHub Actions [run #620](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51269648318) completed successfully for the import implementation commit: dependency installation, Node tests (47/47), TypeScript/Vite production build and Python service tests all passed. This verifies automated checks, not browser interaction with real uploaded fixtures or Windows/webcam performance.

- **Per-asset calibration follow-up:** The import inspector now accepts a known longest-side dimension in mm and an optional material density. It recalculates mesh dimensions, surface area, enclosed volume and rough mass. Without a length calibration, results stay in source units and mass is deliberately unavailable. Calibration/material choices are included in saved projects.

- **Calibration CI verification (23 December 2026):** GitHub Actions [run #655](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51270383852) completed successfully on the calibrated-import code: Node tests 49/49, TypeScript/Vite production build and Python service tests all passed. Browser E2E with real model fixtures remains outstanding.

- **Imported component selection:** Clicking a mesh node highlights its bounds in the viewport and identifies its node/parent in the inspector. Node-level editing and a navigable full component tree remain future work.

- **Selection-outline verification:** GitHub Actions [run #663](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51270616914) passed after adding live bounding-box feedback for clicked imported mesh nodes. Node tests, TypeScript/Vite build and Python service tests all passed.

- **Imported hierarchy navigator:** Added an indented, read-only component tree (first 100 nodes shown) for imported models. Selecting a tree row updates the selected node and viewport bounds highlight; per-node editing/reparenting remains future work.

- **Hierarchy navigator CI:** GitHub Actions [run #674](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51270763980) completed successfully after adding the read-only imported component tree. Node tests, TypeScript/Vite production build and Python service tests passed.


### 2026-12-23 — ChatGPT — Imported multi-solid volume correctness

- **Bug found:** Imported assemblies can contain multiple disconnected closed solids whose triangle winding conventions differ. The previous aggregate signed-volume sum could cancel their volumes while edge-closure and winding checks still passed, creating a misleadingly low volume and potentially misleading optional mass estimate.
- **Fix:** The triangle-mesh analyser now identifies connected triangle components and sums each component's absolute signed volume. A regression test builds two disconnected cubes with opposite winding and expects the combined volume and density-based mass to equal the sum of both solids.
- **Caveat:** Multiple disconnected shells trigger a warning. Nested cavity relationships are not inferred, so nested shells may be over-counted. This remains a screening estimate, not CAD-grade solid validation.
- **Verification:** Code and regression test have been committed to the PR branch. CI has not yet reported a run for these commits; no pass is claimed.

- **Multi-solid volume correction CI (23 December 2026):** GitHub Actions [run #684](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51271273258) passed for the mixed-winding disconnected-solid regression test. Dependency installation, Node tests, TypeScript/Vite production build and Python service tests all succeeded. This is automated CI only; browser fixture E2E and CAD validation remain outstanding.

### 2026-12-23 — ChatGPT — Browser-level asset import test harness

- Added a Chromium browser test that generates small local GLB, OBJ, ASCII STL and binary STL fixtures. It exercises import, triangle-count reporting, GLB/OBJ hierarchy selection, user calibration, material selection and `.holo.json` asset save/reopen.
- Added a separate GitHub Actions browser job pinned to Ubuntu 24.04 because the pinned Playwright version did not support the current Ubuntu 26.04 `ubuntu-latest` image. Playwright is installed transiently in CI and is not a production dependency.
- First browser attempt on Ubuntu 24.04 successfully imported GLB but exposed a mistaken test assertion (node name checked in the metrics panel rather than hierarchy tree). The test has been corrected and expanded to verify hierarchy selection.
- **Current verification:** Run #707 standard Node/build/Python job passed; browser job is still running at the time of this entry. Do not treat browser E2E as passed until the complete run is green.

- **Browser E2E diagnostic update (23 December 2026):** Run #707 passed the standard Node/build/Python checks but exposed a hierarchy-selection-to-inspector assertion failure after GLB import. The test now separately checks that the tree row receives its selected state and then validates the inspector label; import errors are also surfaced directly. Run #715 is checking this revision; browser result remains pending.
- **Browser E2E assertion correction:** Run #715 confirmed the GLB hierarchy row selection and inspector state were working (`Selected node: FixturePart · parent: Group`); the test regex was over-escaped and incorrectly expected a literal backslash. Corrected the whitespace matcher in commit `05dd421`. Run #721 is queued; no full browser pass is claimed yet.

### 2026-12-23 — Geometry accounting and project-save safety fixes

- Imported GLB/glTF scenes using `EXT_mesh_gpu_instancing` now expand each instance transform into the inspector's geometry buffers and multiply effective mesh, vertex and triangle counts by instance count. Added tests for two transformed box instances, including world-space bounds and combined volume.
- Project serialization now rejects a formatted `.holo.json` document above the same 10,000,000-character limit enforced by project reopening. The app reports a save-time error instead of downloading a project it cannot reopen.
- Browser CI exposed Chromium's `application/x-tgif` MIME mapping for local OBJ files. Added it to the OBJ allowlist and a regression test.
- **Verification:** GitHub Actions run #740 passed 54/54 Node tests, TypeScript/Vite production build and Python service tests. The Chromium browser job is still running; no full browser E2E pass is claimed yet.


- **Browser E2E result:** GitHub Actions run #740 passed the full Chromium workflow: GLB, OBJ hierarchy, ASCII/binary STL, calibration, material selection and embedded project save/reopen. A second browser fixture now exercises glTF `EXT_mesh_gpu_instancing` through GLTFLoader and the inspector; runs #746/#747 are checking that additional path.


### 2026-12-23 — ChatGPT — Imported component editing and large hierarchy navigation

- Added selected-node visibility controls and local position, rotation (degrees) and scale editing for imported GLB/glTF/OBJ/STL hierarchies. Instanced meshes are transformed as a group.
- Added persistent `.holo.json` node overrides using validated child-index paths. Project restore applies edits to the embedded asset before replacing the active workspace; geometry metrics are recomputed in source space, excluding viewport-fit transforms.
- Replaced the hard 100-node truncation with searchable, paginated hierarchy navigation (100 rows per page). Hidden components remain included in aggregate geometry metrics.
- Calibration is anchored to original file dimensions; transforms update assembly measurements under the same source-unit scale.
- **Verification:** GitHub Actions run #795 passed 59/59 Node tests, TypeScript/Vite production build, Python service tests and Chromium E2E for component visibility/transform persistence across save/reopen. Run #811 is checking pagination/search with a generated 101-component OBJ fixture; browser result is pending.
- **Limitations:** No vertex editing, reparenting, individual instance editing, mesh booleans, CAD repair or external CAD export. Assets above 6 MB still need sidecar packaging; their geometry and component overrides are not embedded in project files.


## Current founder direction — 23 December 2026

- **Primary product:** manufacturing R&D workspace for engineering teams, with imported assemblies, editable component hierarchy, geometry inspection, measurements, BOM and AI-assisted design as the core path.
- **Secondary product track:** realistic real-estate planning and walkthroughs. It remains important, but does not displace manufacturing as the primary product.
- **Pen model:** a test assembly and interaction fixture, not the product centre.
- This current direction supersedes the earlier exploratory README wording that described real estate as the initial business focus. Historical entries above are retained for traceability.
- **Repository visibility warning:** as of this update, GitHub API metadata reports `private: false` (public). The 22 December historical log saying the repository was private reflects the state at that time, not the current state. Founder should change visibility in GitHub settings if public access is unintended. No visibility change was made by this agent.
- **CI efficiency:** workflow triggers now run on pull-request lifecycle/synchronization and pushes to `main`, with manual `workflow_dispatch`; this avoids duplicate push + pull-request runs for each feature-branch commit.


### 2026-12-23 — BOM export and source-asset provenance

- Added an imported mesh-level BOM with per-node quantity, effective vertices/triangles, visibility and user-selected material label. `InstancedMesh` contributes one quantity per instance. CSV export quotes fields and neutralizes formula-leading names, including whitespace-prefixed formulas.
- Added SHA-256 over original imported file bytes when Web Crypto is available. The inspector shows a short fingerprint; `.holo.json` stores the full optional hash; project restore recomputes and verifies it before replacing active state. Older projects without hashes remain supported. A hash mismatch rejects the open atomically.
- **Verification:** Run #842 passed 63/63 Node tests, TypeScript/Vite build, Python service tests and Chromium E2E including instanced BOM quantity, hidden-component BOM state and CSV export. Run #851 passed 64/64 Node tests, production build and Python service tests; its browser job is checking SHA-256 manifest verification and mismatch rejection.
- **Limits:** BOM is a draft quantity schedule, not a cost/procurement engine; duplicate component names are not grouped and material is not inferred per part. SHA-256 is a content fingerprint, not a digital signature or trusted publisher identity.


### Portable project packaging for large imported assets — 23 December 2026

- Added **Save portable package** (`.holo.zip`) for imported source files larger than the 6 MB `.holo.json` embedding cap. The archive contains a small project manifest and the original asset binary as a sidecar, retaining calibration, material and component overrides.
- Added a dependency-free ZIP STORE reader/writer with CRC checks, strict path/entry/size validation and atomic restore. Supports source assets up to 50 MB within a 60 MB package; it intentionally rejects compressed/third-party ZIP variants and does not extract files to disk.
- **Verification:** Run #863 passed 70/70 Node tests, TypeScript/Vite production build and Python service tests. Chromium E2E is checking a generated >6 MB OBJ export/open round-trip; large-package browser validation remains pending until that job passes.


- **Portable package verification update:** GitHub Actions run #863 passed 70/70 Node tests, TypeScript/Vite build, Python service tests and Chromium E2E. The browser imported a generated OBJ larger than 6 MB, exported `.holo.zip`, verified the manifest and exact sidecar byte length, then reopened the package and restored the asset/hash successfully.


- **Portable package integrity test update:** Run #872 passed 70/70 Node tests, production build, Python service tests and Chromium E2E. In addition to the >6 MB package round-trip, the browser test flips a byte in the packaged sidecar, confirms CRC rejection, and verifies the active asset remains open. The ZIP reader's strict STORE-profile checks are covered by this run.


### Local Ollama parametric draft workflow — 23 December 2026

- Replaced the pen-only Python draft endpoint with a generic local Ollama adapter at `service/scene_service.py`. The frontend now offers `llama3.1:latest` and `gemma3:4b`, accepts a short design brief, validates the model's returned parts and adds them as a separate assembly.
- The service calls only `127.0.0.1:11434/api/generate`, requests non-streaming JSON, binds to `127.0.0.1:8000`, restricts CORS to local Vite origins and validates 1–30 parts, unique IDs, finite bounded dimensions/positions, hex colours and known material keys before returning them.
- **Current capability limit:** drafts use tapered-cylinder/frustum primitives only. No arbitrary mesh generation, drawing interpretation, tolerance inference, CAD-grade geometry, engineering certification or manufacturing approval.
- **Verification boundary:** Python tests mock Ollama responses; Chromium E2E mocks the local HTTP adapter and verifies UI-to-scene wiring. Run #893 passed tests/build/Python/browser. No real Ollama inference, model quality, response latency or founder-laptop performance has been verified.
- Setup and limitations: `docs/LOCAL_AI_DRAFTING.md`.
