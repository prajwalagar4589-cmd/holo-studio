# Holo Studio — Proposed System Architecture

**Date:** 22 December 2026  
**Status:** Proposed architecture; founder/Claude review required before major code migration.  
**Priority:** Manufacturing R&D primary, real-estate walkthrough secondary.

## 1. Architecture goals

1. One coherent application rather than two competing dashboards.
2. A renderer-independent scene model shared by manufacturing assemblies and property environments.
3. Replaceable AI providers and deterministic validation.
4. Mouse/keyboard operation independent of camera tracking.
5. Safe import/export and clear provenance.
6. A browser-first local development experience, with production hosting designed separately.
7. Low-cost defaults and graceful operation on modest hardware.

## 2. Current state and integration recommendation

The repository currently contains:
- React/Vite + React Three Fiber app under the root, rendering the pen prototype.
- `service/scene_service.py`, a deterministic local draft service used by that app.
- Imported standalone HTML dashboard and `claude-build/server.py`, with a separate floor-plan/AI experiment.

**Recommendation:** retain React/Vite as the primary application shell and migrate selected proven dashboard capabilities into it behind explicit modules. Preserve the standalone dashboard and its source history as a reference until each feature has parity and tests. Do not embed the whole standalone dashboard as a permanent second app unless a measured technical reason justifies it.

This is a recommendation, not a completed migration or founder-approved irreversible decision.

## 3. Logical components

```text
React Application Shell
  ├── Workspace / project navigation
  ├── Manufacturing workspace
  ├── Property workspace
  ├── Viewport and inspector panels
  └── Accessible command controls
          |
          v
Application Use Cases
  ├── Open / save project
  ├── Select / isolate / annotate
  ├── Explode / reassemble
  ├── Propose / preview / accept / undo edit
  ├── Import / export
  └── Start / pause / exit walkthrough
          |
          v
Domain Core (renderer-independent)
  ├── Versioned Scene Model
  ├── Scene validation and migrations
  ├── Assembly relationships and transforms
  ├── Property topology and navigation graph
  ├── Provenance and uncertainty
  └── Command history / undo-redo
          |
          +-------------------+
          |                   |
          v                   v
Rendering Adapters       Input Adapters
  ├── Three.js            ├── Mouse / keyboard
  ├── PBR materials       ├── Touch
  ├── Selection outline   └── MediaPipe gestures
  └── Performance tiers
          |
          v
Backend API Boundary
  ├── Project persistence
  ├── Upload intake and file validation
  ├── AI provider adapter
  ├── Geometry generation / reconstruction jobs
  ├── Deterministic validators
  ├── Export workers
  └── Auth, quotas, audit and deletion
```

The backend boxes describe the intended production boundary. Most are not implemented today.

## 4. Proposed repository module layout

Introduce modules incrementally; do not move all files in one destructive rewrite.

```text
src/
  app/                 # React shell, routes, project/workspace state
  features/
    manufacturing/     # assembly browser, explode, inspect, annotations
    property/          # property editor and walkthrough UI
  domain/
    scene/             # versioned scene types, validation, migrations
    assembly/          # hierarchy and deterministic assembly operations
    property/          # rooms, walls, openings, surfaces, navigation graph
    commands/           # undoable domain commands
  rendering/
    three/             # Three.js / React Three Fiber adapters
    materials/         # PBR material presets and texture mapping
  input/
    keyboard/          # keyboard and mouse command mapping
    touch/
    gestures/          # MediaPipe tracking and gesture state machine
  importers/
    gltf/
    obj/               # only when implemented and tested
    floorplan/
    scans/             # selected supported formats only
  exporters/
  api/                 # typed client and API contracts
  shared/              # shared UI and utility code
service/
  api/                 # HTTP routes, schemas and auth
  providers/           # replaceable model adapters
  jobs/                # long-running reconstruction/geometry tasks
  validation/          # server-side validation
  storage/             # project and upload storage
tests/
  unit/
  integration/
  fixtures/
docs/
```

This is a target layout, not a description of files that already exist. Keep current files in place until each move is tested.

## 5. Scene and command boundaries

- Domain data must not contain Three.js objects, React components, DOM nodes or camera instances.
- Renderer builds visual objects from accepted scene data.
- Inputs emit domain commands; they do not mutate renderer meshes directly.
- AI returns structured proposals or operations, never executable code.
- Validation runs before proposals are applied and again before persistence/export.
- Undo/redo operates on domain commands/revisions, not screenshots or renderer state.
- Manufacturing assembly and property topology use separate domain subtypes over shared IDs, transforms, units, metadata and provenance.
- Render meshes and collision proxies can be derived from the same accepted semantic source.

## 6. AI service contract

Proposed provider-neutral operations:
- `generateScene(request, sourceAssets, constraints) -> SceneProposal`
- `proposeEdit(sceneRevision, request, selection) -> EditProposal`
- `reconstructProperty(sourceManifest, userConfirmedScale) -> PropertyProposal`
- `explainValidation(validationReport) -> Explanation`

Every proposal must include:
- schema version and operation ID;
- referenced scene revision;
- created/updated/deleted entity list;
- assumptions and unresolved questions;
- source asset references and provenance;
- measured/observed/inferred/AI-suggested classifications;
- validation result and warnings.

The model provider is not trusted to validate itself. Server-side schema and geometry validators are authoritative. User acceptance is required before changing the saved scene.

## 7. Data flow and trust boundaries

1. Browser validates file type/size preliminarily.
2. Upload service performs authoritative content, size, archive and parser validation.
3. Original source is stored in a private project namespace with access controls.
4. Processing worker creates derived observations and semantic geometry.
5. AI provider receives only the explicitly consented inputs needed for the operation.
6. AI output is parsed as data, bounded and validated.
7. UI presents preview, provenance and uncertainty.
8. User accepts/rejects; accepted revision is saved with audit metadata.
9. Export service emits selected formats and reports unsupported information.

Never trust client-side validation alone. Never execute uploaded scripts, embedded HTML, shader code or macros. Do not expose provider keys to browser code.

## 8. Performance architecture

- Keep camera tracking and rendering decoupled; process only the latest useful frame.
- Start with one hand, low camera resolution and conservative model complexity.
- Use adaptive quality tiers and pause camera work when hidden/unneeded.
- Load geometry and textures progressively.
- Use instancing/LOD and simplified collision proxies where appropriate.
- Measure frame-time percentiles, input latency, model-load time, memory and scene complexity.
- Provide non-gesture controls at all times.
- Keep first-person collision independent from visual mesh detail.

No performance figure is a product promise until measured on the founder's target laptop.

## 9. Deployment architecture (future)

- Static frontend hosted over HTTPS.
- Authenticated backend API with per-project authorization.
- Private object storage for uploads and generated assets.
- Background worker queue for long-running AI/scan jobs.
- Database for users, project metadata, revisions, permissions and audit events.
- Secrets manager for model credentials.
- Rate limits, quotas, monitoring, backups and deletion workflows.

Do not deploy the current development Python server publicly. The local Vite proxy is not a production API gateway.

## 10. Decisions and open questions

| Decision | Proposal | Approval/status |
|---|---|---|
| Primary UI | React/Vite | Proposed; review required |
| Renderer | Three.js / React Three Fiber | Current scaffold |
| Domain scene | Versioned JSON semantic model | To be specified |
| Inputs | Mouse/keyboard baseline; gestures optional | Product requirement |
| AI output | Structured proposals, never executable code | Safety requirement |
| Validation | Deterministic and independent of model | Safety requirement |
| Backend | Python service behind stable API | Current prototype only |
| Property scene | Semantic geometry + evidence + render materials | Specified, not implemented |
| Production hosting | Decide after auth/storage/security design | Not selected |

## 11. Migration sequence

1. Freeze current prototype and tests as a baseline.
2. Define scene schema and compatibility fixtures.
3. Add domain operations/validation without changing the UI.
4. Add API contracts and typed frontend client.
5. Port selected dashboard feature(s) one at a time.
6. Remove duplicated code only after parity tests and founder approval.
7. Add manufacturing workflow vertical slice.
8. Add property semantic scene and walkthrough as secondary modules.
9. Add AI provider adapters and production services after privacy/security design.


## 12. Initial migration bridge

The first bridge from the current prototype to the canonical model is [src/domain/scene/convertLegacyParts.mjs](../src/domain/scene/convertLegacyParts.mjs). It converts the existing pen part array into a version 0.1.0 assembly scene, creates colour material records, labels legacy dimensions as illustrative/AI-suggested and validates the result. It does not yet change the React viewport; this keeps migration isolated until a reviewed UI integration step.


## 13. Pen workspace canonical-state migration update

The current React pen workspace has now been refactored so its undo history stores canonical scene documents rather than the legacy part array. Rendering reads part entities and material records from that scene. Selection uses stable entity IDs; move-selected applies the immutable `entity.translate` command; explode/assemble uses a derived view transform and does not alter saved assembly transforms. The legacy converter remains the import boundary for the local pen template. This is the first integrated vertical slice of the domain/rendering separation, pending CI and manual browser verification.


## 14. Architecture decision record

A proposed decision record is available at [ADR-0001: Primary Frontend and Prototype Integration](decisions/ADR-0001-primary-frontend.md). It recommends React/Vite as the long-term product shell while preserving the standalone dashboard as a migration reference. It is explicitly PROPOSED and requires founder and Claude review; no irreversible consolidation is authorized by the ADR.
