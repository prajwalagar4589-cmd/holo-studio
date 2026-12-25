# Holo Studio

Holo Studio is a unified 3D R&D and visualization workspace with two major product tracks: (1) manufacturing/product R&D—turning verbal ideas, drawings and imported assets into editable assemblies that can be inspected, refined and prepared for specialist engineering tools; and (2) real-estate reconstruction—turning user-provided floor plans, photographs and scans into full-colour, editable 3D properties for realistic continuous first-person walkthroughs. The pen is only a small test assembly used to validate shared platform capabilities; it is not the product roadmap or the measure of project progress.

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


---

## 2026-12-22 — Claude build import and technical review (ChatGPT)

- Confirmed the target repository is `prajwalagar4589-cmd/holo-studio` and GitHub reports its visibility as `private`.
- Created branch `claude-import/initial-codebase`; import work is kept separate from `main` for review.
- Added Claude's supplied dashboard to `claude-build/holo-studio-dashboard.html` and local API server to `claude-build/server.py`.
- Preserved the 58,279-character Claude project README verbatim, with import notes, in `docs/CLAUDE_BUILD_README_ARCHIVE.md`. Do not replace the existing README with this archive; reconcile and append future changes.
- The archive contains 5,557 plan JSON files (~16.0 MB), 62 training-pair files/images (~9.2 MB), a 1.32 MB trained model, screenshots, scripts and a nested `.git` directory. The nested Git metadata is not imported. Dataset bulk is not yet committed; see `docs/IMPORT_MANIFEST.md`.
- Current product priority: manufacturing R&D first; real estate is a side product, per the founder's latest correction preserved in Claude's README.
- Verification performed in this environment: Python compilation passed for `scan_model.py`, `floorplan_pipeline.py`, `server.py`, `train_lora.py`, `run_local.py`, and the two Python test scripts. Browser E2E could not start because Playwright's Chromium executable is not installed. No real webcam, NVIDIA API, GPU fine-tuning or founder-laptop performance test was run.
- Important review finding: the supplied server's `check(plan)` validates basic room fields and positive dimensions, but does not establish non-overlap, adjacency, valid openings, scale correctness or architectural safety. Treat generated plans as unverified drafts until stronger geometry checks and human review are implemented.
- Next work: reconcile the Claude dashboard/server with the existing React/Vite scaffold without deleting either history; add robust geometry validation and tests; package dependencies and setup instructions; verify licensing and provenance before commercial use of any third-party CAD assets or datasets.


---

## 2026-12-22 — Project governance, mission and 14-day work plan (ChatGPT)

- Expanded RULES_AND_REGULATIONS.md into the working project constitution: founder authority, agent workflow, architecture, AI/human approval, engineering integrity, privacy, repository security, camera/gesture ergonomics, testing, licensing, cost control and Git/documentation practices. Claude review is pending; these rules remain subject to Prajwal's approval.
- Created AIM_AND_OBJECTIVES.md. It records manufacturing R&D/product design/prototyping as the primary direction and real estate as a secondary application. It preserves the J.A.R.V.I.S.-inspired interaction ambition while requiring a useful normal-screen-first product.
- Created PENDING_WORK.md with a 14-day plan (22 December 2026–4 January 2027), deliverables and acceptance criteria. It covers repository audit, user workflows, architecture, scene schema, geometry, gestures, performance, AI integration, safe edits, evaluation, interoperability, real-estate data, security and Claude review.
- Created PROJECT_STATUS.md to distinguish verified, partial, blocked and untested work.
- Preserved the earlier README description of real-estate-first as historical context. Correction: the founder's current product priority is manufacturing R&D first; real estate remains a secondary vertical. Do not silently rewrite or erase earlier notes.
- No code release or merge to main was performed. The documents are on the import review branch and await Claude's review and Prajwal's approval.


---

## 2026-12-22 — Real-estate AI walkthrough requirements (ChatGPT)

- Founder clarified the real-estate target: the built-in AI constructs a full-colour 3D property from user-uploaded images and/or scans; the user then explores it in a realistic first-person walkthrough.
- Added [docs/REAL_ESTATE_WALKTHROUGH_SPEC.md](docs/REAL_ESTATE_WALKTHROUGH_SPEC.md). It distinguishes what floor plans, photos, videos, depth scans and photogrammetry can establish; defines an evidence-preserving reconstruction pipeline; specifies materials/lighting, semantic property geometry, first-person movement, collision, privacy and milestone acceptance gates.
- Added six real-estate tasks to PENDING_WORK.md without changing the manufacturing-first overall priority.
- Key design principle: a floor plan alone cannot reveal all appearance or vertical dimensions. The AI may infer or suggest missing details, but must label them and never present them as measured facts. Visual realism and geometric accuracy are evaluated separately.
- No implementation or runtime test was performed in this documentation session. Existing dashboard features such as walk-inside and realistic mode require direct source audit before being treated as verified.
- Working branch: `codex/real-estate-walkthrough-spec`. Claude review is welcome; merge remains subject to review and founder approval.


### 2026-12-22 — Real-estate prototype source audit (ChatGPT)

- Inspected the imported HTML dashboard, Python server and plan validator rather than relying on archived project claims.
- Found a useful starting point: sample 2BHK, text-to-plan, one-image blueprint route, rectangular room meshes, floor finish choices, furnishing action, basic overlap checks and a guided room-view tour.
- Important correction: current “Walk inside” mode changes camera position between room centres; it is not continuous first-person walking and no collision controller was found in the inspected path.
- The hosted blueprint prompt currently assumes an 8–12 metre width when no scale is printed. This must be surfaced as an unverified estimate or replaced with a clarification request.
- Added [docs/REAL_ESTATE_PROTOTYPE_AUDIT.md](docs/REAL_ESTATE_PROTOTYPE_AUDIT.md) with file-based evidence, gaps and a safe implementation order.
- Audit method: static source inspection only; no runtime tests were run.


### 2026-12-22 — Navigation and reconstruction engineering design (ChatGPT)

- Continued source-led preparation while Claude was unavailable; no changes were made to `main` and no merge was attempted.
- Added [docs/FIRST_PERSON_NAVIGATION_SPEC.md](docs/FIRST_PERSON_NAVIGATION_SPEC.md), defining continuous first-person movement, collision, floor support, door traversal, room reachability, comfort controls and automated route tests.
- Added [docs/PROPERTY_RECONSTRUCTION_PIPELINE.md](docs/PROPERTY_RECONSTRUCTION_PIPELINE.md), defining how the built-in AI should combine plans, photos and scans into an evidence-tracked semantic property scene with full-colour materials and a navigable output.
- Reviewed the React/Vite scaffold and imported Claude dashboard. The scaffold currently renders the manufacturing pen scene; the imported dashboard has a guided room-view tour, not continuous first-person movement. The reconstruction server has a single-image blueprint path and rectangular-room plan representation; scan registration and evidence provenance are not implemented in the inspected paths.
- Key architecture decision proposed: build a deterministic, manually authored full-colour reference flat and a real first-person controller before attempting AI reconstruction. This separates navigation defects from model-generation defects.
- Verification: source inspection only. No browser runtime, webcam, AI-provider, scan or target-laptop performance tests were run. New documents are proposals, not code implementation.
- Timing: continue low-cost research, architecture and documentation preparation now; retain the previously stated post-JEE Advanced implementation start unless Prajwal changes it.
- Branch: `codex/real-estate-walkthrough-spec`; commits: `14163643ef4502ebe1e7d59996d06f7b7e74031a` and `9edb8c7156fc80503e4eb61cf742307929e88226`.


## Build, upload and run instructions

The step-by-step guide for repository structure, GitHub upload/review, Windows setup, local execution, tests, release builds and eventual production deployment is [docs/BUILD_UPLOAD_AND_RUN_GUIDE.md](docs/BUILD_UPLOAD_AND_RUN_GUIDE.md). For the current prototype's shorter developer quickstart, see [docs/development.md](docs/development.md).

### 2026-12-22 — Build and release handover guide (ChatGPT)

- Added [docs/BUILD_UPLOAD_AND_RUN_GUIDE.md](docs/BUILD_UPLOAD_AND_RUN_GUIDE.md), explaining the repository structure, the distinction between the React app's deterministic local Python service and Claude's imported standalone server, Windows prerequisites, GitHub branch/PR upload workflow, current local run commands, test/build commands and the future production release process.
- Important correction: the current app is a browser development prototype. `npm run build` creates a frontend bundle in `dist/`; it does not create a Windows executable or deploy a complete AI service. Production deployment remains blocked on backend, authentication, storage, privacy, upload security and operations work.
- Verification: guide commands were checked against the inspected `package.json`, `vite.config.ts`, `src/main.tsx`, `service/scene_service.py`, CI workflow and development notes. Commands were not executed in this GitHub-connected environment.
- Branch: `codex/real-estate-walkthrough-spec`. Commit: `100c8ced4fab46be2e8084867fc5524d3da17d20`.


### 2026-12-22 — Repository audit, workflows and architecture planning (ChatGPT)

- Added [docs/BUILD_UPLOAD_AND_RUN_GUIDE.md](docs/BUILD_UPLOAD_AND_RUN_GUIDE.md): explains repository layout, the two separate Python service paths, Windows PowerShell setup, GitHub PR upload, current React prototype execution, tests/build and future production release requirements. Linked it from the root README and clarified docs/development.md.
- Added [docs/REPOSITORY_AUDIT.md](docs/REPOSITORY_AUDIT.md): source-level inventory and integration/security risks. It explicitly states that this was not a full local tree scan or runtime audit.
- Added [docs/USER_WORKFLOWS.md](docs/USER_WORKFLOWS.md): three manufacturing workflows and one real-estate workflow with inputs, outputs, risks and acceptance criteria.
- Added [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/SCENE_SCHEMA.md](docs/SCENE_SCHEMA.md): proposed modular React architecture and conceptual renderer-independent scene model. These are proposals, not approved implementation changes.
- Added [docs/GESTURE_SPEC.md](docs/GESTURE_SPEC.md), [docs/PERFORMANCE_PLAN.md](docs/PERFORMANCE_PLAN.md), [docs/AI_INTEGRATION.md](docs/AI_INTEGRATION.md), [docs/AI_EDIT_WORKFLOW.md](docs/AI_EDIT_WORKFLOW.md), [docs/AI_EVALUATION.md](docs/AI_EVALUATION.md) and [docs/IMPORT_EXPORT_MATRIX.md](docs/IMPORT_EXPORT_MATRIX.md).
- Added [docs/SECURITY_AND_SAFETY_REVIEW.md](docs/SECURITY_AND_SAFETY_REVIEW.md) and [docs/FLOORPLAN_DATA_AUDIT.md](docs/FLOORPLAN_DATA_AUDIT.md). Dataset rights are explicitly unverified; no training/commercial permission is assumed.
- Updated PENDING_WORK.md with a day-by-day status table. Days 2, 6, 8, 10 and 11 have documentation deliverables; days 1, 3, 4, 5, 7, 9, 12, 13 and 14 remain partial/proposed/blocked pending implementation, tests, rights review or founder/Claude decisions.
- No runtime tests were executed in this GitHub-only work session. All commands and repository claims were cross-checked against the inspected files; actual local execution remains required.
- Working branch: codex/real-estate-walkthrough-spec. Changes remain unmerged.


### 2026-12-22 — First scene-core implementation (ChatGPT)

- Added a draft canonical JSON Schema at schemas/scene-0.1.0.schema.json and valid/invalid fixtures under tests/fixtures/.
- Added src/domain/scene/validateScene.mjs with checks for unique IDs, finite transforms, normalized quaternions, units/coordinate metadata, material and asset references, relationship references, hierarchy cycles and provenance references.
- Added tests/scene-schema.test.mjs covering the valid/invalid fixtures and key validation failures.
- Added src/domain/assembly/explodeTransforms.mjs and tests/assembly-explode.test.mjs. The helper computes non-destructive deterministic explode offsets and exact original assembled positions.
- Changed CI to use npm ci and parse the schema JSON. JSON syntax for the schema and fixtures was checked through the repository integration. The GitHub Actions run was still in progress when checked; no test pass is claimed.
- This is an initial domain-core slice, not yet wired into the React UI or the imported dashboard. The property geometry validator and assembly relationships still need richer domain-specific rules.


### 2026-12-22 — Scene-core CI verification (ChatGPT)

- GitHub Actions Verify run #85 passed on commit bdd236e5c5afed64fac6b9622ec7d2a6bed7d7d6: npm ci, npm test, npm run build, JSON schema syntax validation and Python service unit tests.
- The new canonical scene validator/fixture tests and assembly explode/reassemble tests were included in that successful run.
- CI run #84 initially failed because a PowerShell output redirection token was used on Ubuntu. Fixed the workflow to use Bash redirection; run #85 then passed. The failure and correction are documented rather than hidden.
- A later documentation-only commit triggered another CI run that was still in progress when checked.
- The domain helpers are not yet wired into the UI. CI passing is not proof of real-world geometry correctness or first-person property navigation.


### 2026-12-22 — Legacy pen scene migration adapter (ChatGPT)

- Added src/domain/scene/convertLegacyParts.mjs to map the current four-part pen prototype into the canonical scene model with assembly hierarchy, material references, containment relationships and explicit illustrative provenance.
- Added tests/scene-migration.test.mjs for conversion validity, source immutability, invalid legacy data and invalid scene IDs.
- The adapter is isolated and does not yet change the React viewport. UI integration waits for the schema and architecture review.
- GitHub Actions run #98 was queued for this change; results must be checked before marking the new tests passed.


### 2026-12-22 — CI verification and repository hygiene (ChatGPT)

- GitHub Actions Verify run #98 passed for commit 3073b4f01d7334544be2893dbff81270a157e8f8. It ran npm ci, npm test (including canonical scene validation, assembly explode/reassemble and legacy pen migration tests), npm run build, JSON schema syntax validation and Python service unit tests.
- Hardened .gitignore for environment variants, local uploads/user data, secrets, keys and certificates while allowing .env.example.
- Corrected RULES_AND_REGULATIONS.md status: it is a working draft pending founder and Claude review, not a final founder-approved policy.
- The passing CI run verifies the code at that commit. Later documentation/security-hygiene changes still need their own branch-head CI result. No local secret-history scan or penetration test has been run.


### 2026-12-22 — Repository inventory, performance utility and branch correction (ChatGPT)

- Inspected a recursive Git tree at commit b772b5bbb3ca47054ffa7061c07d8770f54b1166: 56 tracked blobs. Confirmed archive-only datasets, model weights and ancillary training files are not tracked in that tree; see docs/REPOSITORY_AUDIT.md and docs/IMPORT_MANIFEST.md.
- Added src/performance/frameMetrics.mjs and tests/performance-metrics.test.mjs for rolling frame time, estimated FPS and P50/P95/P99 measurements. The utility is not integrated into the renderer or target-laptop benchmark.
- Correction: six specification documents were accidentally written to default branch main because branch arguments were omitted. This was ChatGPT's error. Exact contents have been copied to this review branch. PR #3 proposes removing only those six unreviewed files from main; it is open and unmerged. No direct cleanup was made to main.


### 2026-12-22 — Performance utility CI result (ChatGPT)

- GitHub Actions Verify run #115 passed for commit b772b5bbb3ca47054ffa7061c07d8770f54b1166. It ran npm ci, npm test (including the new frame-metrics tests), npm run build, scene schema JSON syntax validation and Python service tests.
- The rolling frame-time utility is now CI-tested, but still not integrated into the live renderer or measured on the founder's laptop.


## Documentation index (working branch)

**Founder and operating documents**
- [Aim and objectives](AIM_AND_OBJECTIVES.md)
- [Rules and regulations — draft pending review](RULES_AND_REGULATIONS.md)
- [Pending work / 14-day roadmap](PENDING_WORK.md)
- [Current project status](PROJECT_STATUS.md)
- [Build, upload and run guide](docs/BUILD_UPLOAD_AND_RUN_GUIDE.md)

**Architecture and core engineering**
- [Repository audit](docs/REPOSITORY_AUDIT.md)
- [User workflows](docs/USER_WORKFLOWS.md)
- [Proposed architecture](docs/ARCHITECTURE.md)
- [ADR-0001: proposed primary frontend decision](docs/decisions/ADR-0001-primary-frontend.md)
- [Canonical scene schema draft](docs/SCENE_SCHEMA.md)
- [Machine-readable schema](schemas/scene-0.1.0.schema.json)
- [AI edit approval and undo](docs/AI_EDIT_WORKFLOW.md)
- [Import/export matrix](docs/IMPORT_EXPORT_MATRIX.md)
- [Performance measurement plan](docs/PERFORMANCE_PLAN.md)
- [Gesture interaction specification](docs/GESTURE_SPEC.md)

**AI, safety and data**
- [AI integration design](docs/AI_INTEGRATION.md)
- [AI evaluation plan](docs/AI_EVALUATION.md)
- [Security and safety review](docs/SECURITY_AND_SAFETY_REVIEW.md)
- [Floor-plan dataset audit](docs/FLOORPLAN_DATA_AUDIT.md)
- [Original import manifest](docs/IMPORT_MANIFEST.md)

**Real-estate product track**
- [Full-colour walkthrough requirement](docs/REAL_ESTATE_WALKTHROUGH_SPEC.md)
- [Prototype audit](docs/REAL_ESTATE_PROTOTYPE_AUDIT.md)
- [Property scene schema](docs/PROPERTY_SCENE_SCHEMA.md)
- [First-person navigation](docs/FIRST_PERSON_NAVIGATION_SPEC.md)
- [Property reconstruction pipeline](docs/PROPERTY_RECONSTRUCTION_PIPELINE.md)


### 2026-12-22 — Week-one engineering checkpoint (ChatGPT)

- The live pen viewport now shows a compact FPS/P95 frame-time readout using the rolling metrics utility. This is a diagnostic overlay, not a full profiler or benchmark.
- Updated docs/PERFORMANCE_PLAN.md with the integration details.
- Added a first-week checkpoint to PENDING_WORK.md. Days 2, 4 and 5 have meaningful documentation/code deliverables; Days 1, 3, 6 and 7 remain partial pending scans, approvals, camera integration and target-device measurements.
- The current performance overlay commit's CI run was still in progress at the time of this entry; verify before calling the overlay build green.
- Week one is not declared complete. Remaining gates include architecture approval, schema/domain test expansion, canonical scene UI integration, manufacturing pilot selection, local security/licence scans and browser interaction testing.


### 2026-12-22 — Performance overlay CI result (ChatGPT)

- GitHub Actions Verify run #146 passed for commit b508cf2abed52482a06a6d6a991211cb8d687a9e. It ran npm ci, npm test, npm run build, scene schema JSON syntax validation and Python service tests.
- The FPS/P95 readout compiles and is covered by the existing build/test pipeline; actual rendering performance on the founder's laptop remains unmeasured.


### 2026-12-22 — Canonical scene and live diagnostics integrated into the pen workspace (ChatGPT)

- React now derives a canonical v0.1.0 scene from the current pen parts through the migration adapter and displays schema/entity count plus validation status. The legacy part array remains the state source; the canonical scene is not yet persisted or used as the renderer's source of truth.
- The viewport displays rolling FPS/P95 frame time. GitHub Actions run #159 passed on commit a74f8dd78c3fe55c982276e9c3f5569c51415bef: npm ci, npm tests, production build, schema JSON syntax and Python service tests.
- Added further scene validation tests for material/asset references and revision parent links in commit d213ec31529a4f8d702409b229baad29c94556c4; latest CI for that test-only extension is pending.


### 2026-12-22 — Expanded scene validation CI result (ChatGPT)

- GitHub Actions Verify run #161 passed for commit d213ec31529a4f8d702409b229baad29c94556c4.
- Added material/geometry asset reference, material range and revision-parent tests; the run passed npm ci, all Node tests, production build, scene schema JSON syntax validation and Python service unit tests.


### 2026-12-22 — Canonical scene state integrated into pen prototype (ChatGPT)

- Refactored the React pen workspace to use canonical scene documents as its undo-history state. Rendering now reads canonical part entities and material records; selection uses stable entity IDs.
- Added an immutable `entity.translate` command in src/domain/scene/commands.mjs. It validates both input and output scenes and preserves the prior revision for undo.
- Added command tests. Explode/assemble remains a derived view transform, preserving original canonical transforms.
- The deterministic local draft service still returns legacy part arrays; the converter is now the explicit boundary into the canonical scene model.
- GitHub Actions run #177 was queued for this refactor at the time of the entry. Browser manual verification and persistence remain outstanding.


### 2026-12-22 — Architecture ADR and gesture mapper hardening (ChatGPT)

- Added proposed ADR-0001 comparing React/Vite as primary shell, standalone dashboard as primary and dual-app maintenance. Recommendation: React/Vite primary, retain claude-build as reference during tested migration. Founder/Claude approval remains pending.
- Hardened pinch mapper thresholds and tracking-loss behaviour; added tests for invalid thresholds, invalid landmarks and tracking loss.
- GitHub Actions run #185 passed for the canonical-scene UI refactor after fixing a TypeScript Map inference issue. Run #190 for the subsequent gesture/ADR commit was queued at last check.
- Gesture mapping is not the same as camera capture or MediaPipe inference; those remain unimplemented in the React workspace.


### 2026-12-22 — Gesture and canonical workspace verification (ChatGPT)

- GitHub Actions Verify run #190 passed for commit 23f37d2bfe751256a1992dc6ba2d28bf54a772ba: npm ci, all Node tests, production build, schema JSON syntax check and Python service tests.
- The tests include the new gesture threshold/tracking-loss cases. The React canonical-scene state refactor also passed the build in this run.
- Gesture mapper unit tests do not prove webcam/MediaPipe integration; that work remains. ADR-0001 remains proposed for founder/Claude review.


### 2026-12-22 — Latest review-branch CI verification (ChatGPT)

- GitHub Actions Verify run #202 passed for commit 6e700acbd3344e8534677462e438eba8552e0e00.
- It completed npm ci, npm test, npm run build, scene schema JSON syntax validation and Python service unit tests.
- This is the latest branch-head verification recorded at the time of writing. Browser E2E and hardware-specific checks remain unavailable/unrun.


### 2026-12-22 — Product scope correction and property-domain implementation (ChatGPT)

- Founder clarified that the pen is a test subject only. Development must target the complete R&D software dashboard and the realistic real-estate experience in parallel, rather than allowing the pen prototype to dominate.
- Product framing updated: one shared 3D workspace/platform with two major application tracks—manufacturing/product R&D and full-colour AI-assisted property reconstruction with continuous first-person navigation.
- Added `src/domain/property/validatePropertyGeometry.mjs`: deterministic checks for metre units, polygon degeneracy/self-intersection, wall dimensions, room references and opening bounds.
- Added `src/domain/property/navigationGraph.mjs`: room connectivity is derived only from explicitly traversable, open openings; disconnected rooms and malformed connections are surfaced rather than guessed.
- Added focused Node tests and design notes in `docs/PROPERTY_GEOMETRY_VALIDATION.md` and `docs/PROPERTY_NAVIGATION_GRAPH.md`.
- Verification: GitHub Actions Verify run #213 was queued for commit `4d72441b68552092545c50efff4da34beae9b08d`; results must be checked before calling these tests/build green. No browser walkthrough, AI reconstruction or target-device test is claimed.
- Next: add collision-aware continuous navigation over semantic property geometry, then connect property scenes to the shared workspace without making the pen-specific UI the application's centre.


### 2026-12-22 — Codex: first-person controller foundation

- Goal: advance the property walkthrough as a real application track while keeping the shared R&D platform central; the pen remains a test assembly only.
- Added `src/domain/property/firstPersonController.mjs`: frame-time-scaled keyboard/controller movement, yaw/pitch, normalized diagonal speed, semantic room membership, open/closed-door collision delegation and room-derived eye height.
- Added `tests/first-person-controller.test.mjs` and `docs/FIRST_PERSON_CONTROLLER_CORE.md`.
- Verification: GitHub Actions run pending at the time of this entry. Unit tests are designed for open doorway transition, closed-door blocking, pitch/eye-height bounds, invalid input and diagonal speed.
- Limits: no rendered camera/keyboard UI integration, full capsule physics, furniture collision, stairs or multi-floor navigation yet. No browser E2E or target-machine test claimed.
- Next: connect the controller to a dedicated property viewport and render the synthetic apartment with room-specific PBR materials; keep reconstruction pipeline as a separate track.


### 2026-12-22 — Codex: property viewport foundations

- Added `src/domain/property/buildPropertyRenderData.mjs`, a renderer-neutral builder for coloured room floor/ceiling polygons, wall panels split around openings, glazing, closed door panels and optional furniture with evidence labels.
- Added `tests/property-render-data.test.mjs` and `docs/PROPERTY_RENDER_DATA.md`.
- This is the data contract for the future real-time property viewport, not a rendered walkthrough. It does not generate textures, lighting, photorealism or AI reconstruction.
- Added `src/domain/property/firstPersonController.mjs`, controller tests and `docs/FIRST_PERSON_CONTROLLER_CORE.md` in the same workstream.
- GitHub Actions run #248 is queued for the latest controller test commit; the render-data commits are included in that branch history and will be covered by the subsequent push run.
- Next: build a dedicated property viewport consuming these descriptors, then connect the controller and implement keyboard/mouse look and movement. Keep property reconstruction as an independent AI/evidence pipeline.


### 2026-12-22 — Codex: safe AI scene proposal boundary

- Added `src/domain/scene/aiProposal.mjs`: strict structured proposal envelope, allowlisted operations, immutable preview generation and explicit user-approval gate.
- Current allowlist intentionally supports only `entity.translate`; arbitrary scripts, unknown fields and unknown operations are rejected. Acceptance fails if the live scene changed after preview creation.
- Added `tests/ai-proposal.test.mjs` and `docs/AI_PROPOSAL_SAFETY_BOUNDARY.md`.
- The module does not call an AI provider or apply edits automatically. UI visual diff, accept/reject controls, provider adapter and additional safe geometry commands remain.
- CI for the AI proposal commit is running; prior property controller/render-data CI through commit `e311adb3` passed.


### 2026-12-22 — Codex: integrated workspace and shared edit operations

- Added a dedicated real-estate tab with a full-colour synthetic apartment preview and a first-person walking mode. WASD/arrow movement and drag-to-look are connected to the single-storey controller; the preview hides ceilings to expose the room layout, while walkthrough mode enables them.
- Added an R&D dashboard layout with a model hierarchy, central 3D viewport and selected-component inspector. The pen remains only the current assembly test object.
- The viewport now applies canonical entity quaternion and scale transforms as well as translation.
- Extended the shared scene command core with validated quaternion rotation and positive per-axis scale; extended AI proposals to preview those operations under the same approval/stale-preview guard.
- Added [SCENE_EDIT_OPERATIONS.md](docs/SCENE_EDIT_OPERATIONS.md).
- CI status: earlier pure property/controller/render-data tests passed (#255); AI proposal tests passed (#259); viewport component type-check passed (#278). Dashboard shell and latest edit-operation changes are awaiting the newest CI run. An earlier TS tuple typing failure was corrected and a subsequent build passed before the dashboard shell changes.
- Remaining: browser interaction test, camera performance, full capsule/furniture collision, actual upload-to-AI reconstruction, textures/PBR lighting and multi-floor navigation.


### 2026-12-22 — Codex: property evidence intake contract

- Added `src/domain/property/evidenceManifest.mjs` and tests. It validates role/MIME allowlists for floor plans, photos and supported scan files; safe basenames; SHA-256 metadata; duplicate IDs/content; and per-file, total-size and file-count limits.
- Added [PROPERTY_EVIDENCE_MANIFEST.md](docs/PROPERTY_EVIDENCE_MANIFEST.md), explicitly separating metadata validation from byte hashing/signature sniffing, upload, parsing, storage and AI processing.
- CI for the integrated dashboard and scene edit operations passed at commit `fb902aee`. Evidence-manifest tests are now queued/in progress on the latest commits; no pass is claimed yet.
- Next: implement browser byte hashing/signature inspection and a consent-gated local upload workflow before any provider integration.


### 2026-12-22 — Codex: local property evidence inspection

- Added `src/domain/property/inspectEvidenceFile.mjs`: local byte-signature checks for PNG/JPEG/WebP/PDF and GLB/glTF JSON/OBJ/STL, per-file size guard, MIME mismatch rejection and SHA-256 hashing via Web Crypto.
- Added `tests/property-evidence-inspection.test.mjs` and [PROPERTY_EVIDENCE_INSPECTION.md](docs/PROPERTY_EVIDENCE_INSPECTION.md).
- This does not upload or store files, parse PDF/scan geometry, scan for malware or send anything to an AI provider. A future upload flow still needs consent, private storage, deletion and server-side validation.
- CI for the evidence manifest and integrated UI is still running on the latest branch commits; the latest file-inspection tests are pending verification.


### 2026-12-22 — Codex: local-only property evidence intake UI

- Added floor-plan, photo and 3D scan selectors to the Real-estate Studio. Selected files are read locally, signature-checked and hashed, then added to an in-memory evidence manifest. Users can remove individual entries or clear the list.
- The UI explicitly says files are not uploaded or sent to AI. No persistence or network transfer is performed.
- The evidence inspection tests passed in CI's `npm test` step (82 tests on the first UI integration attempt); that attempt's production build caught a TypeScript options-inference error, which was corrected with explicit JSDoc typing. A subsequent check run for commit `85dba6aa` passed; its parallel check is still running.
- Next: verify the latest run, then build local image/plan parsing and source registration contracts before considering any hosted AI provider.


### 2026-12-22 — Codex: floor-plan scale calibration

- Added `src/domain/property/planScaleCalibration.mjs`: calibrates pixels-per-metre from user-known dimensions, rejects conflicting scale measurements and maps image pixels/polygons into the shared world XZ coordinate frame.
- Added tests and [PLAN_SCALE_CALIBRATION.md](docs/PLAN_SCALE_CALIBRATION.md).
- This does not detect room boundaries or read dimensions from images. It establishes a defensible coordinate transform once dimensions are supplied; OCR/segmentation and AI extraction remain separate work.


### 2026-12-22 — Codex: traced floor-plan to semantic property draft

- Added `src/domain/property/buildPropertyFromPlanRooms.mjs`: maps already-traced room polygons through the calibrated image-to-world transform, builds semantic room/wall records, deduplicates exact shared edges and validates the resulting property geometry.
- The output carries measured-vs-inferred scale provenance, default materials and explicit warnings. Openings/furniture are left empty rather than guessed.
- Added tests and [PLAN_TO_PROPERTY_DRAFT.md](docs/PLAN_TO_PROPERTY_DRAFT.md).
- This is not image understanding: a person or future AI stage must still trace room polygons and identify doors/windows. T-junction/partial shared-wall segmentation remains a known limitation.
- The previous scale-calibration CI attempt exposed one incorrect test expectation; that test was corrected. The current branch run is pending.


### 2026-12-22 — Codex: floor-plan pipeline verification

- Corrected two test expectations discovered by CI (scale-transform error path and malformed room polygon message); no production logic change was required for those two test fixes.
- Latest GitHub Actions run #374 passed for commit `a37415dc`: `npm ci`, all Node tests, TypeScript/Vite production build, JSON schema validation and Python service tests.
- The latest passing run now covers the property evidence intake, scale calibration, traced-room-to-property conversion, AI proposal boundary, first-person viewport and R&D dashboard code in this branch.
- This is CI verification only; it does not replace browser interaction, real uploaded-property reconstruction or target-laptop testing.


### 2026-12-22 — Codex: partial shared-wall and T-junction handling

- Improved `buildPropertyFromPlanRooms`: collinear room-boundary edges are split at all shared endpoints before deduplication. A long edge shared by multiple shorter room edges now becomes matching wall segments with the correct adjacent room IDs.
- Added a three-room T-junction test and updated [PLAN_TO_PROPERTY_DRAFT.md](docs/PLAN_TO_PROPERTY_DRAFT.md).
- CI for the T-junction implementation/test is pending. The previous full integrated run #374 passed before this refinement.


### 2026-12-22 — Codex: plan geometry refinement and verification

- Improved the traced-plan builder to split collinear edges at shared endpoints before deduplication. This now handles T-junctions where one room's long wall meets multiple shorter room edges.
- Normalized property evidence labels to the canonical `measured` / `inferred` vocabulary while retaining `scaleSource: user_known_dimensions` as separate provenance metadata.
- Added a three-room T-junction test and scale-source provenance assertion.
- GitHub Actions run #400 passed for commit `32234470`: npm install, all Node tests, TypeScript/Vite build, scene-schema JSON validation and Python service tests.


### 2026-12-22 — Codex: evidence-backed opening annotations

- Added `src/domain/property/applyPlanOpeningAnnotations.mjs`: maps traced door/window endpoints from plan pixels onto a chosen semantic wall, derives metric offset/width, validates line deviation and bounds, attaches provenance and rejects overlapping spans.
- Interior doors link their two rooms and are traversable but default closed; windows remain non-traversable. Source property is cloned and geometry is revalidated.
- Added tests and [PLAN_OPENING_ANNOTATIONS.md](docs/PLAN_OPENING_ANNOTATIONS.md).
- This is annotation ingestion, not automatic detection of doors/windows from raster plans. Door animation/toggle UI and detailed window frames remain.
- CI for this new opening annotation module is pending. Prior T-junction + provenance CI run #400 passed.


### 2026-12-22 — Codex: opening annotation verification

- Corrected the door-room ID test to match the stable sorted room order. The latest code check run #413 passed for commit `d77eff49`, including the new door/window annotation tests and full Node/TypeScript/Python CI suite.
- The property pipeline can now accept traced room polygons, calibrate metric scale, build semantic walls, split T-junctions and attach traced door/window spans with provenance. The resulting property data can feed the full-colour renderer and first-person collision/navigation modules.
- Raster plan tracing, OCR, automatic opening recognition, opening-edit UI and actual AI reconstruction remain future work.


### 2026-12-22 — Codex: interactive door state in property walkthrough

- Added semantic opening IDs to rendered door/window descriptors. The Real-estate Studio now lets the user click a closed door panel or use the toolbar to open/close it.
- The updated door state is passed to both the renderer and first-person controller: opening the door removes its blocking panel and collision span; closing it restores both. A unit test confirms movement into the adjacent room after opening.
- Added [PROPERTY_DOOR_INTERACTION.md](docs/PROPERTY_DOOR_INTERACTION.md).
- GitHub Actions run #436 passed for commit `b7450377`: Node tests, TypeScript/Vite build, scene-schema JSON validation and Python service tests.
- This is an instantaneous door toggle, not a physically animated door. Browser E2E and real property tests remain.


### 2026-12-23 — Codex — User-traced floor-plan to walkable property draft

- **Goal:** Advance the real-estate track beyond a synthetic reference apartment by letting a user turn their own floor-plan image into an editable 3D property draft.
- **Completed:** Added local image signature/size checks for the tracing input; a floor-plan overlay editor for known-dimension calibration and room polygon tracing; self-intersection, image-bound and room-overlap rejection; metric property generation with shared-wall/T-junction handling; manual door/window span annotation; and inverse world-to-image mapping so generated walls can be selected over the source plan.
- **Walkthrough integration:** The property viewport now accepts the traced draft and starts first-person mode at the selected entry room. Manually traced interior doors can be opened to traverse connected rooms.
- **Privacy:** The floor-plan image is handled by a browser object URL and in-memory state. No upload or AI provider call is made. The trace is session-only.
- **Verification:** Domain tests added for room trace validation, calibration consistency, adjacent/overlapping rooms and coordinate round-tripping. Full CI and browser interaction are pending.
- **Limitations:** This is manual tracing, not AI plan recognition. Walls/materials/heights use defaults, exterior doors are not traversable, and furniture/stairs/photo-based materials are not reconstructed. The result is a coloured geometric draft, not photorealistic reconstruction.
- **Next:** Add browser E2E for the tracing flow, then a rights-cleared AI-assisted segmentation/suggestion stage with user review, and a photo/scan reconstruction pipeline that can create realistic continuous first-person scenes.


- **CI verification (23 December 2026):** GitHub Actions [run #523](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51153089894) completed successfully on the latest property-tracing code. All 104 Node tests passed; the TypeScript/Vite production build, scene-schema JSON validation and Python service tests also passed. Browser E2E and real floor-plan validation remain untested.


### 2026-12-24 — Codex, complete software integration sprint (provisional for Claude review)

- **Starting point:** Inspected the current `main`, Freecode's `freecode/live-gesture-tracking` and `freecode/integrated-workspace`, and the manufacturing-import branch. Built on `freecode/integrated-workspace` rather than replacing its 3D R&D, canonical-scene, MediaPipe and property work. The integrated branch already contains the local Ollama service and the manual floor-plan tracing workflow.
- **Wearable activation:** Added a reusable debounced double-press detector, a visible standby/initializing/online/error panel, an on-screen double-click test and a USB-HID keyboard chord (Ctrl + Alt + Shift + H twice). The app must already be open; single presses are ignored. Camera capture remains opt-in and stops on standby.
- **Camera selection and lifecycle:** Added camera-device selection for a shirt-mounted USB camera, removed the forced selfie-facing camera constraint, added GPU-to-CPU MediaPipe delegate fallback and cleanup after camera/model startup errors. Tracking supports one-hand commands and optional two-hand scaling; the target laptop and chest camera still need physical validation.
- **Local AI:** Wired the existing loopback-only Ollama draft service into the integrated R&D screen. Users can enter a design prompt, choose `llama3.1:latest` or `gemma3:4b`, generate a concept and explicitly accept or discard the validated preview. No cloud model call was added. The current generator supports 1–30 frustum, cylinder, box and sphere primitives, with validated revision context and accept/discard; it is not general CAD or blueprint reconstruction.
- **Voice/audio:** Added explicit microphone input selection and a local input-level test meter; the meter does not record, store, transcribe or transmit audio. Added a short speech-output test and optional spoken activation/standby feedback through the OS default output device. Browser/cloud speech recognition was deliberately not added; local speech-to-text remains a separate task requiring a selected local engine.
- **3D asset import:** Wired local GLB/glTF/OBJ/STL import into the R&D viewport using the existing preflight and geometry-complexity limits. Added mesh/vertex/triangle/bounds readout and a draft BOM CSV export. Imported source units remain unknown; the asset can be saved in a portable .holo.zip package with SHA-256 verification.
- **Scene files:** Added validated canonical scene JSON save/open with schema/version checks, a 10 MB limit and undoable open. Scene-only JSON excludes imported mesh files; use Save portable project to package the original mesh alongside the scene.
- **New tests:** Added double-press activation tests and canonical scene save/load tests. These tests were added but have not yet been run in this session. CI is required before claiming a pass.
- **Existing integrated capabilities retained:** Manufacturing R&D scene hierarchy/inspector, MediaPipe gestures, frame-time readout, local Ollama backend, property evidence preflight, manual floor-plan tracing, full-colour geometric preview and keyboard/mouse first-person walkthrough.
- **Not complete:** Real two-hand interaction, gestures in the property workspace, local speech-to-text, automatic AI plan segmentation/OCR, photo/scan-to-realistic-property reconstruction, general CAD geometry generation, imported-asset portable packaging, hardware fit/comfort testing and target-laptop performance validation.
- **Branch:** `codex/complete-software-build-2026-12-24`. This is a review branch based on Freecode's integrated branch; it has not been merged to `main`.
- **Next:** Open a draft PR to run GitHub Actions; fix any build/test failures; ask Claude/Freecode to review the integration and reconcile their latest work. Do not mark the software build finished until automated CI, browser E2E, target-laptop webcam tests and the remaining AI scope gates are satisfied.
 
- **Portable project packaging follow-up:** Added a bounded `.holo.zip` format containing the validated canonical scene, optional original imported mesh and SHA-256 manifest. Open validates the archive, exact entry set, scene schema, source size and asset hash before replacing the active scene. Added unit and browser round-trip coverage; verification is pending the current GitHub Actions run.

- **Conversational refinement:** Extended the loopback Ollama draft endpoint to accept a schema-validated existing assembly as context. The R&D UI now has a "Refine current assembly" mode; it sends current supported parametric parts and the new instruction to the local model, then presents a complete revised scene for explicit accept/discard. Conversion now retains material and scale metadata. This remains limited primitive concept modeling (frustum, cylinder, box and sphere).

- **Real-estate local vision experiment:** Added an explicit "Suggest rooms with local AI · Gemma 3" action in the floor-plan editor. The selected PNG/JPEG/WebP is sent to the loopback Ollama vision service only after the user clicks. Normalized room polygons are shown as amber overlays and must be reviewed and added by the user; scale calibration and door/window tracing remain manual. This is an experimental room-outline proposal, not full photo/scan reconstruction.

- **Property 3D scan preview:** Added local GLB/glTF/OBJ/STL loading in the real-estate studio with an orbitable inspection view. Closing the scan returns to the floor-plan-derived property draft. This displays an existing scan/model; it does not generate a scan from photos or reconstruct missing geometry.

- **Wearable camera framing:** The active tracker now exposes its existing local stream to a small live preview in the activation panel. This lets the user verify shirt-camera framing and hand visibility without opening a second camera stream. It appears only while tracking is active and disappears in standby.

- **Two-hand scaling:** The MediaPipe tracker can request two hands. After selecting a part, pinching with both hands and moving them apart/together previews a proportional scale change; releasing both hands commits an undoable revision. A setting allows disabling the second-hand pass for lower-power devices. Also corrected the one-hand pinch-drag origin so movement starts from the selected part's actual translation.

- **Editable property outlines:** Accepted room polygons now expose draggable vertex handles. Users can correct local AI-suggested boundaries before scale calibration and 3D draft generation; manual traces are preserved when AI suggestions are added.

### Latest verification — 24 December 2026
- GitHub Actions run #1055 passed: 196 Node tests, 16 Python tests, TypeScript/Vite production build and browser E2E.
- The browser E2E includes the local vision proposal → editable room polygon → scale calibration → property draft path, plus scan preview and first-person navigation.
- See [PR #15](https://github.com/prajwalagar4589-cmd/holo-studio/pull/15) for the Codex integration onto Freecode's branch and [PR #16](https://github.com/prajwalagar4589-cmd/holo-studio/pull/16) for the full draft candidate against main. Both remain unmerged pending review.


### Imported mesh analysis in R&D inspector — 24 December 2026

- Connected the existing topology-aware triangle-mesh analysis to the imported GLB/glTF/OBJ/STL inspector.
- Users can calibrate the imported model from a known longest axis-aligned bounding-box extent in millimetres and choose an explicit material-density assumption for aggregate mass estimation.
- Displays calibrated bounds, surface area and topology status. Enclosed volume and mass are shown only when the mesh passes the edge-closure and consistent-winding screen; open/invalid meshes show these values as withheld/unavailable.
- No bounding-box volume is substituted. The BOM remains per-component mesh counts/statistics and does not invent component mass or cost.
- Added calibration unit tests and browser E2E for an open triangle GLB, including the expected surface-area result and withheld volume/mass.
- See [PR #19](https://github.com/prajwalagar4589-cmd/holo-studio/pull/19) and [Imported Mesh Analysis](docs/IMPORTED_MESH_ANALYSIS.md).


### Imported mesh analysis verification — 24 December 2026
- Run [#1166](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51556133675) passed 201 Node tests, 16 Python tests, production build, scene schema validation and browser E2E.
- The browser test verifies a calibrated open triangle GLB displays surface area but withholds enclosed volume and mass.
- PR #19 remains draft/open, stacked on the full integrated candidate.


### Imported assembly component controls — 24 December 2026

- Added a mesh component list with Hide/Show, Isolate and Show all/reset controls.
- Component visibility overrides are stored as validated child-index paths; original imported asset bytes remain unchanged.
- Portable project manifest v2 persists imported-node overrides and preserves backward compatibility with v1 packages.
- Restoring a portable project verifies the asset SHA-256 before applying overrides.
- Browser E2E imports a two-mesh GLB, hides/isolate components, saves the project, reopens it and verifies visibility is restored.
- Run #1170 passed 205 Node tests, 16 Python tests, production build, schema validation and browser E2E.
- See [PR #20](https://github.com/prajwalagar4589-cmd/holo-studio/pull/20) and [Portable Project Format](docs/PORTABLE_PROJECT_FORMAT.md).


### Visual section-cut prototype — 24 December 2026

- Added reversible X/Y/Z half-space clipping controls to the R&D imported-model inspector.
- Users can enable/disable the cut, select an axis, adjust the offset and center the plane.
- Existing material clipping planes are preserved and restored. The original imported file is not modified.
- This is a visual cut only: no cap, section drawing, cross-sectional area, volume calculation or CAD validation.
- Run #1177 passed 209 Node tests, 16 Python tests, production build, schema validation and browser E2E.
- See [PR #21](https://github.com/prajwalagar4589-cmd/holo-studio/pull/21).


### Section-cut stack sync — 24 December 2026
- PR #21 was synchronised with the latest PR #20 branch to keep the stacked review chain clean.
- Run [#1182](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51558862542) passed the full test/build/schema/browser E2E pipeline after that sync.


### 2026-12-24 — ChatGPT — Chest-camera framing guidance

- Added a local framing check for the shirt/collar camera using existing MediaPipe hand landmarks. The activation panel now reports whether hands are missing, near image edges, too small/distant, or comfortably framed.
- Added deterministic tests and a physical setup validation note. The feature does not claim to calibrate camera intrinsics or verify physical distance.
- Branch: `codex/chest-camera-framing-calibration`. CI and real camera tests are pending; see `docs/CHEST_CAMERA_FRAMING.md` and `docs/AI_AGENT_HANDOFF.md`.


### 2026-12-24 — ChatGPT — Cancel-safe wearable camera startup

- Hardened camera startup against cancellation during dynamic import, MediaPipe WASM/model loading, and camera permission acquisition. A generation token prevents a stale activation attempt from turning tracking back on after standby; pending streams/models are disposed when cancellation is detected.
- Added async-session unit tests. Browser permission-prompt race testing and physical camera validation remain outstanding.
- See [PR #22](https://github.com/prajwalagar4589-cmd/holo-studio/pull/22) and the append-only handoff log.


### 2026-12-24 — ChatGPT — Camera disconnect recovery

- Added explicit handling for unexpected video-track termination. If the shirt-mounted camera is unplugged, the tracker stops and the app leaves its Active state, clears the preview/gesture preview, and tells the user to reconnect and reactivate. No automatic device switching occurs.
- Automated CI and physical USB unplug/reconnect testing are required; see `docs/CHEST_CAMERA_FRAMING.md` and the append-only handoff log.


### 24 December 2026 — Imported component transform controls

The manufacturing assembly inspector now exposes local position, rotation (degrees) and scale controls for imported mesh nodes. These scene-level overrides persist in portable project packages and are restored to source transforms by Show all / reset. Position remains in source-file units; this does not create native CAD features or constraints. Automated browser verification is pending on the stacked PR branch.


### 24 December 2026 — Calibrated GLB export

Imported assemblies can now be exported as calibrated binary GLB after entering a known longest bounding-box extent. Export includes visible meshes and their local transforms, converts source coordinates to glTF metres on a clone, and leaves original source bytes unchanged. Visual section cuts are not baked. This is mesh interchange, not STEP/native CAD or manufacturing validation; verify the supplied dimension before relying on scale.


**Verification — calibrated GLB export:** GitHub Actions run [#51590436949](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51590436949) passed the full automated test/build/schema/Python and browser E2E pipeline. The E2E checks a generated two-node GLB fixture; representative customer assets and physical calibration still require review.


### 24 December 2026 — Real-estate scan registration overlay

The Real-estate Studio can calibrate a locally imported 3D scan from a user-known longest extent, convert it to metres, and overlay it with the traced property draft. Manual X/Y/Z translation and Y rotation controls support alignment. The scan is cloned, leaving original bytes unchanged. This is manual registration, not automatic scan reconstruction or surveying; registration is session-only and full photo-to-3D reconstruction remains future work.

**Verification — property scan registration:** GitHub Actions run [#51591642090](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51591642090) passed the full test/build/schema/Python and browser E2E pipeline. The test uses a generated local GLB fixture; real survey accuracy and photorealistic reconstruction are not established.


### 24 December 2026 — Source-bound scan alignment sidecar

Manual scan alignment can be saved as a small versioned JSON sidecar and restored only when the same source scan (SHA-256) is loaded. The sidecar stores calibration and pose, not the scan, floor plan or complete property project. A full property project package remains future work.

**Verification — scan alignment sidecar:** GitHub Actions run [#51592346339](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51592346339) passed the full automated pipeline. Browser E2E verified sidecar export/reopen against the same source scan hash and restored pose. Full property project persistence is still pending.


### Real-estate Studio — portable property projects

The property workspace supports local `.holo-property` Save/Open packages containing the generated 3D draft, original evidence files, evidence hashes and optional scan alignment. Package limits: 60 MB total, 50 MB per asset and at most 9 evidence files. Unfinished floor-plan tracing edits are not yet included; build the 3D draft before saving. Import validates the archive and rechecks SHA-256 hashes. No cloud upload is performed.

**Automated verification:** GitHub Actions run [#51638554230](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51638554230) passed the full pipeline, including browser E2E for property package export/reopen and restoration of scan alignment. Real-world plan/scan validation and unfinished trace-session persistence remain future work.


**Trace-session persistence:** Property packages also preserve in-progress floor-plan calibration, scale observations, room polygons, entry-room selection, plan transform and opening annotations. On reopen, the editor checks source image dimensions before restoring. Pending AI suggestions, pointer-drag state and viewport camera are not persisted; saving remains manual.


### 2026-12-25 — Codex — Property trace-session save race fix

- Fixed a save race by publishing a validated scale-measurement snapshot synchronously when the user adds a measurement; the normal state-mirroring effect remains for other edits.
- Added an explicit browser-test wait for the visible scale-observation count before continuing the workflow.
- GitHub Actions run [51646403511](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51646403511): unit tests, production build, schema validation and Python service tests passed; browser E2E was still running when this note was prepared.
- Branch: `codex/property-trace-session-save`; PR #29. Do not merge until browser E2E and review pass.
- Next engineering focus after this persistence gate: return to the primary manufacturing R&D workflow, especially assembly-level structure, reusable part relationships and CAD interoperability.


### Imported mesh two-point surface measurement — 25 December 2026
- Added a calibrated two-point surface-pick distance workflow to the manufacturing R&D imported-asset inspector.
- User supplies a known real longest bounding-box extent, then selects two points on the imported mesh. World-space distance is converted back through viewport fit scaling and into millimetres using that user calibration.
- The viewport marks both picked points and reports the straight-line chord distance plus calibration scale. Changing calibration or importing/removing a model clears the prior measurement.
- Added pure unit tests for 3D distance, fit-scale conversion and invalid inputs; browser E2E covers calibration gating and the arm/cancel controls.
- Important limit: this is a user-picked straight-line chord, not shortest surface-path distance, GD&T, tolerance analysis or production-grade metrology. It depends on a user-supplied bounding-box measurement and mesh tessellation.
- Status: IMPLEMENTED; automated CI pending. Actual physical-part comparison and repeatability remain untested.


### Nested manufacturing assembly hierarchy — 25 December 2026
- The manufacturing workspace now renders canonical `parentId` relationships recursively instead of flattening every part under one root. Nested groups are indented and preserve source order.
- `buildAssemblyTree` rejects duplicate IDs, missing parents, cycles and unreachable entities rather than silently hiding components.
- The existing flat pen scene remains supported. Current scope is read-only hierarchy inspection; create/delete/reparent, mates/joints, constraints, kinematics and interference analysis remain unimplemented.
- Added unit tests and browser coverage for nested legacy assembly rendering. CI pending.


### 2026-12-25 — Codex — Floor-plan pointer bounds hardening

- Added a source-image bounds predicate for floor-plan SVG interactions. Responsive letterboxing can leave visible viewer margins outside the actual image; clicks there are now ignored rather than creating invalid measurements or annotations.
- Added unit coverage for image interior/edges, out-of-bounds points and malformed image dimensions.
- This follows the calibration E2E investigation: the original test clicked outside the displayed source image at its left/right margins, and the portable-project validator correctly rejected the resulting impossible coordinates.
- Implementation is on the shared PR #34 branch `codex/nested-assembly-hierarchy`. CI for this follow-up is pending.


### 2026-12-25 — Codex — Undoable assembly reparenting foundation

- Added a validated `entity.reparent` scene command for assembly, part and fastener entities. It keeps `parentId` and `contains` relationships synchronized, preserves prior relationship evidence when possible and rejects missing/non-assembly parents and hierarchy cycles.
- Added a manufacturing toolbar control to move a selected part under an existing assembly or to the top level. The change is stored as a scene revision in the existing undo history.
- Added unit coverage for nested reparent, detach, invalid parent and cycle rejection, plus browser coverage for moving the AI-generated housing and undoing the move.
- Branch: `codex/assembly-reparent-commands`, stacked on PR #34. CI pending.
- Explicit limits: no subassembly creation, no assembly-node reparent UI, no mate/joint authoring, no constraint solver or kinematics.


### 2026-12-25 — Codex — Subassembly creation workflow

- Added a validated `assembly.create` command that creates an identity-transform assembly node and optional parent containment relationship.
- Added a toolbar workflow: select a part, name a new subassembly, create it under the part's current parent, then reparent the selected part into that group. Both steps are separately undoable.
- Added command tests for nested/top-level creation, invalid parents, blank names and duplicate IDs. Browser E2E covers create, reparent and undo sequence.
- Branch: `codex/subassembly-create-workflow`, stacked on PR #37. CI pending.
- Limits: structural organization only; no mechanical mate/joint definitions, constraint solver, kinematics, interference checks or automated functional grouping.


### 2026-12-25 — Codex — Safe empty-assembly deletion

- Added a conservative `assembly.delete` command. It deletes only empty assemblies, removes their containment links and refuses to discard assemblies that still have children or non-containment relationships.
- Assembly groups can now be selected in the model tree. The toolbar enables Delete empty assembly only when the selected group is empty; deletion is undoable through the existing scene history.
- Added unit tests for successful deletion, non-empty/non-assembly/unknown targets and relationship safety. Browser E2E covers create → reparent → undo → delete empty group → undo deletion → undo creation.
- Branch: `codex/assembly-delete-undo`, stacked on PR #38. CI pending.


### 2026-12-25 — Codex — Nested assembly reparenting

- Generalized the manufacturing reparent control to move either a selected part or a selected assembly node to another assembly or top level.
- The existing scene command rejects self/ancestor cycles; moving an assembly preserves its descendants as a subtree. Undo restores the prior hierarchy.
- Browser E2E now covers moving a subassembly beneath another assembly and undoing that move, in addition to part reparenting and empty-assembly deletion.
- Branch: `codex/assembly-node-reparent`, stacked on PR #39. CI pending.
- Constraints and mechanical mates are still not implemented; this feature changes only the assembly tree structure.

- Reparenting preserves world-space transforms through parent matrix conversion and rejects shear-producing cases; it also synchronizes `parentId` with canonical `contains` relationships. Assembly create/delete and moving whole subassemblies are included, with Undo.


### Hierarchy-aware manufacturing BOM export — 25 December 2026
- Added a draft CSV BOM built from canonical part and fastener entities, including part number, component, quantity, material, full assembly hierarchy path, part-number evidence and source entity IDs.
- Repeated part numbers are grouped only when component name and material match. Components without part numbers remain separate rows so missing identifiers stay visible.
- Missing part numbers/materials are counted in the export status. CSV cells are quoted and formula-like values are neutralized for spreadsheet safety.
- No cost, supplier, certification or engineering approval is inferred. Unit tests and browser download E2E added; CI pending.


### Evidence-aware part metadata editor — 25 December 2026
- Added undoable inspector editing for part number and physical material. Values are stored in canonical `attributes` and included in BOM export; visual preview material remains separate.
- Part-number and material evidence statuses are tracked independently (`observed`, `inferred`, `ai_suggested`, `unknown`, or `measured`). Measured status requires a linked source asset for that field.
- BOM CSV now includes separate part-number and material evidence columns. Grouped rows report `mixed` when provenance differs.
- User-entered or linked evidence is not independently verified by Holo Studio. Browser E2E edits a component, downloads the BOM and checks the CSV contents. CI pending.

### Fastener metadata in the manufacturing inspector — 25 December 2026
- Fasteners are selectable in the assembly tree and use the same undoable part-number / physical-material metadata inspector as parts.
- The renderer's legacy part list remains limited to geometric `part` entities; selecting a fastener does not incorrectly treat it as a legacy pen primitive.
- Fastener metadata is included by the canonical manufacturing BOM workflow. Validate with a fastener-containing assembly before relying on production BOMs.

### Embedded manufacturing source documents — 25 December 2026
- The part/fastener metadata inspector can attach a source document to the canonical scene, link it independently to part-number and/or physical-material evidence, and retrieve the embedded original.
- Supported local file types: PDF, PNG/JPEG/WebP, UTF-8 text/CSV/JSON, STEP and DXF. Each file is limited to 2 MB, with a 4 MB total embedded-data cap per scene; content is embedded as base64 in the scene document and SHA-256 is recorded.
- Basic signatures/format checks are applied to PDF and image files; JSON, STEP and DXF text formats receive structural checks. This is not malware scanning, document authenticity verification or engineering approval.
- Attachments stay in the browser and exported scene; no server upload is performed. The browser regression test verifies the embedded bytes survive scene export and that the linked evidence state is retained.

- Scene-embedded source documents are limited to 4 MB total per scene (in addition to the 2 MB per-file cap) to protect scene load/export size.

- Unreferenced source documents can be removed from the scene with Undo support. Removal is blocked while any part, material or relationship evidence still references the document; unlink and save evidence first.

### Component inspection notes — 25 December 2026
- Parts and fasteners support undoable inspection notes with information, warning and critical severity, plus open/resolved status.
- Notes are linked to exactly one target component in the canonical scene and are validated on scene import. They are excluded from the physical assembly tree and displayed in the selected component inspector.
- Notes are collaboration/inspection records only; they do not certify safety, fit or regulatory compliance.

- Inspection notes can be exported as a separate CSV report containing component ID/name, hierarchy path, part number/material, severity, status, timestamp and note text. Spreadsheet formula-like values are neutralized; this report is distinct from the manufacturing BOM.


## Hosted preview and local AI

A Render-ready browser preview is configured in [docs/deployment.md](docs/deployment.md). Render hosts the browser UI; Ollama inference remains on the user's computer through the local companion at 127.0.0.1:8000. This avoids sending prompts, design images or generated geometry to a cloud AI provider.

The workspace supports text-based parametric drafting and conversational revision, plus local vision-based image-to-3D concept drafting from PNG/JPEG/WebP sketches or technical drawings. Floor-plan room suggestions remain a separate workflow. All generated geometry is approximate, uses simple primitives, and requires review and independent measurement. The preview is not production CAD or manufacturing approval.


Conversational refinement retains up to six accepted user/assistant exchanges. Only accepted proposals enter the context; discarded proposals do not alter the scene or conversation history. A manual primitive editor supports box, cylinder, frustum and sphere creation with materials, color, millimetre dimensions, positioning, assembly parenting, deletion and undo.


### 2026-12-25 — ChatGPT/Codex, automated release candidate

- Added manual primitive creation/deletion, accepted conversational refinement history, mechanical image-to-3D, calibrated unit conversion, validated floor-plan room proposals, local companion security and Render static-preview hosting.
- Automated verification on commit 16a235d passed: npm tests, TypeScript/Vite production build, Docker build, schema JSON validation, Python service/preview tests, smoke-script syntax check and browser end-to-end test.
- Remaining external gates: run scripts/verify_local_ai.py against real Ollama models on the target laptop and create/verify the Render service. These require the user's machine and Render account.

### Typed fastener specifications — 25 December 2026
- Fastener entities have a dedicated inspector for standard (allowlisted ISO/DIN/ASME values), thread designation, nominal diameter and length in mm, grade/property class, and finish/coating.
- Specification provenance is tracked separately from part-number/material evidence. A measured fastener specification requires at least one linked source document.
- Manufacturing BOM CSV exports the typed fields and linked specification-source names. Fasteners with different specifications are never grouped into one BOM row, even when part number, component name and material match.
- These are user-declared metadata fields, not CAD thread geometry or certification. Holo Studio does not infer standard, thread, grade or finish from a mesh.

### Manufacturing BOM revision comparison — 25 December 2026
- The workspace can export a CSV diff between the current scene and the immediately previous undoable scene revision.
- Comparison is component-ID based, so adding a duplicate component does not falsely mark every existing grouped BOM member as modified. Added, removed and modified part/fastener records show before/after part number, material, hierarchy, evidence, linked sources and typed fastener specification.
- The export is a review aid, not a formal engineering change order. It compares the two current snapshots and does not yet provide approval/sign-off workflow or multi-revision history browsing.

### Component and nested assembly BOM quantities — 25 December 2026
- Parts/fasteners can store a whole-number quantity per modeled component; assemblies can store a whole-number instance multiplier. Both are undoable and bounded to 1–1,000,000.
- BOM quantity is calculated as component quantity × every ancestor assembly multiplier. Nested multipliers, grouped rows and total summaries are checked for safe-integer overflow.
- The BOM revision diff reports effective quantity changes, including when an assembly multiplier changes for all descendants.

### Inspection note triage — 25 December 2026
- Component-linked inspection notes can be filtered by severity and open/resolved status. Combined filters are view-only and show the number of matching records.
- Existing notes can be edited in place for text and severity, with save/cancel; status resolution remains a separate action. Edits are undoable scene revisions and preserve the component reference and original creation time.

- The assembly tree also shows non-default per-component and assembly quantities inline (for example, `housing ×3` or `Drive assembly ×2`) so the visual hierarchy reflects BOM counts.
