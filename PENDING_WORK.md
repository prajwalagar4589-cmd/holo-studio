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
- P4 — Maintain real-estate as a secondary track: floor-plan provenance, benchmark and measurable 2D-to-3D experiments.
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


## Added 23 December 2026 — Freecode dashboard integration

1. **P0 — Freecode source handoff:** obtain exact source branch/commit and reproducible 62/62 E2E command/environment. Acceptance: dashboard HTML/server and supporting modules available in the private repo on a dedicated branch; no bulk dataset/model assets until rights review.
2. **P0 — Source diff:** compare Freecode dashboard/server with `claude-build/`; document changed features and choose the stronger source with provenance preserved. Acceptance: feature-by-feature diff and test results.
3. **P1 — Runnable prototype review:** run `scripts/Run-Standalone-Dashboard.ps1` on founder Windows machine; capture screenshot/video and note errors. Acceptance: local page loads and demo controls work without claiming live AI/webcam.
4. **P1 — Dashboard architecture:** Claude to recommend long-term app shell and shared scene/data contract. Acceptance: reviewed ADR, migration stages, rollback strategy and no feature loss.
5. **P1 — Manufacturing parity:** port BOM/export, section cut, assembly sequencing, callouts and real mesh import into the agreed long-term workspace. Acceptance: tests for each feature and a single coherent dashboard workflow.
6. **P2 — Validation:** reproduce browser E2E, real webcam/gesture, local AI and real CAD workflows on actual hardware. Acceptance: evidence recorded separately for automated, human and hardware tests.
