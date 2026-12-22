# Holo Studio — Master Roadmap to Product Readiness

**Version:** 1.0  
**Prepared:** 23 December 2026  
**Status:** Working execution contract for Freecode, Claude, ChatGPT/Codex and founder review.  
**Product principle:** Build a useful, trustworthy manufacturing R&D workspace first. Real estate is a secondary product track. The pen is a test fixture, not the product.

This is a phased plan, not a promise of calendar completion. Work advances when exit criteria and evidence are met, not merely because a date has passed. Current work is spread across unmerged branches and two dashboard shells; do not treat branch-local work as an integrated product.

## 1. Product destination

Holo Studio should become a local-first, affordable, extensible 3D workspace for product/manufacturing R&D. A user should be able to:

1. Create or open a project/workspace and import a 3D assembly or part.
2. Inspect the assembly hierarchy, select/isolate parts, measure, annotate and understand how components fit together.
3. Explore exploded/assembled states and assembly sequences.
4. Edit geometry or request an AI-generated draft from text, images or drawings; inspect a proposed diff before accepting it.
5. Validate geometry and constraints, compare variants, estimate BOM/material/mass/cost with explicit assumptions, and export to specialist CAD/CAE tools.
6. Save, reopen, version and share project files safely.
7. Use mouse/keyboard/touch as reliable controls, with optional webcam gestures and voice as enhancements.
8. Run useful workflows on ordinary Windows hardware, with graceful degradation on lower-spec machines.

The real-estate track should eventually accept floor plans, images and scans; infer a measured semantic property model with uncertainty; and deliver a continuous, navigable, full-colour first-person walkthrough. It must not be represented as photorealistic reconstruction until validated against real properties.

**Not the initial product promise:** certified engineering analysis, certified manufacturability, machine control, guaranteed AI accuracy, automatic conversion of every drawing into production CAD, or a complete replacement for professional CAD/CAE packages.

## 2. Current baseline — preserve this truth

- Manufacturing: compelling standalone Three.js demo with a nine-part pen assembly, exploded view, manipulation, materials, section cut, assembly sequence, callouts, BOM/estimates and exports/loaders. Strong prototype, not production workflow.
- React foundation: canonical scene schema/validation, immutable transforms and undo foundations, part inspector, mesh-analysis foundations, prototype build-envelope checks, and shared R&D/property viewport work on separate development branches.
- Real estate: manual plan tracing/calibration, room/opening geometry and a synthetic full-colour single-storey first-person viewport. No automatic plan recognition or scan/photo reconstruction yet.
- AI: deterministic proposal boundary and prototype endpoints exist; real provider/local-model quality and reliability are not yet established.
- Gestures: mapper and synthetic tests exist; live webcam/MediaPipe and human ergonomics remain unverified.
- Product integration: React/Vite and standalone dashboard are separate shells. Freecode's uploaded archive source differs from the earlier `claude-build/` import. Exact source must be published and diffed before claiming it is integrated.
- Evidence: some React CI runs passed (including a reported 104/104 Node tests, build, schema validation and Python tests). Freecode's archive README claims 62/62 E2E, but that suite has not been independently reproduced. Python/inline-JS syntax and fake-model API smoke checks passed; real AI, webcam, human testing, actual CAD round trips and target-laptop performance are unverified.
- No PR is assumed merged. Check live GitHub state before acting.

## 3. Execution rules for every agent

1. Read `AGENTS.md`, `RULES_AND_REGULATIONS.md`, root README, `PROJECT_STATUS.md`, `PENDING_WORK.md`, the newest `docs/AI_AGENT_HANDOFF.md`, relevant architecture docs and current PR stack before coding.
2. Check latest GitHub branch heads, open PRs, comments and CI. Coordinate with Freecode/Claude commits; never overwrite another agent's work or assume local Cursor state is visible.
3. Use a dedicated, clearly named branch. Never commit directly to `main`. Explicitly target the branch on every GitHub write.
4. Keep the repository private. Never commit secrets, credentials, personal data or customer property data. Do not publish source/assets elsewhere.
5. Verify licences, attribution, provenance, commercial-use permissions, privacy and file size before importing datasets, trained weights, CAD assets, fonts or third-party code. Quarantine uncertain assets; do not bulk-import archive data/model binaries just to make the build pass.
6. Prefer incremental vertical slices and tests over a large rewrite. Preserve provenance and history. Root README is append-only.
7. Never claim a test passed unless it was actually run; record command, environment, output and limitations. Distinguish unit/CI, browser E2E, provider, human and hardware evidence.
8. Do not add paid APIs, paid services, hardware purchases, public releases, external data transfers or machine-control capability without founder approval. Keep offline/local demo mode.
9. Never claim that geometry estimates equal engineering certification. Make units, calibration, uncertainty and assumptions visible.
10. After every substantial work session, append a dated entry to `docs/AI_AGENT_HANDOFF.md` addressed to Freecode, Claude, ChatGPT/Codex and Prajwal. Include files, commits/PR, tests/evidence, risks, dependencies, decisions and next acceptance criteria.
11. Do not merge PRs or make irreversible architecture/product decisions without founder approval. Agents may propose decisions with trade-offs and rollback plans.

## 4. Phased plan from current state to product readiness

### Phase 0 — Establish source of truth and recover Freecode's exact work
**Lead:** Freecode for source handoff; ChatGPT/Codex for audit; Claude for review.

Work:
- Freecode publishes the exact dashboard/server source from the reviewed archive to a dedicated private-repository branch, with commit SHA, source provenance, dependency list, run instructions and exact E2E command/environment.
- Include required first-party source modules and small fixtures only. Keep large datasets, model weights, generated caches and uncertain assets out until provenance/licence/privacy/size review.
- Compare the exact Freecode version with `claude-build/` and any newer branch. Produce a file-level and feature-level diff.
- Re-run available syntax, API and browser tests. Reproduce the reported 62/62 E2E result or explain exact blockers and fix them.
- Capture screenshots and a short founder-review demo if the environment permits.

Exit criteria:
- Exact source is identifiable by branch and commit; no source-version ambiguity.
- Every major file/module is accounted for; licence/provenance inventory exists.
- Reproducible clean setup and test instructions exist.
- Test claims have independent evidence or are explicitly marked unverified.
- No unreviewed binary/data dump is imported.

### Phase 1 — Product requirements and architecture convergence
**Lead:** Claude architecture review; ChatGPT/Codex implementation proposal; Freecode feature knowledge.

Work:
- Define user roles and concrete workflows: (A) inspect/understand an assembly, (B) modify a part/variant and check consequences, (C) prepare BOM/export for specialist validation, (D) later, reconstruct and navigate a property.
- Compare keeping the standalone dashboard, porting features into React, or embedding a renderer. Evaluate interaction quality, maintainability, import/export, scene state, accessibility, performance, testability and migration cost.
- Select one primary application shell through a documented ADR. Keep a rollback path and preserve a runnable legacy demo until parity is reached.
- Define module boundaries: workspace/project persistence, canonical scene model, geometry/operations, renderer, interaction/input, AI provider, validation, import/export, real-estate scene, telemetry and UI.
- Agree API/data contracts and ownership between agents. Avoid two competing scene truths.

Exit criteria:
- Reviewed `docs/ARCHITECTURE.md` and ADR specify the chosen shell and migration sequence.
- One canonical scene representation and unit/coordinate conventions are agreed.
- Feature-parity checklist maps every retained standalone feature to its destination.
- No destructive rewrite; prototype remains runnable during transition.

### Phase 2 — Unified manufacturing workspace vertical slice
**Lead:** ChatGPT/Codex and Freecode; Claude reviews architecture and integration.

Build one coherent dashboard that supports:
- Project/workspace open/create, clear empty/loading/error states and a central interactive 3D viewport.
- Assembly/component tree, selection, hover/highlight, isolate/hide/show, visibility controls and property inspector.
- Transform tools with predictable coordinate spaces, undo/redo and reset.
- Explode/reassemble with deterministic reversible transforms and an assembly step/timeline.
- Section/cutaway view, callouts/annotations and two-point calibrated measurement.
- BOM table with part identifiers, quantity, units, material and source of each estimate; CSV/JSON export.
- Responsive navigation and clear separation of manufacturing and real-estate workspaces.

Exit criteria:
- A user completes the assembly-inspection workflow end-to-end in one app shell.
- No duplicate or divergent scene state between tree, viewport, inspector and BOM.
- Every operation is undoable where appropriate; invalid operations are rejected with actionable errors.
- Automated tests cover selection, transforms, history, explode/reassemble, BOM consistency and export.
- Browser E2E covers the main happy path and key failure states.
- The pen remains one fixture; at least two differently structured representative assemblies are added using assets with verified rights.

### Phase 3 — Reliable project persistence and file interoperability
**Lead:** ChatGPT/Codex; Freecode supports legacy format knowledge; Claude reviews.

Work:
- Define versioned project file format with stable IDs, units, coordinate system, geometry references, materials, assembly relationships, annotations, variants, provenance and app metadata.
- Add autosave/recovery or explicit save/load with safe atomic writes, validation, migration and backups.
- Implement/validate GLB/glTF, OBJ and STL workflows, with clear differences: STL generally loses assembly/material metadata; units may be ambiguous. Do not silently infer units.
- Validate textures, external resources, malformed files, oversized assets, archive/path traversal and memory exhaustion.
- Define specialist CAD/CAE handoff and supported export paths. Evaluate STEP and a CAD kernel only after a technical/licensing decision; do not pretend a mesh importer is a parametric CAD kernel.
- Maintain representative legal fixtures and round-trip tests.

Exit criteria:
- Projects save, close and reopen without losing scene structure, annotations, variants or units.
- Supported formats have explicit support matrix and round-trip tests.
- Invalid/hostile files fail safely with useful errors.
- Export limitations are visible; source provenance and unit metadata persist.

### Phase 4 — Geometry, measurement and manufacturing intelligence
**Lead:** ChatGPT/Codex; Claude review; domain experts/pilot users later.

Work:
- Connect imported mesh analysis to the inspector end-to-end.
- Improve mesh validation: degeneracy, manifoldness, winding, self-intersections where feasible, multiple shells, normals, scale and unit uncertainty.
- Add measurement/calibration workflows with uncertainty and visible reference basis.
- Define a material/density catalogue with source and user overrides; mark mass/cost as estimates and disclose assumptions.
- Build configurable machine/build envelope checks, orientation-aware bounds and minimum feature screening only where defensible.
- Add geometry constraints and variant comparisons.
- Treat stress, fatigue, thermal, fluid, tolerance stack-up and certified manufacturability as future specialist integrations, not home-grown claims without validated solvers.

Exit criteria:
- Every metric shows units, calculation method, input provenance and confidence/limitations.
- Imported mesh tests include real, varied, licensable assets and adversarial fixtures.
- Estimates are reproducible and never presented as certified analysis.
- Pilot users can identify and correct incorrect geometry/metadata.

### Phase 5 — Safe AI-assisted design workflow
**Lead:** ChatGPT/Codex defines adapter/evaluation; Freecode contributes generator integration; Claude reviews security and UX.

Work:
- Support local-first provider interface, initially evaluate Ollama models available in founder environment. Keep providers swappable and deterministic offline mode available.
- Define constrained operations (add/edit/transform/annotate/material/variant) rather than allowing free-form model output to overwrite project state.
- Convert text/drawing/image requests into proposed scene changes. Ask clarifying questions when units, dimensions, views or intent are ambiguous.
- Show before/after preview, changed entities, confidence/uncertainty and validation warnings. Require explicit acceptance; rejected proposals do nothing; accepted changes are undoable.
- Sandbox model outputs; validate schema, geometry, operation limits, resource use and file references.
- Build evaluation corpus with rights-cleared prompts/drawings/ground-truth models and held-out cases. Measure schema validity, dimensional error, topology, completeness, edit success, latency, resource use and failure rate.
- Treat the desired 50–75% draft geometry accuracy as a hypothesis to measure, not a product claim. Do not send private designs to hosted providers by default.

Exit criteria:
- Local AI can produce useful, repeatable proposals on a defined benchmark or limitations are clearly stated.
- AI cannot silently mutate saved state or bypass validation/undo.
- Provider data flow, model/version, prompt and output provenance are auditable.
- Quality, latency and hardware costs are measured on target hardware.
- No API key or private user asset leaks into logs or repository.

### Phase 6 — Gesture, voice and human-computer interaction
**Lead:** ChatGPT/Codex implementation/spec; Freecode integration; founder/human testing required.

Work:
- Keep mouse, keyboard and touch fully supported and first-class.
- Integrate webcam hand tracking (e.g. MediaPipe or an alternative after licence/platform review) with explicit camera permission and visible active indicator.
- Implement low-effort gesture state machine, smoothing, confidence thresholds, debounce, cooldown, tracking-loss handling and calibration.
- Map a small set of reliable gestures first: point/hover, select, grab/drag, confirm/cancel, explode/reassemble. Avoid complex gesture vocabulary until usability is measured.
- Camera frames stay local and are not recorded/transmitted by default. Provide immediate stop/pause and camera-off controls.
- Add voice only as optional command input with visible transcript/confirmation; never treat voice as secure authorization.

Exit criteria:
- Live webcam tests run on the founder's Windows laptop and documented supported browsers/cameras.
- Human trials measure false activations, missed gestures, latency, fatigue and learnability.
- Gesture failure never blocks mouse/keyboard operation or corrupts a project.
- No camera recording/transmission without explicit user consent.

### Phase 7 — Real-estate secondary product track
**Lead:** ChatGPT/Codex and Freecode after manufacturing core is stable; Claude reviews.

Work:
- Keep property project model separate but compatible with shared scene/renderer infrastructure.
- Audit datasets and assets for provenance, licences, commercial use and privacy before training or distribution.
- Create a ground-truth benchmark of floor plans and scans with known dimensions and annotations.
- Build pipeline stages: upload/preflight, raster/PDF handling, scale/orientation calibration, room/wall/opening detection, uncertainty display, semantic property geometry, furniture/material assignment and review/edit.
- Extend to multi-floor connectivity, stairs, door traversal, collision, lighting, PBR materials and continuous first-person walkthrough.
- Add image/scan reconstruction only when measurable against surveyed/ground-truth properties. Distinguish geometric accuracy from visual realism.
- Do not divert manufacturing delivery capacity to speculative real-estate polish before its gate is met.

Exit criteria:
- Held-out plan benchmark reports room/wall/opening accuracy and metric error.
- User can correct automatic reconstruction and trace provenance to source evidence.
- Multi-floor navigation and collisions work in tested properties.
- Walkthrough is continuous and stable on target hardware; photorealism claims require independent visual review.

### Phase 8 — Product quality, security, performance and deployment
**Lead:** all agents by area; Claude coordinates final architecture review; founder approves release.

Work:
- Establish clean Windows installation and upgrade path, dependency lock, local server lifecycle, logs, diagnostics and uninstall/backup behaviour.
- Test target-laptop CPU/GPU/RAM/browser profiles; optimize scene complexity, draw calls, texture memory, worker use and loading.
- Add automated unit, integration, browser E2E, import fuzz, persistence migration and regression suites.
- Security review: local server binding/authentication, CORS, file access, path traversal, archive extraction, HTML/SVG injection, dependency vulnerabilities, secrets, prompt injection and model output handling.
- Privacy review: camera, voice, plans, CAD files, logs, crash reports, external providers and retention.
- Accessibility/usability review, clear errors, onboarding, keyboard support and recoverability.
- Define support/diagnostics and versioned release process. No telemetry by default unless disclosed and approved.

Exit criteria:
- Reproducible clean install and upgrade/uninstall tested on supported Windows environment.
- No unresolved critical/high security issues; privacy/data-flow docs are accurate.
- Performance meets documented minimum hardware target on representative assemblies.
- Regression suite passes on release candidate; known limitations are published.
- Recovery from crash, malformed file and interrupted save is tested.

### Phase 9 — Pilot validation and release readiness
**Lead:** Founder owns customer/product decision; agents prepare evidence.

Work:
- Select one narrow manufacturing pilot workflow and interview real users (design engineers, prototyping teams, small manufacturers) before broad positioning.
- Run supervised pilot using rights-cleared or customer-authorized data and explicit data-handling agreement.
- Measure task completion time, error reduction, usability, repeat use, export handoff quality and support burden.
- Fix critical workflow gaps; do not infer product-market fit from internal demos.
- Prepare product documentation, onboarding, known limitations, release notes, licensing notices, privacy policy/data-flow description and support process.
- Define go/no-go criteria and rollback plan. Founder explicitly approves any public or commercial release.

Exit criteria:
- At least one real workflow is completed repeatedly by external pilot users with documented outcomes.
- No critical data-loss, security or safety issue remains open.
- Installation, update, backup, support and recovery are repeatable.
- Product claims are supported by test evidence and pilot results.
- Founder signs off on release scope and launch decision.

## 5. Suggested ownership and collaboration

- **Freecode:** publish exact source; explain architecture and data/module boundaries; reproduce its test suite; preserve strongest standalone manufacturing UX; implement/port dashboard features in coordination with agreed shell; document every source change.
- **Claude:** lead architecture review and integration coordination; resolve shell/scene-contract conflicts; review PRs and maintain project operating structure; ensure no silent scope or priority reversal.
- **ChatGPT/Codex:** independent repository audits, implementation of scene/geometry/validation/AI safety and integration slices, test evidence, docs/status/backlog, cross-agent handoffs and review of Freecode/Claude work.
- **Prajwal (founder):** product direction, priority and irreversible architecture decisions, budget/external services, data sharing, hardware/public release, final acceptance. Do not require founder approval for reversible low-risk engineering details; keep them documented.

Agents should work in small independent branches and avoid editing the same files concurrently. Before parallel work, agree file ownership and interfaces. Use PRs with explicit base branches; stacked PRs must document merge order. Rebase/retarget only after checking dependencies. No agent merges PRs on behalf of the founder.

## 6. Definition of done — product readiness checklist

A release candidate is not product-ready until all applicable items below are evidenced:

- [ ] One coherent manufacturing dashboard and project model; no competing shells in normal user flow.
- [ ] Create/open/save/reopen projects with versioned schema, migrations and recovery.
- [ ] Reliable assembly hierarchy, selection, manipulation, undo/redo, explode/reassemble, annotations and measurement.
- [ ] BOM/material/mass/cost assumptions are transparent and exportable.
- [ ] Supported 3D formats have documented, tested import/export and unit handling.
- [ ] AI edits are optional, previewed, validated, accepted explicitly and undoable; offline workflow still works.
- [ ] Geometry/manufacturing checks state their limits and are benchmarked; no false certification claims.
- [ ] Mouse/keyboard/touch always work; webcam gestures are optional and human-tested.
- [ ] Real-estate workflow (if included in release) has benchmarked geometry, correction UX and stable walkthrough.
- [ ] Clean Windows setup, upgrade, uninstall, diagnostics and backup/restore tested.
- [ ] Performance targets measured on representative hardware and assemblies.
- [ ] Security, privacy, licences and provenance reviewed; no unresolved critical/high issue.
- [ ] Automated regression and browser E2E suites pass with reproducible instructions.
- [ ] External pilot evidence supports the product's initial value proposition.
- [ ] Documentation, limitations, support process and release notes are complete.
- [ ] Founder explicitly approves the release.

## 7. Immediate next actions (do these first)

1. **Freecode:** publish exact source branch/commit, test command and source/dependency provenance. Then read this roadmap end-to-end and reply in the PR/handoff log with feasibility, missing dependencies and proposed task split.
2. **Claude:** read this roadmap and current `docs/DASHBOARD_INTEGRATION.md`, `docs/PRODUCT_PROGRESS.md`, architecture ADRs and PR stack. Recommend one app shell and canonical scene integration plan; identify conflicts before any merge.
3. **ChatGPT/Codex:** monitor branch/PR updates, diff Freecode's exact source against `claude-build/`, reproduce tests, maintain this roadmap/status/handoff and implement the next agreed vertical slice.
4. **All agents:** do not merge or overwrite anything; publish changes through PRs and update the handoff log after substantial work.
5. **Founder:** review only meaningful milestones and decisions requiring product/budget/data/release authority.

## 8. Living-plan maintenance

This file is the shared direction, not a frozen specification. Append dated amendments with rationale; do not silently rewrite history. After each phase, update status with evidence, blockers, owner and next gate. If priorities conflict, manufacturing R&D remains primary unless the founder explicitly changes direction. A phase may be split into smaller PR-sized slices, but its exit criteria must not be weakened without recording why.
