# Product architecture — manufacturing-first Holo Studio

**Status:** implementation direction; parts of the system remain proposals or prototypes.

## Product surfaces

### Holo R&D (primary)
A project workspace for engineers and product-development teams. It should support model intake, assembly hierarchy, visual inspection, parametric edits, measurements, BOM estimates, design variants and structured exports. The 3D scene is a review and ideation surface; it is not yet a replacement for dimensionally rigorous CAD.

### Holo Reality (secondary, retained)
A real-estate visualization surface for floor plans, scans, furnished spaces and first-person walkthroughs. The earlier dashboard is a migration source. Its capabilities should be migrated as a separate module, not allowed to distort the manufacturing-first navigation or data model.

## Layer boundaries

1. **Scene domain (`src/scene.mjs`)** — stable IDs, geometry descriptors, transforms, materials, notes, validation and revision operations. No renderer or provider-specific objects.
2. **Interaction/UI (`src/main.tsx`)** — React workspace, inspector, selection, undo, variants and exports.
3. **Renderer** — Three.js/React Three Fiber consumes scene descriptors. It must not become the source of truth for part metadata.
4. **Input adapters** — mouse/keyboard first; gesture adapter is optional. Camera permission is explicit, processing is local by default, and tracking loss cancels previews.
5. **AI orchestration (future backend)** — accepts text or uploaded inputs, returns schema-constrained proposals and validation reports. Provider adapters remain replaceable; API keys never reach the browser.
6. **Specialist engineering tools** — CAD kernels, STEP, FEA, CFD, costing and manufacturability checks are external integrations until each capability has been independently validated.

## Scene contract

A part currently has: `id`, `label`, `shape`, `size`, `position`, `color`, `material`, `density`, `costPerCm3`, `explode` and `notes`. Imported triangle meshes additionally carry `geometryData` (positions, optional indices/normals), `assemblyPath`, source format/units/name and source-node name. Mesh data is renderer-independent; the renderer builds a Three.js `BufferGeometry` from the stored arrays. Mesh BOM volume, mass and cost are intentionally unknown until a validated solid-volume and material workflow exists. Scene units are calibrated to 50 mm per unit only for the demo pen. The scale is not verified against a physical object. A future schema must carry explicit units and provenance on each dimension, including whether it is inferred, user-entered or measured.

AI must produce JSON conforming to a versioned schema, never executable code. Proposed operations are validated against IDs, numeric bounds and allowed operation types. User approval precedes application. Every accepted operation creates an undoable revision.

## Estimation boundaries

The current BOM estimates primitive volume, mass and raw material cost from assumed density and per-volume rates. It does not account for voids, threads, wall thickness, process waste, suppliers, tolerances, finishing, labour, assembly or taxes. Prototype checks use axis-aligned primitive bounds. UI labels must continue to say *estimate* until CAD-grade geometry and calibrated material/process data are available.

## Security and privacy defaults

- Camera remains off until the user explicitly enables it.
- Process camera frames locally; no recording or upload by default.
- File upload and hosted inference require clear data-transfer notice and consent.
- Provider credentials remain server-side.
- Customer models and floor plans are isolated by project/account before any hosted multi-user release.
- Do not train on customer uploads or reuse them across projects without explicit authorization.
- Treat files and extracted text as untrusted input.
