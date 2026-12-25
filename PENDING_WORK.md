# Holo Studio — Pending Work and Near-Term Roadmap

**Prepared:** 22 December 2026  
**Status:** Provisional plan for founder/Claude review.  
**Planning window:** 22 December 2026 – 4 January 2027 (14 days).  
**Constraint:** Intensive founder-led building is planned after JEE Advanced, around May 2027. This is preparatory engineering, documentation, review and test planning. Do not assume the founder can run extensive local or hardware tests now.

## Priorities

- P0 — Protect the project: private repository, secrets, licences, data provenance and preserved history.
- P1 — Establish a coherent technical foundation: audit existing scaffold and Claude prototype; define scene data and integration plan.
- P2 — Prove core interaction: assembly hierarchy, selection, explode/reassemble, gesture fallback and performance instrumentation.
- P3 — Establish safe AI geometry workflow: provider adapter, schema, preview/accept/undo, validation and evaluation.
- P4 — Advance the real-estate track as a major application alongside manufacturing R&D: full-colour reconstruction from plans/photos/scans, evidence registration, semantic property geometry, collision-aware first-person navigation and measurable reconstruction benchmarks.
- P5 — Prepare business validation: identify manufacturing workflows and interview questions; do not mistake a demo for product-market fit.

## 14-day plan

### Day 1 — Repository and source-of-truth audit
**Owner:** ChatGPT/Codex; Claude review pending.  
**Work:** Inventory root files, React/Vite scaffold, standalone dashboard, server, training scripts, datasets, model weights, examples, tests and decisions. Compare overlapping implementations. Check branches/PRs, private visibility, ignore rules, secrets and large-file policy. Record archive files not present in Git.  
**Deliverables:** docs/REPOSITORY_AUDIT.md, file inventory, branch/PR status and risk list.  
**Acceptance:** Every major source component is accounted for; no file is described as uploaded unless verified; no secrets committed.

### Day 2 — Product requirements and user workflows
**Owner:** ChatGPT/Codex; founder input when available.  
**Work:** Define manufacturing workflows: inspect assembly, isolate component, understand fit/sequence, annotate, propose a design change and export for specialist validation. Keep real-estate walkthrough as a separate secondary workflow. Identify roles, inputs, outputs, accuracy needs and failure consequences.  
**Deliverables:** docs/USER_WORKFLOWS.md and acceptance checklist.  
**Acceptance:** At least three manufacturing workflows and one real-estate workflow have actor, steps, inputs, outputs, risks and success measures.

### Day 3 — Architecture and integration decision
**Owner:** ChatGPT/Codex proposes; Claude reviews.  
**Work:** Inspect React/Vite scaffold and standalone Three.js dashboard. Compare retain/port/embed options for renderer, gesture tracking and UI. Define boundaries for UI, scene core, renderer, input, geometry, AI adapter, validation and file I/O. Decide prototype-only versus product code.  
**Deliverables:** docs/ARCHITECTURE.md, component diagram and architecture decision record.  
**Acceptance:** No destructive rewrite; each component has one responsibility and explicit data contracts; decision includes trade-offs and migration steps.

### Day 4 — Canonical scene schema
**Owner:** ChatGPT/Codex.  
**Work:** Define stable IDs, units, coordinate conventions, transforms, object/part hierarchy, geometry references, materials, provenance, dimensions and metadata. Define schema versioning and migration. Separate selection state and assembly relationships from renderer objects.  
**Deliverables:** docs/SCENE_SCHEMA.md, versioned JSON schema and valid/invalid fixtures.  
**Acceptance:** A sample pen assembly is represented without renderer-specific fields; malformed IDs, units, transforms and dimensions are rejected; schema version is explicit.

### Day 5 — Geometry and assembly operations
**Owner:** ChatGPT/Codex.  
**Work:** Specify deterministic explode/reassemble transforms preserving original transforms. Specify selection/highlighting and hierarchy mapping. Review the floor-plan geometry validator and expand tests for finite numbers, bounds, overlap, malformed hierarchy and unsupported units.  
**Deliverables:** geometry/assembly module plan or implementation, unit tests and docs/GEOMETRY_VALIDATION.md.  
**Acceptance:** Repeated explode/reassemble returns to original transforms within tolerance; invalid geometry is rejected with actionable messages; dimensions are never silently changed.

### Day 6 — Gesture interaction design
**Owner:** ChatGPT/Codex; Claude review.  
**Work:** Define small low-hand gestures and state machine: idle, hover/point, select, explode/reassemble and tracking-lost. Define confidence thresholds, smoothing, debounce, calibration and cooldown. Preserve mouse/keyboard/touch alternatives. Specify camera permission, visible active indicator, stop control and no-recording default.  
**Deliverables:** docs/GESTURE_SPEC.md and gesture-state test cases.  
**Acceptance:** Every gesture has clear start/stop/feedback and fallback; tracking loss and accidental activation have safe behaviour; camera frames are not stored/transmitted by default.

### Day 7 — Performance baseline
**Owner:** ChatGPT/Codex.  
**Work:** Add lightweight instrumentation for frame time/FPS, gesture latency, scene object count and model load time. Identify CPU bottlenecks. Define scenarios for low camera resolution, one hand and simple geometry. Document repeatable founder-laptop benchmarks for later.  
**Deliverables:** docs/PERFORMANCE_PLAN.md and instrumentation proposal/implementation.  
**Acceptance:** Metrics and scenarios are reproducible; measured results are separated from estimates; tracking slowdown has a graceful fallback.

### Day 8 — AI provider adapter and security design
**Owner:** ChatGPT/Codex proposes; Claude reviews.  
**Work:** Define provider-neutral interface for text/image-to-scene and edit proposals. Compare free/low-cost models only after checking availability, terms, rate limits, commercial rights and retention. Specify local secret handling, server-side calls, timeout/rate-limit behaviour and untrusted-input handling.  
**Deliverables:** docs/AI_INTEGRATION.md, provider evaluation matrix and threat checklist.  
**Acceptance:** Provider changes do not alter scene schema/UI; no key is committed; external data flow is explicit and approval-gated.

### Day 9 — AI preview, acceptance and undo
**Owner:** ChatGPT/Codex.  
**Work:** Define constrained edit operations rather than unrestricted scene rewrites. Define preview/diff, accept/reject, undo and audit metadata. Validate schema and geometry before application. Define responses to missing dimensions and ambiguous requests.  
**Deliverables:** docs/AI_EDIT_WORKFLOW.md, operation schema and tests/fixtures.  
**Acceptance:** Proposals cannot alter saved state before acceptance; rejection leaves scene unchanged; accepted edit is undoable; malformed output is rejected safely.

### Day 10 — AI quality evaluation
**Owner:** ChatGPT/Codex; Claude review.  
**Work:** Define benchmark cases for simple assemblies and part additions. Score schema validity, dimensional error, topology/fit plausibility, completeness, edit correctness, latency and cost. Separate training, validation and held-out data. Define human review and provenance capture.  
**Deliverables:** docs/AI_EVALUATION.md and labelled evaluation template.  
**Acceptance:** Metrics are precisely defined; data splits avoid leakage; 50–75% draft accuracy remains a hypothesis until measured.

### Day 11 — Import/export and interoperability
**Owner:** ChatGPT/Codex.  
**Work:** Inventory GLB/glTF, OBJ, STL and floor-plan JSON handling. Define format support, units, axes, textures and error messages. Define export hand-off to Blender/CAD/CAE; do not claim simulation is built into Holo Studio.  
**Deliverables:** docs/IMPORT_EXPORT_MATRIX.md, fixtures and gap list.  
**Acceptance:** Each format is labelled working/partial/planned with limitations and a round-trip test plan.

### Day 12 — Real-estate secondary track
**Owner:** ChatGPT/Codex.  
**Work:** Audit ResPlan and other plan datasets for source, licence, attribution, format and commercial-use terms. Define held-out floor-plan benchmark with known dimensions. Specify scale, orientation, wall thickness, doors/windows and uncertainty. Keep builder sales-office walkthrough hypothesis documented without displacing manufacturing-first priorities.  
**Deliverables:** docs/FLOORPLAN_DATA_AUDIT.md, benchmark plan and provenance table.  
**Acceptance:** Rights are recorded before training/commercial use; benchmark measures geometry against ground truth.

### Day 13 — Safety, privacy and threat review
**Owner:** ChatGPT/Codex; Claude review.  
**Work:** Review camera permission/frame handling, external API calls, imports, archive extraction, HTML/SVG parsing, path traversal, dependencies and secrets. Define local-first defaults and controls. Review gesture ergonomics and separate visualization from engineering validation.  
**Deliverables:** docs/SECURITY_AND_SAFETY_REVIEW.md and remediation backlog.  
**Acceptance:** High-risk issues have severity, mitigation, owner and status; no unapproved data flow or machine-control path exists.

### Day 14 — Consolidation and Claude review
**Owner:** ChatGPT/Codex prepares; Claude reviews; Prajwal decides.  
**Work:** Reconcile documents and architecture proposals with Claude's build and project notes. Run available tests and list environment-dependent tests that cannot run. Update status, README history and backlog. Ask Claude to review rules, aim, pending work and architecture.  
**Deliverables:** reviewed PR, test report, updated status and next 2–4 week plan.  
**Acceptance:** No silent priority reversal; disagreements are logged; milestones have acceptance criteria; no test is claimed passed without evidence.

## Cross-cutting work throughout

- Preserve all previous ideas and decisions; append dated corrections instead of deleting history.
- Keep the repository private and scan for secrets before each PR.
- Verify dataset, model, font, CAD asset and dependency licences before use.
- Keep the app monitor-first, low-cost and usable without camera tracking.
- Keep manufacturing R&D primary and real estate secondary.
- Maintain a list of decisions requiring Prajwal's approval.
- Do not start paid services, hardware purchases, public releases or new external data transfers without approval.

## Backlog after this 14-day window

1. Complete the integrated manufacturing assembly vertical slice.
2. Select a manufacturing pilot workflow and interview potential users.
3. Build representative import/export tests with licensable CAD assets.
4. Implement robust geometry validation and undoable AI edits.
5. Benchmark gesture performance on the founder's laptop when available.
6. Evaluate local and hosted AI models using the same benchmark and privacy criteria.
7. Build a verified real-estate flat benchmark as the secondary track.
8. Test a standing-in-place walkthrough only after scale/geometry accuracy is measurable.
9. Assess optional low-cost camera/display hardware only after the software workflow demonstrates value.

## Completion reporting

When done, record commit/PR, test command, result, environment, evidence, limitations and follow-up. Move tasks to a dated completed section; do not erase task history. If blocked, state the missing dependency and the next action required to unblock it.


## Additional real-estate walkthrough workstream — founder requirement captured 22 December 2026

The detailed specification is in [docs/REAL_ESTATE_WALKTHROUGH_SPEC.md](docs/REAL_ESTATE_WALKTHROUGH_SPEC.md). This workstream does not change the current manufacturing-first company priority. It defines the quality bar for the secondary real-estate vertical and must be considered in the shared scene architecture.

### R-E1 — Audit the imported real-estate prototype against the requirement
- Inspect the standalone dashboard's existing flat mode, realistic materials, walk-inside mode, room movement, furniture and quality settings.
- Record exactly which capabilities exist in code, which are demo-only, which depend on sample data and which remain untested.
- Compare the existing plan JSON and server response with the semantic scene requirements: polygon rooms, wall segments, openings, vertical dimensions, materials, provenance and multiple floors.
- Deliverable: docs/REAL_ESTATE_PROTOTYPE_AUDIT.md.
- Acceptance: every claim is linked to a file/function and labelled implemented/partial/planned/untested; no claim is based only on the archived README.

### R-E2 — Define the shared property scene representation
- Define stable IDs and schema for floors, rooms, polygon boundaries, walls, openings, doors, windows, stairs, surfaces, furniture, materials, cameras/waypoints and source evidence.
- Preserve units, coordinate frame, source links, measured/inferred/suggested labels and attribute-level uncertainty.
- Keep structural geometry independent from colour/material/furnishing so appearance changes do not alter measured layout.
- Deliverable: docs/PROPERTY_SCENE_SCHEMA.md plus valid/invalid fixtures.
- Acceptance: a multi-room flat and one manufacturing assembly can both be represented by the shared scene core without renderer-specific data.

### R-E3 — Specify the first-person navigation controller
- Define camera height, look controls, acceleration, collision capsule, floor detection, doorway traversal, stair handling, walkable regions, reset and exit-to-editor.
- Include keyboard/mouse as the reliable baseline; touch and gestures are optional additions, not blockers.
- Include motion-comfort settings and ensure the user can stop or return to the editor immediately.
- Deliverable: docs/FIRST_PERSON_NAVIGATION_SPEC.md and route test cases.
- Acceptance: every intended room is reachable in the reference flat; solid walls block movement; door openings remain traversable; unsupported stairs/floors are visibly marked.

### R-E4 — Define image/scan reconstruction evidence pipeline
- Separate floor-plan parsing, OCR/dimension extraction, photo understanding, scan processing, registration/alignment and geometry generation.
- Document which input combinations can establish scale, appearance, vertical dimensions and unseen surfaces.
- Preserve original uploads, hashes and provenance; do not transmit customer property data to hosted providers without explicit consent.
- Deliverable: docs/PROPERTY_RECONSTRUCTION_PIPELINE.md.
- Acceptance: each generated attribute records its evidence source or is labelled inferred/AI-suggested/unknown; conflicting inputs trigger review rather than silent stretching.

### R-E5 — Full-colour rendering and furnishing quality gate
- Specify PBR materials, texture handling, lighting/shadows, reflection budget, furniture assets, colour changes and quality presets.
- Keep furnishing optional and distinguish AI suggestions from fixtures included in the property.
- Deliverable: rendering benchmark and material asset/licence inventory.
- Acceptance: reference rooms preserve intended colours/material assignments at the chosen quality preset; the scene remains navigable on the target laptop.

### R-E6 — Benchmark and pilot readiness
- Select a permitted sample property with a floor plan, known dimensions and reference photos/scans.
- Define geometry, appearance, navigation, performance and preparation-time metrics with held-out test inputs.
- Test with a small number of consenting sales staff/buyers only after privacy, data deletion and disclosure controls are ready.
- Deliverable: docs/REAL_ESTATE_EVALUATION_PLAN.md.
- Acceptance: reports separate measured geometry accuracy from visual quality; no survey/buildability claims; walkthrough route and frame-rate tests are reproducible.

### Suggested sequence after the current architecture audit
1. Prototype audit and property schema.
2. Deterministic, manually authored reference flat with full-colour first-person navigation.
3. Floor-plan-to-geometry draft with known-dimension benchmark.
4. Photo-assisted material/appearance reconstruction.
5. Scan registration and reconstruction.
6. Builder sales-office workflow and user evaluation.

Do not start by training a bespoke model or promising one-click photorealistic reconstruction. First prove the geometry, navigation, evidence and validation pipeline on a controlled reference property.


### Prototype audit finding — important scope correction
The source audit is recorded in [docs/REAL_ESTATE_PROTOTYPE_AUDIT.md](docs/REAL_ESTATE_PROTOTYPE_AUDIT.md). The current dashboard's “Walk inside” mode moves the camera between room-centre viewpoints; it does not provide continuous first-person walking or collision. The current server accepts a single blueprint image for its blueprint route, and the plan schema is axis-aligned rectangles. Do not count these as satisfying multi-input reconstruction or first-person navigation. The existing guided tour should be preserved as a separate mode if useful.


### Additional engineering design deliverables — 22 December 2026

- Added [docs/FIRST_PERSON_NAVIGATION_SPEC.md](docs/FIRST_PERSON_NAVIGATION_SPEC.md): continuous velocity-based first-person movement, collision geometry derived from semantic walls/openings, room reachability, comfort controls, performance targets and deterministic route tests.
- Added [docs/PROPERTY_RECONSTRUCTION_PIPELINE.md](docs/PROPERTY_RECONSTRUCTION_PIPELINE.md): secure input intake, plan/photo/scan understanding, registration, semantic geometry, full-colour PBR appearance, furnishing provenance, evidence tracking, validation, privacy and benchmark design.
- These are design contracts, not implemented features. The current imported dashboard still only has a guided room-view mode; no continuous collision-aware controller or complete multi-input colour reconstruction was verified.
- Recommended proof sequence: manually authored full-colour reference flat → tested continuous first-person navigation → dimensioned floor-plan reconstruction → photo-assisted appearance → scan registration.
- Keep this work in documentation/architecture preparation until the founder's previously stated post-JEE Advanced build window, unless the founder explicitly changes that timing.


## Work completed / in progress — 22 December 2026 (ChatGPT independent preparation)

This section records progress against the 14-day plan. “Document drafted” does not mean implementation or acceptance tests have passed.

| Roadmap day | Work item | Status | Evidence / remaining gate |
|---|---|---|---|
| Day 1 | Repository and source-of-truth audit | PARTIAL | [docs/REPOSITORY_AUDIT.md](docs/REPOSITORY_AUDIT.md) records inspected source paths and risks. Full local tree, secret scan, licence scan and clean CI run remain. |
| Day 2 | Product workflows | DOCUMENTED | [docs/USER_WORKFLOWS.md](docs/USER_WORKFLOWS.md) defines three manufacturing workflows and one real-estate workflow with acceptance criteria. Founder must select first manufacturing pilot. |
| Day 3 | Architecture and integration decision | PROPOSED | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) recommends React/Vite as the primary shell while preserving Claude's dashboard as reference. Claude/founder approval and ADR remain. |
| Day 4 | Canonical scene schema | DRAFTED | [docs/SCENE_SCHEMA.md](docs/SCENE_SCHEMA.md) defines shared entity/provenance concepts. Formal JSON Schema, runtime validators, fixtures and coordinate/ID decisions remain. |
| Day 5 | Geometry and assembly operations | PARTIAL | Existing pen scene operations inspected; AI edit contract in [docs/AI_EDIT_WORKFLOW.md](docs/AI_EDIT_WORKFLOW.md). Deterministic assembly module and expanded tests remain. |
| Day 6 | Gesture interaction design | DOCUMENTED | [docs/GESTURE_SPEC.md](docs/GESTURE_SPEC.md) defines optional low-hand state machine, privacy, fallback and tests. Thresholds and live device tests remain. |
| Day 7 | Performance baseline | PLANNED | [docs/PERFORMANCE_PLAN.md](docs/PERFORMANCE_PLAN.md) defines repeatable metrics/scenarios. Instrumentation and founder-laptop measurements remain. |
| Day 8 | AI provider adapter and security | DOCUMENTED | [docs/AI_INTEGRATION.md](docs/AI_INTEGRATION.md) and [docs/SECURITY_AND_SAFETY_REVIEW.md](docs/SECURITY_AND_SAFETY_REVIEW.md). Provider comparison and implementation remain. |
| Day 9 | AI preview, acceptance and undo | SPECIFIED | [docs/AI_EDIT_WORKFLOW.md](docs/AI_EDIT_WORKFLOW.md). Operation schema, UI and executable tests remain. |
| Day 10 | AI quality evaluation | DOCUMENTED | [docs/AI_EVALUATION.md](docs/AI_EVALUATION.md). Rights-cleared benchmark and actual model measurements remain. |
| Day 11 | Import/export interoperability | DOCUMENTED | [docs/IMPORT_EXPORT_MATRIX.md](docs/IMPORT_EXPORT_MATRIX.md). Implementations and round-trip fixtures remain. |
| Day 12 | Real-estate data audit | INITIAL REGISTER | [docs/FLOORPLAN_DATA_AUDIT.md](docs/FLOORPLAN_DATA_AUDIT.md). Dataset source/licence verification and benchmark remain. |
| Day 13 | Safety and threat review | INITIAL REVIEW | [docs/SECURITY_AND_SAFETY_REVIEW.md](docs/SECURITY_AND_SAFETY_REVIEW.md). Local scans, dependency review and runtime tests remain. |
| Day 14 | Consolidation and independent review | NOT COMPLETE | Claude review and founder decisions are pending. |

### Current next actions
1. Produce formal JSON Schema and valid/invalid scene fixtures from the conceptual scene draft.
2. Implement and test deterministic assembly transforms and selection/undo operations in the existing React scene core.
3. Add CI checks for reproducible npm install, Python tests and secret/dependency scanning where safe.
4. Resolve the PR stack and branch integration only after review; do not force merge.
5. Keep hardware-dependent tests explicitly blocked until the target machine is available.

### Scope and integrity note
This work has advanced documentation and design across more than one week's roadmap, but it has not completed the 14-day plan. Several roadmap items are intentionally marked partial/documented because code, legal review, provider evaluation or target-device evidence is still missing. Do not change them to complete without that evidence.


### 22 December 2026 — Scene schema and assembly operation implementation update

- Added draft JSON Schema: schemas/scene-0.1.0.schema.json, including entities, relationships, assets, materials, transforms, provenance and revision metadata.
- Added valid/invalid JSON fixtures and src/domain/scene/validateScene.mjs. The validator checks IDs/references, finite transforms, normalized quaternions, materials/assets, parent hierarchy cycles and provenance references.
- Added tests/scene-schema.test.mjs for valid/invalid fixtures and key invariants. These tests have not yet been confirmed by a completed CI run.
- Added src/domain/assembly/explodeTransforms.mjs and tests/assembly-explode.test.mjs. Explode offsets are calculated from original child transforms on each call; the source scene is not mutated, and reassembly returns original positions.
- Updated CI to use npm ci and check that the schema file is valid JSON. A CI run started for an earlier branch commit; the latest workflow result must be checked before claiming the new tests passed.
- Day 4 is now IMPLEMENTED AS A DRAFT with automated tests pending; Day 5 has a first pure transform utility with tests pending. These do not complete domain geometry validation or a full assembly UI.


### CI verification update — 22 December 2026

- GitHub Actions Verify run #85 completed successfully for commit bdd236e5c5afed64fac6b9622ec7d2a6bed7d7d6.
- Verified steps: npm ci, npm test (including the new scene-schema and assembly-explode tests), npm run build, JSON syntax check for schemas/scene-0.1.0.schema.json, and Python unittest discovery under service/.
- An earlier run #84 failed because the schema JSON check used PowerShell redirection on the Ubuntu runner. Corrected it to Bash redirection; run #85 passed. This failure/fix is preserved as project history.
- The later documentation-only head commit had another CI run in progress at the time of this update; the successful run #85 verifies the code/test/CI changes present at its commit. Do not infer that every later documentation commit has finished CI until its run completes.
- Day 4: draft schema, runtime validator, fixtures and tests are implemented and passed CI. Still requires review and deeper domain-specific validation.
- Day 5: initial deterministic assembly explode/reassemble transform helper and tests are implemented and passed CI. Still not integrated into the React UI or a full assembly hierarchy/constraint system.


### 22 December 2026 — Legacy scene migration bridge

- Added src/domain/scene/convertLegacyParts.mjs to convert the existing pen part array into the canonical scene representation. It creates an assembly root, part entities, colour material records and containment relationships, and labels inherited dimensions as illustrative rather than measured.
- Added tests/scene-migration.test.mjs for valid conversion, source immutability, invalid input rejection and scene ID validation.
- This is a migration adapter only; the React viewport still renders the legacy part array and has not yet been migrated to canonical scene state.
- GitHub Actions run #98 was queued for the new adapter/tests when last checked; do not claim the new tests passed until that run completes.


### CI verification and repository hardening — 22 December 2026

- GitHub Actions Verify run #98 completed successfully for commit 3073b4f01d7334544be2893dbff81270a157e8f8. Passed npm ci, npm test (including scene-schema, assembly-explode and legacy migration tests), npm run build, JSON schema syntax check and Python service unit tests.
- Expanded .gitignore to exclude .env files (while allowing .env.example), local secrets, uploads, user-data and local-data directories, keys/certificates and common local artifacts. This is preventive hygiene, not proof that Git history is free of secrets; a complete secret scan is still required.
- Corrected RULES_AND_REGULATIONS.md status to say it is a working draft pending founder and Claude review, rather than implying founder approval had already happened.
- Day 4 and the initial Day 5 code slice now have a passing CI run. Day 1 remains partial, Day 3 remains a proposal, Day 6 is documented but not integrated, and Day 7 still needs instrumentation and founder-device measurements.
- Day 13 remains an initial threat review only; no dependency audit, secret scan or penetration test has been performed.


### 22 December 2026 — Recursive inventory, performance utility and branch correction

- Fetched a recursive Git tree for the working branch at commit b772b5bbb3ca47054ffa7061c07d8770f54b1166; 56 tracked blobs were present. Updated docs/REPOSITORY_AUDIT.md with the major directories and the confirmed absence of archive-only datasets/model files from the tracked tree.
- Added src/performance/frameMetrics.mjs and tests/performance-metrics.test.mjs. The pure utility calculates rolling frame-time samples, estimated FPS and P50/P95/P99. It is not yet integrated into the renderer or used for target-laptop measurements.
- Operational correction: six specification files (GESTURE_SPEC, PERFORMANCE_PLAN, AI_INTEGRATION, AI_EDIT_WORKFLOW, AI_EVALUATION and IMPORT_EXPORT_MATRIX) were accidentally created on default branch main because a group of GitHub file-create calls omitted the branch parameter. This was a ChatGPT error. Exact contents have been copied to this review branch. PR #3 proposes removing only those six unreviewed files from main; it is open and unmerged. No other main-branch cleanup was attempted.
- Day 1 has a recursive tracked-tree inventory but remains partial because no local secret scan, full binary/licence audit or local runtime inspection was performed. Day 7 has a testable metrics utility but no renderer integration or hardware benchmark.


### Performance utility CI result — 22 December 2026

GitHub Actions Verify run #115 completed successfully for commit b772b5bbb3ca47054ffa7061c07d8770f54b1166. It passed npm ci, npm test (including the frame-metrics tests), npm run build, scene schema JSON syntax validation and Python service tests. This verifies the code at that commit. Later documentation-only changes and branch-copy commits have their own CI status; check the latest PR head before release.


## First-week checkpoint — 22 December 2026

The first seven roadmap days have substantial preparatory work, but the week is not fully complete. Current status:

| Day | Outcome | Status |
|---|---|---|
| 1 Repository audit | Recursive 62-file working-branch inventory, selected source audit, PR/branch status, private visibility check and ignore-rule hardening | PARTIAL — no local archive extraction, secret-history scan, dependency audit or full licence scan |
| 2 User workflows | Three manufacturing workflows and one property workflow with acceptance criteria | DOCUMENTED — first manufacturing pilot still needs founder selection |
| 3 Architecture | Modular architecture and React-primary recommendation while preserving imported dashboard | PROPOSED — founder/Claude decision and ADR approval pending |
| 4 Scene schema | JSON Schema draft, runtime validator, valid/invalid fixtures and CI tests | INITIAL IMPLEMENTATION — not production-stable; deeper domain validation and review remain |
| 5 Geometry/assembly | Deterministic explode/reassemble helper, migration adapter and tests | INITIAL IMPLEMENTATION — not integrated into UI; assembly constraints and geometry checks remain |
| 6 Gestures | Existing pinch mapper inspected; low-hand interaction state machine, privacy and ergonomics specified | PARTIAL — camera pipeline and command integration not built |
| 7 Performance | Rolling frame-time metrics utility, tests and live viewport FPS/P95 overlay | PARTIAL — CI pending for overlay commit; no founder-laptop benchmark or gesture latency measurement |

### Remaining work to close week one
1. Verify the live performance overlay build/test run on the current PR head.
2. Add a formal architecture decision record after founder/Claude review; preserve both implementations until then.
3. Expand schema tests for unit conversion, material/asset provenance, revision references and malformed property/assembly topology.
4. Integrate canonical scene state into the pen viewport behind a tested migration path.
5. Decide the first manufacturing pilot and supported import format with the founder.
6. Complete a local secret/dependency/licence scan when a local checkout and archive are available.
7. Add a real browser interaction test when Playwright's browser runtime is available.

The roadmap remains at least 14 days long. Do not declare week one complete until the remaining acceptance gates above are evidenced or explicitly accepted as blocked by the founder.


### Performance overlay CI result — 22 December 2026

GitHub Actions Verify run #146 completed successfully for commit b508cf2abed52482a06a6d6a991211cb8d687a9e. It passed npm ci, npm test, npm run build, scene schema JSON syntax validation and Python service tests. This verifies the performance overlay and current application code at that commit. It does not constitute a benchmark on the founder's laptop.


### Canonical scene and live diagnostics integration — 22 December 2026

- The React pen workspace now derives a canonical scene from the current legacy part state using convertLegacyPartsToScene and displays schema version/entity count with validation status. This is a migration bridge: legacy parts remain the UI state; the canonical model is derived, not yet persisted or used for rendering.
- The viewport now shows live FPS and rolling P95 frame time. GitHub Actions run #159 passed for commit a74f8dd78c3fe55c982276e9c3f5569c51415bef, including npm ci, npm test, npm run build, schema JSON syntax validation and Python tests.
- Expanded scene schema tests for material and geometry asset references, material bounds and revision-parent references in commit d213ec31529a4f8d702409b229baad29c94556c4. A CI result for that latest test expansion is not yet confirmed.
- Remaining: canonical scene should eventually become the actual application state, with save/load and migration versioning; current display is only a validated derived representation.


### Expanded scene validation CI result — 22 December 2026

GitHub Actions Verify run #161 passed for commit d213ec31529a4f8d702409b229baad29c94556c4. It includes the added material/geometry asset reference, material-range and revision-parent tests, plus npm ci, npm test, npm run build, schema JSON syntax validation and Python service tests. This verifies the code at that commit; later documentation-only updates are separate.


### Canonical scene state migration — 22 December 2026

- Refactored src/main.tsx so the React pen workspace now stores canonical scene documents in its undo history, renders part entities/materials from that scene and uses stable entity IDs for selection.
- Added src/domain/scene/commands.mjs with an immutable, allowlisted entity.translate command. It validates the source and result scene; the previous revision remains unchanged for undo.
- Added tests/scene-commands.test.mjs for immutable updates, valid translation, unknown entity, malformed delta and unsupported command rejection.
- Explode/assemble uses derived transforms only; it does not mutate the canonical source scene. The local deterministic draft service remains the source of legacy part arrays, converted at the import boundary.
- GitHub Actions run #177 was queued for this UI/state refactor and command tests when last checked. Do not claim this integration passed until the run completes.
- Remaining: browser manual testing, persistence/save-load, general geometry import, richer geometry/domain validation and real-estate property entity rendering.


### Architecture ADR and gesture mapper hardening — 22 December 2026

- Added docs/decisions/ADR-0001-primary-frontend.md. It compares React/Vite primary shell, standalone dashboard primary and dual-app options; recommends React/Vite while preserving claude-build as a reference. Status is PROPOSED and requires founder/Claude approval.
- Hardened src/gestures.mjs: thresholds must be finite and correctly ordered; tracking loss and invalid landmark coordinates reset pinch state. Added tests for tracking loss, invalid coordinates and invalid thresholds.
- GitHub Actions run #185 passed for commit 02e5d19ba02e6676fa7996b40005d35b92a9322c, verifying the canonical-scene UI refactor after its TypeScript material-map fix. The gesture/ADR commit is later; run #190 is queued and must be checked before claiming the new gesture tests pass.
- Day 3 now has a formal proposed ADR but remains awaiting approval. Day 6 has a hardened/tested mapper design but remains without camera inference or UI command integration.


### Gesture mapper and canonical workspace verification — 22 December 2026

- GitHub Actions Verify run #190 passed for commit 23f37d2bfe751256a1992dc6ba2d28bf54a772ba. It ran npm ci, all Node tests (including gesture tracking-loss/threshold tests), npm run build, scene schema JSON syntax validation and Python service tests.
- The canonical pen workspace refactor passed CI run #185 after fixing TypeScript material-map inference. The later full canonical-scene state refactor passed run #190, including the gesture hardening present in that commit.
- Day 6's pinch mapper is now unit-tested for finite thresholds and tracking-loss reset, but camera acquisition, MediaPipe inference and actual gesture-to-command UI integration remain unimplemented.
- ADR-0001 is written but remains proposed pending founder/Claude approval; Day 3 is not approved/closed.


### Latest branch verification — 22 December 2026

GitHub Actions Verify run #202 passed for the current documented review-branch head at commit 6e700acbd3344e8534677462e438eba8552e0e00. It completed npm ci, npm test, npm run build, JSON schema syntax validation and Python service unit tests. The application code at this head includes the canonical-scene workspace and gesture mapper changes already verified in earlier runs; this run also verifies the documentation/ADR/README updates.


### 22 December 2026 — Founder scope clarification and property-domain work

- The pen is only a test subject for shared 3D platform capabilities. Do not prioritize pen-specific features over the complete R&D dashboard.
- Develop the shared workspace and two major application tracks: manufacturing/product R&D and realistic full-colour real-estate reconstruction/walkthrough.
- Added property geometry validator and navigation graph modules with tests and documentation.
- CI run #213 was queued for commit `4d72441b68552092545c50efff4da34beae9b08d`; verify the result.
- Next implementation sequence: (1) robust property wall/room topology and opening validation, (2) continuous collision-aware first-person controller, (3) reference apartment fixture with materials and lighting, (4) workspace-level property mode and source/evidence panel, (5) reconstruction adapter contracts and evaluation harness.
- Do not claim full-colour reconstruction, AI-generated property geometry, collision-safe walkthrough or dashboard completion until implemented and tested.


### R-E3 implementation increment — single-storey controller core
- [x] Implement a pure first-person controller step API over the semantic property model.
- [x] Add yaw/pitch, normalized movement axes, frame-delta guard, room identity and eye-height derivation.
- [x] Add unit tests for traversable doorway, closed door, look bounds, invalid input and diagonal speed.
- [ ] Integrate into a dedicated rendered property viewport and validate pointer-lock/keyboard behaviour in a browser.
- [ ] Add capsule/furniture collision, floor transitions and multi-storey navigation after the single-floor loop is rendered and tested.


### R-E5 implementation increment — renderer-neutral property scene descriptors
- [x] Convert room polygons and material references into floor/ceiling descriptors.
- [x] Split wall solids around openings; represent window glazing and closed doors as semantic panels.
- [x] Carry furniture dimensions and evidence labels into optional render descriptors.
- [x] Validate dimensions/opening bounds and report unresolved material IDs.
- [ ] Triangulate polygons and connect descriptors to a dedicated React Three Fiber property viewport.
- [ ] Add PBR texture assets, lighting/shadow budgets and measured laptop performance tests.


### R&D AI workflow increment — safe proposal boundary
- [x] Define a strict structured proposal envelope and allowlist the first reversible scene edit.
- [x] Generate a draft preview on a cloned scene; do not mutate the active document.
- [x] Require an explicit approval call and reject stale previews.
- [x] Add tests for malicious/unknown fields, unsupported commands, invalid targets and operation limits.
- [ ] Add provider adapter, user-facing visual diff, explicit accept/reject UI and undo-history integration.
- [ ] Expand allowlisted operations only with validation and tests for each operation type.


### Shared R&D workspace and property viewport integration
- [x] Add distinct Manufacturing R&D and Real-estate Studio workspaces.
- [x] Add model hierarchy and selected-component inspector around the shared assembly viewport.
- [x] Render the synthetic property fixture in colour from semantic materials and wall/opening/furniture descriptors.
- [x] Connect keyboard movement and mouse-look to the first-person controller for a single-storey demo.
- [x] Extend scene editing and AI preview to quaternion rotation and positive scale operations.
- [ ] Run browser-level interaction and visual regression tests; profile on founder laptop.
- [ ] Replace synthetic fixture with the upload → evidence extraction → AI proposal → validated property pipeline.


### Real-estate evidence intake increment
- [x] Define typed evidence roles for floor plans, photos and supported 3D scan formats.
- [x] Validate file metadata, safe basenames, SHA-256 representation and configurable count/size limits.
- [x] Detect duplicate IDs and duplicate content hashes without silently deleting user evidence.
- [ ] Implement browser-side byte hashing and signature/MIME sniffing before accepting metadata.
- [ ] Add consent-gated private upload/storage, file deletion and secure parsing for PDFs and 3D scan packages.
- [ ] Connect evidence records to image/scan understanding and geometry reconstruction with attribute-level provenance.


### Real-estate evidence inspection increment
- [x] Inspect selected file bytes locally before manifest creation.
- [x] Detect supported image, PDF and 3D scan signatures and compare against declared MIME.
- [x] Compute SHA-256 locally and enforce file size limits.
- [ ] Add full parsers, server-side revalidation, malware/archive safeguards and explicit private upload/deletion workflow.
- [ ] Connect the validated manifest to evidence alignment, reconstruction and review UI.


### Property evidence intake UI increment
- [x] Add separate file selectors for floor plans, photos and 3D scans.
- [x] Run local signature inspection and SHA-256 hashing before adding evidence to the in-memory manifest.
- [x] Show evidence count/size and allow removal/clear; make the no-upload/no-AI boundary explicit.
- [ ] Verify both latest CI checks complete successfully.
- [ ] Add local plan image parsing, dimension/OCR extraction and evidence alignment experiments.
- [ ] Only after consent, security and storage design, add upload and provider orchestration.


### Floor-plan registration increment
- [x] Calibrate metric scale from user-provided known dimensions.
- [x] Detect disagreement between multiple measurements and request review.
- [x] Map pixel points and polygons into the shared world XZ coordinate frame.
- [ ] Implement plan deskewing, dimension OCR and room/wall segmentation.
- [ ] Preserve confidence and per-attribute evidence as extracted geometry is generated.


### Plan-to-property draft increment
- [x] Convert already-traced room polygons from image pixels into metric property geometry.
- [x] Deduplicate exact shared wall edges and attach adjacent room IDs.
- [x] Preserve scale evidence status and mark unscaled/default assumptions.
- [ ] Implement robust partial-edge/T-junction wall splitting and opening extraction.
- [ ] Implement actual raster plan understanding (deskew, OCR, segmentation) and reviewable polygon editing.


### Verification update — 22 December 2026
- [x] Latest integrated CI run #374 passed at commit `a37415dc` (npm ci, Node tests, TypeScript/Vite build, JSON schema validation, Python service tests).
- [ ] Browser E2E and real device testing remain outstanding.


### Plan geometry refinement
- [x] Split collinear boundary segments at shared endpoints before wall deduplication.
- [x] Add T-junction test with one long wall adjoining two shorter room edges.
- [ ] Verify the new T-junction suite and full CI run.
- [ ] Continue with explicit door/window annotation and evidence-backed opening placement.


### Plan-to-property geometry verification
- [x] Split collinear shared edges at T-junction endpoints and merge adjacent room IDs.
- [x] Use canonical measured/inferred provenance status and preserve the scale source separately.
- [x] Verify with GitHub Actions run #400 (commit `32234470`): all configured CI steps passed.
- [ ] Add validated door/window annotations and evidence-backed openings so generated rooms become traversable.


### Plan opening annotation increment
- [x] Map user/AI-traced door and window endpoints from pixels to host-wall metric offsets.
- [x] Add room connectivity for interior doors and keep windows non-traversable.
- [x] Preserve observed/inferred evidence status and reject off-wall/overlapping openings.
- [ ] Verify opening annotation tests in CI.
- [ ] Add interactive opening placement/editing in the property editor and door open/close control.
- [ ] Add automatic symbol recognition only after a rights-cleared floor-plan benchmark exists.


### Opening annotation verification
- [x] Door/window annotation tests pass in CI run #413.
- [x] Evidence-backed door links rooms; closed/open state affects free-walk connectivity and wall collision.
- [x] Window openings remain non-traversable and are rendered as glazing descriptors.
- [ ] Build a visual opening-placement/edit tool and door open/close interaction.
- [ ] Replace manually traced annotations with benchmarked plan-symbol recognition.


### Property door interaction increment
- [x] Preserve opening IDs in renderer descriptors.
- [x] Toggle door state from the viewport and toolbar.
- [x] Feed the same state into collision/navigation and verify open-door traversal.
- [x] CI run #436 passed for the integration.
- [ ] Add animated hinge motion, generic opening editor and browser E2E.


### Manual floor-plan tracing increment — 23 December 2026
- [x] Add local image-signature/size preflight for the image used by the tracing editor.
- [x] Add known-dimension calibration and room polygon tracing over the source plan.
- [x] Reject self-intersecting, out-of-image, zero-area and overlapping room boundaries.
- [x] Generate metric room/wall geometry and preserve measured scale provenance.
- [x] Add manual door/window span annotation against generated wall overlays.
- [x] Feed the generated property into the full-colour viewport and spawn first-person mode at the selected entry room.
- [ ] Run CI and browser E2E for the complete tracing-to-walkthrough workflow.
- [ ] Add exterior entrance doors, opening edit/remove controls and improved room interior-point selection.
- [ ] Add AI-assisted room/wall/opening proposals with user review and provenance; no automatic acceptance.
- [ ] Add photo/scan reconstruction and photorealistic material/lighting evaluation. Current trace output is a geometric draft only.


### Property tracing verification — 23 December 2026
- [x] Pass 104 Node tests in CI run #523.
- [x] Pass TypeScript/Vite production build, scene-schema JSON validation and Python service tests in CI run #523.
- [ ] Add browser E2E for file preflight, calibration, room tracing, opening placement and first-person navigation.
- [ ] Validate against rights-cleared real floor plans and measured property dimensions.


## 24 December 2026 — Software integration sprint backlog

Branch: `codex/complete-software-build-2026-12-24`. These are provisional tasks for Claude's review; founder retains scope and release authority.

### P0 — Verify this integration before extending it

- [ ] Run `npm ci`, `npm test`, `npm run build`, `python -m unittest discover -s service` in GitHub Actions; record exact run URL and fix failures.
- [ ] Run browser E2E against the integrated workspace; add tests for AI prompt preview/accept/reject, scene save/open, imported asset replacement/disposal, BOM CSV and activation input.
- [ ] Review PR diff for accidental feature regressions and check dependency/licence/security status.
- [ ] Confirm repository visibility remains private before any customer-data workflow; no visibility change is authorized.

### P1 — Wearable activation and gesture reliability

- [ ] Build a low-cost USB-HID button proof using the documented Ctrl + Alt + Shift + H double-press event; verify single press, bounce, held button and repeat behavior.
- [ ] Add a compact activation animation and optional sound cue; keep it skippable and avoid blocking the workspace.
- [ ] Add a camera preview/calibration view for the shirt-mounted camera. Show both hands' visibility region and warn when the view is clipped or occluded.
- [ ] Test camera selection, permission denial, device disconnect, GPU fallback, CPU frame rate and shutdown cleanup on the founder's laptop.
- [ ] Evaluate two-hand landmark handling only after one-hand stability and laptop performance are measured.
- [ ] Add property-workspace gestures after defining and testing a separate safe gesture mapping; do not silently reuse R&D commands.

### P1 — Manufacturing R&D software completion

- [ ] Add browser E2E for local Ollama generation, malformed responses, timeout/unavailable service, accept, discard and undo.
- [ ] Expand the local parametric generator beyond frustums to allowlisted boxes, plates, shafts, holes and patterns with schema tests.
- [ ] Add dimensions/units and explicit constraints to the canonical scene; keep AI estimates marked as inferred and require user approval.
- [ ] Integrate imported asset component tree, per-node visibility/transform overrides and BOM into the canonical R&D panel.
- [ ] Add portable project packaging for imported assets and node overrides; verify hash and atomic open behavior.
- [ ] Add export handoff to specialist CAD/CAE formats only after unit/orientation/mesh validation; never claim engineering certification.

### P1 — Voice and audio

- [ ] Test laptop microphone and earpiece microphone with the local input-level meter; test default output routing to speakers and earpiece.
- [ ] Select a local speech-to-text engine and hardware baseline before implementing voice command transcription. Do not use browser/cloud speech recognition without explicit privacy review and founder approval.
- [ ] Add push-to-talk local transcription and explicit transcript preview before any command or AI prompt is submitted.
- [ ] Add voice-command allowlist, cancel/stop phrase, confidence thresholds and visible microphone status; no always-on recording.

### P2 — Real-estate software completion

- [ ] Add browser E2E for image preflight, scale calibration, room tracing, openings, scene build and first-person navigation.
- [ ] Add automatic plan segmentation/OCR only behind a replaceable local vision adapter and user-reviewed geometry proposal.
- [ ] Establish a rights-cleared benchmark of floor plans with known dimensions and report room/wall/opening error.
- [ ] Add photo/scan reconstruction only after selecting supported input types and a local processing pipeline; label unseen surfaces and AI-suggested finishes.
- [ ] Improve first-person collision, doorway traversal, floor detection and room navigation; test all routes in reference apartment fixtures.
- [ ] Add full-colour material/lighting quality controls without implying a photorealistic result from plan-only inputs.

### P2 — Release and target-device validation

- [ ] Measure camera-to-command latency, gesture false-positive rate, FPS/P95 frame time, memory and model-load time on the founder's actual laptop.
- [ ] Test low light, hand occlusion, camera shake, seated/standing posture and long-duration comfort.
- [ ] Complete threat model, secret scan, dependency audit, licences and customer-data privacy review before external pilots.
- [ ] Prepare one reproducible Windows PowerShell setup and run guide with local Ollama prerequisites and troubleshooting.
- [ ] Obtain Claude/Freecode review and Prajwal approval before merging to `main`.

### Suggested seven-day sequence

- **Day 1:** CI/build repair and browser regression tests.
- **Day 2:** Activation animation, keyboard/USB-HID event tests and camera calibration UI.
- **Day 3:** Local AI preview/accept/reject E2E and parametric primitive schema expansion.
- **Day 4:** Imported-asset component tree, BOM and portable project packaging integration.
- **Day 5:** Local microphone test on two input devices; select a privacy-reviewed local STT path.
- **Day 6:** Property tracing/navigation E2E and geometry benchmark harness.
- **Day 7:** Performance/security review, setup guide, Claude/Freecode review and founder demo checklist.

### Portable project persistence update — 24 December 2026
- [x] Add canonical scene-only JSON save/open with schema validation and 10 MB bound.
- [x] Add portable `.holo.zip` packaging for a canonical scene plus optional original mesh asset.
- [x] Validate archive entry set, size bounds, scene schema and asset SHA-256 before active-state mutation.
- [x] Add unit and browser E2E round-trip coverage.
- [ ] Verify new portable-package tests and browser E2E in GitHub Actions; record the exact run and fix failures.
- [ ] Extend portable package to include future node-level edits, annotations, variants and project metadata only after those data are integrated into the canonical scene.

### Local AI refinement update — 24 December 2026
- [x] Add optional base-assembly context to the loopback Ollama draft endpoint.
- [x] Validate existing parts before sending them to the local model; reject unsupported fields/geometry.
- [x] Add an R&D "Refine current assembly" workflow with preview, accept and discard.
- [x] Preserve AI material and scale metadata when converting into canonical scene entities.
- [ ] Validate refinement quality with several real prompts on the founder's installed llama3.1 and gemma3:4b models; inspect IDs, unchanged-part stability and dimensions.
- [x] Expand the primitive schema to frustum, cylinder, box and sphere with shape-aware rendering and mass estimates.
- [ ] Add allowlisted mechanical features such as holes, slots, shafts, plates and patterns; do not claim arbitrary CAD generation.

### Local vision / property plan update — 24 December 2026
- [x] Add a loopback-only vision endpoint for PNG/JPEG/WebP floor plans using the installed Gemma 3 vision model.
- [x] Validate image type/signature/size and normalized room polygon schema before display.
- [x] Add explicit user-triggered room suggestions, amber review overlays, and add/discard controls.
- [x] Add mocked service and browser contract tests; no real image/model quality is claimed.
- [ ] Validate the model against a rights-cleared floor-plan benchmark with known room boundaries and report polygon IoU / room recall.
- [ ] Add user editing of AI room polygons, automatic opening suggestions, and confidence/uncertainty localization.
- [ ] Use reviewed room geometry plus calibrated scale to create the 3D property, then test wall alignment and navigation.
- [ ] Photo/scan-to-photorealistic reconstruction remains unimplemented; define a separate local vision/3D reconstruction pipeline before claiming this feature.

### Property scan visualization update — 24 December 2026
- [x] Add local GLB/glTF/OBJ/STL scan preview in the real-estate workspace with orbit and zoom.
- [x] Return to the floor-plan-derived property scene when the imported scan preview is closed.
- [ ] Add alignment/scale calibration between a supplied scan and the traced floor-plan coordinate system.
- [ ] Add multi-file photo ingestion and select a local photogrammetry/NeRF/3D reconstruction pipeline before claiming photo-to-3D.
- [ ] Validate imported scan units, orientation and scale; current loader centres/fits the display but does not infer physical units.

### Wearable camera framing update — 24 December 2026
- [x] Expose the active MediaPipe stream to a small live local preview; do not open a duplicate camera stream.
- [x] Show the preview only while gesture tracking is active and remove it on standby.
- [ ] Physically test camera placement, angle, hand coverage and occlusion while standing at the display.
- [ ] Add a calibration guide overlay and optional interaction-zone bounds after real camera framing has been measured.

### Gesture interaction update — 24 December 2026
- [x] Request two-hand landmarks when two-hand scaling is enabled.
- [x] Add two-hand pinch distance scaling with a bounded factor and undoable preview/commit.
- [x] Suppress single-hand commands until both hands release after a scale gesture.
- [x] Correct pinch-drag start translation so the selected part moves from its actual scene position.
- [ ] Add unit/browser tests for scene command integration and scale undo; current tests cover the pure gesture session only.
- [ ] Test both hands in the chest-camera frame, handedness/order changes, occlusion and low-FPS conditions on the founder's laptop.
- [ ] Tune pinch threshold and scale sensitivity from real camera footage; keep one-hand mode available for low-power hardware.

### Property outline editing update — 24 December 2026
- [x] Allow selection of a traced/AI-suggested room and direct dragging of its polygon vertices.
- [x] Preserve existing manual rooms when adding AI proposals; clear stale AI requests on reset/image change.
- [ ] Add room deletion/rename and polygon validation feedback during editing.
- [ ] Add E2E coverage for multi-room edits, overlapping boundaries and invalid/self-intersecting polygons.

### Verification snapshot — 24 December 2026
- [x] CI run #1055: 196 Node tests, 16 Python tests, TypeScript/Vite build and browser E2E all passed.
- [ ] Run real local Ollama/Gemma inference on the founder's Windows laptop and record latency, memory use and output quality.
- [ ] Perform physical camera framing, gesture accuracy, double-click button and earpiece tests.
- [ ] Complete remaining product gaps listed above; CI success does not mean production readiness.


## 24 December 2026 — Imported mesh analysis integration

- [x] Wire the precomputed triangle-mesh analysis into the imported-model inspector.
- [x] Calibrate source units from a user-supplied longest axis-aligned bounding-box extent.
- [x] Scale bounds, area and volume with dimensionally correct powers of the calibration factor.
- [x] Require explicit material density for mass estimates; never infer material from the imported file.
- [x] Withhold volume/mass for open, degenerate, non-manifold or inconsistently wound geometry.
- [x] Add unit and browser E2E coverage for closed-mesh calculations and open/planar-mesh withholding.
- [ ] Validate the estimates against known real engineering models with trusted dimensions and compare against a CAD kernel.
- [ ] Add per-component analysis only after hierarchy, transforms and disconnected-shell semantics are handled correctly.
- [ ] Continue with section analysis, hide/isolate and STEP/native CAD import after this inspector increment is reviewed.


### Imported mesh analysis verification — 24 December 2026
- [x] Run #1166: 201 Node tests, 16 Python tests, production build, schema validation and browser E2E passed.
- [ ] Compare calibrated mesh analysis against trusted CAD measurements on closed real engineering models.
- [ ] Review PR #19 and the parent integrated candidate before merging.


## 24 December 2026 — Imported assembly visibility and persistence

- [x] Add imported mesh component list with Hide/Show.
- [x] Add Isolate and Show all/reset.
- [x] Persist validated visibility overrides in portable project manifest v2.
- [x] Keep version 1 portable project read compatibility.
- [x] Verify source SHA-256 before applying saved node overrides.
- [x] Browser E2E: two-mesh hide/isolate → portable save → reopen → restored visibility.
- [x] Run #1170 passed 205 Node tests, 16 Python tests, production build, schema validation and browser E2E.
- [ ] Add transform editing with undo/redo and portable round-trip only after a clear UX/coordinate convention.
- [ ] Add section analysis and STEP/native CAD support.


## 24 December 2026 — Visual section cut

- [x] Add reversible X/Y/Z half-space clipping plane to imported model viewport.
- [x] Add axis, offset and center controls.
- [x] Preserve existing material clipping planes and restore on cleanup.
- [x] Add unit and browser E2E coverage.
- [x] Run #1177 passed 209 Node tests, 16 Python tests, production build, schema validation and browser E2E.
- [ ] Add capped section geometry only after robust topology/triangulation handling is specified and tested.
- [ ] Validate sectioning on real large engineering models and profile performance.


### Stacked branch verification — 24 December 2026
- [x] Synchronise PR #21 with the latest PR #20 base.
- [x] Run #1182 passed full test/build/schema/browser E2E on the synchronised head.
- [ ] Complete human code review and founder approval before merging any PR in the stack.


## Added follow-up — Chest-camera physical validation

**Owner:** Prajwal for physical test; ChatGPT/Codex for software follow-up; Claude for review.

- Test the shirt/collar clip with the camera aimed slightly down toward the low-chest interaction space.
- Verify one-hand and two-hand framing while seated and standing, in normal room lighting.
- Record only qualitative results (good/edge/small/no hands); do not save camera frames by default.
- Acceptance: both hands remain comfortably inside the frame during normal low-hand gestures without leaning or raising the arms unnaturally. Adjust clip location/angle before changing gesture thresholds.
- Dependency: physical camera available. Software framing helper tests and CI must pass first.


## Camera disconnect validation

- Unplug the selected shirt-mounted USB camera while gesture tracking is active.
- Confirm tracking stops, the app exits Active state, stale preview/gesture state is cleared and an actionable reconnect message appears.
- Reconnect the camera, reselect it if necessary and activate again.
- Repeat in Chrome and Edge. Automatic device switching is not a requirement for Prototype 1.
- Acceptance: no stale active state, no camera stream left running after disconnect, and manual restart succeeds.


## Added follow-up — Two-hand gesture configuration hardening (24 December 2026)

- [x] Reject non-finite/out-of-range pinch ratio thresholds when creating the two-hand scale session.
- [x] Reject non-positive/non-finite minimum hand separation.
- [x] Reject non-positive, non-finite or reversed scale-factor bounds.
- [x] Add regression coverage for invalid configuration and valid custom clamp bounds.
- [ ] Verify the full Node, Python, production-build, schema and browser E2E workflow on the resulting PR head.
- [ ] Physically test two-hand gesture ordering, occlusion, camera framing and false positives on the target laptop.


## Added follow-up — Imported component transform editing (24 December 2026)

- [x] Expose per-component local position, rotation and scale controls in the imported assembly tree.
- [x] Preserve transform overrides when visibility or isolate controls are used.
- [x] Persist transforms through the existing portable project manifest and retain version-1 compatibility.
- [x] Add browser E2E for edit → save → remove → reopen → verify transform restoration.
- [ ] Verify TypeScript build, all Node/Python tests, schema validation and browser E2E on the new stacked branch.
- [ ] Review interaction with nested parent transforms and InstancedMesh source nodes; the editor currently targets mesh-node local transforms.
- [ ] Validate on representative real engineering assemblies; source-unit calibration and native CAD constraints remain separate work.


## Added follow-up — Calibrated GLB export (24 December 2026)

- [x] Add calibrated binary GLB export for imported assets.
- [x] Remove viewport-only fit/centering transforms on a clone; convert using user-known longest extent to glTF metres.
- [x] Export visible mesh nodes with local transforms; omit hidden nodes.
- [x] Preserve original source asset bytes and avoid baking visual section clipping.
- [x] Add browser E2E checks for GLB container, visible mesh count and edited transforms.
- [ ] Verify full CI and browser E2E on the new branch head.
- [ ] Validate material/texture fidelity and round-trip on representative GLB, OBJ and STL files.
- [ ] Keep STEP/native CAD export, constraints and manufacturing validation as separate specialist-tool work.


### Verification follow-up — calibrated GLB export — 24 December 2026

- [x] GitHub Actions run #51590436949 passed Node tests, TypeScript/Vite build, scene schema validation, Python service tests and browser E2E on PR #25 head.
- [ ] Validate material/texture fidelity and round-trip on representative real GLB, OBJ and STL assets.
- [ ] Review source-unit calibration with physical dimensions before any manufacturing hand-off.


## Added follow-up — Property scan registration overlay (24 December 2026)

- [x] Calibrate a local scan from a user-known longest bounding-box extent in millimetres to metre coordinates.
- [x] Add manual X/Y/Z translation and Y-axis rotation controls.
- [x] Overlay the calibrated scan clone with the traced property draft in an orbitable viewport.
- [x] Preserve standalone scan preview when no calibration is supplied; never mutate original scan bytes.
- [ ] Verify calibration helper tests, full build and browser E2E on the new branch.
- [ ] Add persistent registration metadata to a future property project format.
- [ ] Implement point-correspondence/feature-based alignment only after a ground-truth registration benchmark exists.
- [ ] Continue the separate photo-to-3D/photogrammetry/semantic reconstruction pipeline; this overlay is not reconstruction.

### Verification follow-up — property scan registration — 24 December 2026

- [x] GitHub Actions run #51591642090 passed Node tests, production build, scene schema validation, Python service tests and browser E2E.
- [ ] Validate registration on representative property scans and surveyed dimensions.
- [ ] Persist scan alignment and property project metadata; current registration is session-only.
- [ ] Continue photo/scan-to-photorealistic reconstruction as a separate milestone.


## Added follow-up — Source-bound property scan alignment sidecar (24 December 2026)

- [x] Export versioned scan alignment JSON with source hash, source dimensions and calibration/pose.
- [x] Require the matching source scan SHA-256 before restoring alignment.
- [x] Enforce a 64 KB sidecar limit and validate format/version/calibration.
- [x] Add unit and browser E2E round-trip coverage.
- [ ] Verify full CI on the new branch head.
- [ ] Build a complete local property project package containing floor-plan evidence, room geometry, scan source and alignment metadata; this sidecar alone is not a project save.

### Verification follow-up — scan alignment sidecar — 24 December 2026

- [x] GitHub Actions run #51592346339 passed Node tests, production build, scene schema validation, Python service tests and browser E2E.
- [ ] Build a complete local property project package with floor-plan evidence, semantic room geometry, scan source and registration metadata.


## Added follow-up — Portable property project package (24 December 2026)

- [x] Define bounded local ZIP package with project metadata and validated 3D property geometry.
- [x] Include original bytes for all evidence assets and verify SHA-256 on save and open.
- [x] Preserve optional scan calibration/pose bound to the matching scan hash.
- [x] Add Real-estate Studio Save/Open controls and restore evidence, plan image, generated draft and scan preview.
- [x] Add unit tests for round-trip and integrity rejection.
- [ ] Verify CI on this branch head and manually exercise browser Save/Open with actual floor-plan and scan files.
- [ ] Persist unfinished trace-editor session (calibration measurements, room polygons, entry room and opening annotations).
- [ ] Add recovery/autosave and project version history after package format stabilizes.

### Verification follow-up — portable property project — 24 December 2026

- [x] GitHub Actions run #51638554230 passed unit tests, production build, schema validation, Python service tests and browser E2E.
- [x] Browser E2E verified package export/reopen of property geometry, floor-plan bytes, GLB scan bytes and restored scan alignment.
- [ ] Manually test with representative real property plans and scans.
- [ ] Persist unfinished trace-editor state and accepted AI room proposals.


## Added follow-up — Floor-plan trace-session persistence (24 December 2026)

- [x] Snapshot and validate editor mode, calibration points and scale observations.
- [x] Persist room polygons, entry/selected room and in-progress room polygon.
- [x] Persist plan transform, selected host wall and in-progress opening annotation.
- [x] Restore after source image load and verify saved dimensions before applying state.
- [x] Add unit and browser E2E round-trip coverage.
- [ ] Verify full CI on this branch head.
- [ ] Validate reopen across multiple real floor-plan image formats and files.
- [ ] Persist pending AI suggestions only after acceptance; add autosave/crash recovery and version history.


### Follow-up — 25 December: property trace-session E2E
- Fix the browser fixture's calibration click coordinates so they do not overlap the accepted room polygon. The SVG polygon intentionally captures clicks for room selection; the previous fixture accidentally tested that interaction rather than calibration.
- Re-run the full CI pipeline. Preserve the assertion that exactly one scale measurement survives package export and reopen. Then test with a non-square, real floor-plan image and confirm dimension mismatch handling.

- If the SVG-targeted synthetic clicks still do not enable Add scale measurement, inspect the editor's mode/state and React event delegation. Keep the enabled-state assertion; do not weaken the package assertion.

- Browser fixture diagnosis: 64×64 image coordinates plus 4 px minimum vertex handles meant bottom-margin clicks near x=12.5%/87.5% were still intercepted by bottom-corner handles. New clicks use the clear top margin (25%/75% x, 2% y) and wait for the observation counter. Keep the explicit counter and package assertions.


### Manufacturing work — next increment
- Implemented a two-point picked surface-distance workflow for imported triangle meshes. It requires an explicit user-known longest bounding-box dimension and converts picked world points through viewport fit scaling to millimetres.
- Automated unit tests cover Euclidean 3D distance, viewport fit conversion, and invalid calibration/picks. Browser E2E covers calibration gating and arm/cancel state.
- This is a straight-line chord between user-picked points, not a geodesic, GD&T, tolerance analysis or CAD-kernel metrology. Validate against known physical parts before relying on measurements.
- CI and physical validation are pending.


### Manufacturing R&D — nested assembly hierarchy
- Render canonical `parentId` relationships recursively in the model tree, preserving source order and nested groups.
- Reject malformed hierarchy data (duplicate IDs, missing parents, cycles and unreachable entities) rather than silently omitting parts.
- Preserve existing flat pen and AI-generated assembly flows. Validate with unit and browser tests.
- Future work: safe reparent commands with undo, subassembly authoring, mates/joints, constraints and motion/interference checks. Do not imply CAD-kernel capability.


## 25 December 2026 — Floor-plan pointer bounds guard

- Added an explicit image-coordinate bounds check for floor-plan pointer interactions, preventing letterbox-margin clicks from entering calibration, room or opening traces.
- Added unit tests for in-bounds points, inclusive image edges, out-of-bounds margins and malformed inputs.
- Acceptance: full unit/build/browser CI must pass with the guard enabled; later manual validation should include tall/wide floor-plan aspect ratios and responsive viewport sizes.


## 25 December 2026 — Assembly reparenting acceptance gate

- Implemented on `codex/assembly-reparent-commands`: validated `entity.reparent` command, synchronized containment relationships, top-level detach, manufacturing UI control and undoable history integration.
- Acceptance: full unit/build/schema/Python/browser CI must pass. Browser test must verify the component moves under a new parent and Undo restores the original hierarchy.
- Follow-up: support creating subassemblies and reparenting assembly nodes; add explicit safeguards for moving a parent with descendants; then consider mate/joint authoring only after hierarchy editing is reliable.


## 25 December 2026 — Subassembly authoring acceptance gate

- Implemented on `codex/subassembly-create-workflow`: validated `assembly.create` command, optional parent relationship, UI creation flow and separately undoable creation/reparent operations.
- Acceptance: full CI must pass; browser test must create a named group, move a component into it, then undo both operations and restore the original hierarchy.
- Follow-up: add assembly-node reparenting, safe deletion with child handling, and explicit hierarchy operation preview before expanding to mates/joints or constraints.


## 25 December 2026 — Safe assembly deletion acceptance gate

- Implemented on `codex/assembly-delete-undo`: selectable assembly nodes, conservative delete-empty-only command, containment cleanup, protection against non-containment relationship loss and undo integration.
- Acceptance: full CI must pass, including browser test of delete and Undo. Verify a non-empty assembly cannot be deleted from the UI and that the command rejects it independently.
- Follow-up: add a preview/confirmation step for delete, safe handling for assembly-node reparenting, and then relationship/mate editing only with explicit evidence and validation rules.


## 25 December 2026 — Nested assembly reparenting acceptance gate

- Implemented on `codex/assembly-node-reparent`: selected assembly nodes can be moved under another assembly or to top level using the existing cycle-safe command. Descendant structure is preserved and Undo restores the original tree.
- Acceptance: full unit/build/schema/Python/browser CI must pass. Browser test must move a subassembly under another group and verify the indentation/Undo result.
- Follow-up: relationship editing and mechanical mate/joint semantics require a separate design; do not infer constraints from simple containment.

- Validate matrix-preserving reparenting against rotated/scaled parent assemblies. Shear-producing cases must remain rejected; do not silently approximate. Keep `parentId` and `contains` relationships synchronized. Assembly deletion remains limited to empty groups.


### Manufacturing R&D — BOM completion and validation
- Validate hierarchy-aware CSV BOM exports against manually reviewed assemblies and real part-number/material metadata.
- Confirm duplicate grouping only merges identical part number + component + material. Missing identifiers remain visible.
- Add quantity/variant semantics, purchased-part metadata, supplier/cost integrations and revision-controlled BOMs only with explicit source data. Do not infer cost or compliance.


### Manufacturing R&D — metadata quality and BOM trust
- Add source-asset upload/attachment UI so users can link datasheets, drawings or supplier documents directly to part-number/material evidence.
- Keep part-number and physical-material evidence independent. Measured status must not be assigned without a linked source asset; never describe user-entered metadata as independently verified.
- Continue with revision-controlled BOMs, purchased-part classifications and supplier/cost integrations only when backed by explicit sources.

### Manufacturing R&D — fastener metadata usability
- Verify fasteners can be selected and edited in the browser inspector, then saved through Undo/Redo and exported in a hierarchy-aware BOM.
- Run the added browser E2E on CI using a scene fixture containing a fastener; confirm it appears as a selectable tree row and its metadata is present in the exported CSV.
- Keep legacy renderer geometry limited to actual parts; do not turn fasteners into fabricated mesh primitives.

### Manufacturing R&D — source document lifecycle and evidence integrity
- Run CI for embedded source document helper, attachment command and browser E2E; verify PDF bytes round-trip exactly through scene export/open.
- Add remove/replace attachment controls with safe reference cleanup. Do not remove an asset still referenced by part-number/material evidence without an explicit confirmation or reassignment.
- Consider a separate asset bundle for larger drawings/datasheets rather than increasing the 2 MB embedded scene limit. Keep hash checks and source provenance visible.
- Add document authenticity / malware scanning only through a trusted local or explicitly configured service; never label file signature checks as authenticity verification.

- Keep BOM source-name columns stable and review grouped-component cases where several source documents support one grouped row; do not imply that linked sources prove correctness.

- Run the added browser E2E for unlink → save → remove → Undo source document lifecycle, including the blocked-removal case. Confirm CI exercises entity, material and relationship evidence reference guards.

### Manufacturing R&D — inspection note workflow
- Run browser E2E and verify notes persist across scene export/open, Undo/Redo, and selection changes.
- Add note filtering by severity/status and an exportable inspection report after confirming the initial note workflow with a pilot user.
- Keep notes distinct from verified engineering approvals, compliance checks or automatic safety judgments.

- Run the new inspection-report CSV E2E and add export/open persistence coverage for inspection annotations. Keep the inspection report separate from the manufacturing BOM and any formal quality certificate.


## Engineering and AI release gates — 25 December 2026

### Engineering 3D workspace
- Automated CI passed on commit 16a235d (npm tests, TypeScript/Vite build, Docker build, Python tests, schema validation and browser E2E). Re-run after further code changes.
- Manually test imported GLB/GLTF/OBJ/STL assemblies, hierarchy edits, transform overrides, hide/isolate, section cuts, measurements, calibrated GLB export, BOM quantities, source evidence and inspection notes with representative models.
- Test the workspace on the target Windows laptop and at least one lower-performance device; record frame rate, import time and memory use.
- STEP/native CAD, parametric feature history, constraints/mates, solid-kernel operations, tolerance analysis and validated simulation remain separate future work.

### AI design generation
- Run real Ollama text drafting and multi-turn refinement on the founder's laptop using llama3.1 and gemma3. Record model version, latency, prompt, accepted edits and failure cases without storing private designs in public logs.
- Run real Gemma 3 image-to-3D tests on representative mechanical sketches and technical drawings. Measure component count, scale error against known dimensions, primitive fit and human correction time.
- Run real Gemma 3 floor-plan suggestions on a representative plan set. Measure room detection precision/recall, boundary error and overlap rate against manually annotated references.
- Add more expressive geometry only after the primitive draft is stable; do not silently approximate holes, threads, joints or hidden parts.
- Add cancellation/progress feedback for long-running inference and clear recovery from a disconnected companion or unavailable model.

### Hosted preview
- Verify the Docker build, Render health endpoint, HTTPS camera permission, browser local-network permission and exact-origin CORS/private-network preflight.
- Confirm local AI works from the hosted HTTPS page only when the companion is running on the same computer.
- Keep the hosted service public-demo-only until authentication, tenant isolation, private project storage, retention controls, monitoring and abuse protection are designed and tested.
- Never weaken local companion CORS to wildcard or expose Ollama directly to the public internet.


- Verify accepted conversation context across several real Ollama iterations, including accept, discard, clear-history and undo paths. Confirm model latency and context quality do not degrade with six exchanges.
- Manually verify the new primitive editor's shape-specific dimensions and assembly parenting on a range of scenes. The initial primitive set is not a substitute for a full parametric CAD kernel.


### External release gates still open
- Run scripts/verify_local_ai.py with a representative mechanical sketch and known longest extent on the target Windows laptop. Record latency, scale error and manual correction time for text draft, conversational refinement and image-to-3D.
- Connect Render to branch codex/engineering-ai-deployment-ready, create the Blueprint service, verify /health and test the hosted UI over HTTPS.
- Start the local companion with HOLO_ALLOWED_ORIGINS set to the exact Render origin. Verify browser local-network permission, text/image/property AI calls and camera access from the same computer.
- Keep the PR in draft until those manual gates are recorded. Do not claim production/customer readiness.

### Manufacturing R&D — typed fastener specification validation
- Run CI for fastener standard/thread/dimension/grade/finish editing, source evidence, BOM export and scene round-trip.
- Review standard applicability by fastener family (bolt, screw, nut, washer) before expanding the allowlist; do not let a standard be selected for an incompatible component type.
- Add validated unit-aware diameter/length entry and display in the scene's declared units; current fields are explicitly millimetres.
- Keep actual helical thread geometry, tolerance classes, torque/preload, material certificates and compliance assessment separate from these metadata fields.

### Manufacturing R&D — BOM revision control follow-up
- Run CI for adjacent-revision BOM diff, including add/remove/modify, grouped duplicate parts, fastener spec changes and formula-safe CSV.
- Add named/release baselines and a multi-revision comparison browser only after defining revision identity, approval roles, immutable release snapshots and rollback policy.
- Keep this CSV diff separate from formal engineering change orders or sign-off until those workflows exist.

### Manufacturing R&D — quantity model follow-up
- Run CI for per-component and nested assembly quantity editing, BOM multiplication, grouped rows, overflow handling and revision diff.
- Define whether purchased kits, bulk consumables, optional components and alternate configurations need distinct quantity semantics; do not silently treat suppressed/optional parts as required quantity.
- Add quantity-aware variant/configuration handling only after assembly configuration semantics are defined.

- Run CI for inspection note severity/status filters and edit/save/cancel behavior on the integrated engineering branch. Confirm filters do not change inspection report contents and Undo restores note edits.
