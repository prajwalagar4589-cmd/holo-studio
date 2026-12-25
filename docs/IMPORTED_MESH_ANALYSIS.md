# Imported triangle-mesh analysis

**Status:** The topology-aware analysis module is wired into the imported-model inspector on the current review branch. The browser UI now calibrates source coordinates from a user-supplied longest bounding-box extent.

## Purpose

The part inspector currently estimates volume from cylinder/frustum placeholders. Imported manufacturing parts need a geometry-based route. This module establishes a first analysis contract for triangulated mesh buffers, independent of any particular file format.

## API

`analyzeTriangleMesh({ positions, indices }, options)` accepts flat XYZ positions and optional triangle indices. If indices are absent, it welds repeated vertex coordinates using a configurable tolerance (default (10^{-8}) scene units).

Options:
- `mmPerUnit`: required calibration.
- `scale`: optional positive X/Y/Z scale, default `[1, 1, 1]`.
- `densityGPerCm3`: optional material density; mass is omitted when not supplied.
- `weldTolerance`: coordinate weld tolerance; set to zero for exact-coordinate welding.

It returns bounds and dimensions in millimetres, surface area in mm², topology counts, and (only when edge counts and winding pass the checks) enclosed volume in mm³ and optional mass in grams.

## Safety of volume estimates

The implementation withholds volume and mass when the mesh has open/non-manifold edges, degenerate triangles, or inconsistent triangle winding. It reports surface area and bounds where those remain calculable.

An edge-closed, consistently wound triangle mesh is only a necessary screening condition, not a full CAD validity proof. The current implementation does not detect self-intersections, vertex-only non-manifold junctions, invalid nested shells, semantic cavity orientation, bad CAD tolerances or unit metadata. A computed volume must therefore be labelled a mesh-derived estimate and reviewed before use.

## Integration contract

The future importer must:
1. Parse supported formats in a sandboxed/local path and reject unsupported features explicitly.
2. Resolve node transforms and units before passing part-local or assembly-space positions.
3. Preserve part IDs, hierarchy, source filename/hash and coordinate provenance.
4. Pass each mesh's triangulated positions/indices and the scene calibration to this analyser.
5. Show an unavailable-volume warning rather than substituting a primitive estimate when topology checks fail.

This module does not load GLB, glTF, OBJ, STL or STEP files. It does not alter source geometry and does not claim CAD, stress, tolerance or manufacturing validation.

## Verification

`tests/meshAnalysis.test.mjs` covers a calibrated cube, anisotropic scaling, non-indexed vertex welding, open surfaces, inconsistent and globally reversed winding, non-manifold edges, invalid inputs and buffer immutability.


## Additional implementation safeguards

- Non-indexed triangle buffers are converted to a welded index representation using quantized coordinate keys; the default tolerance is (10^{-8}) scene units. A too-small tolerance relative to coordinate magnitude is rejected rather than allowing unsafe integer quantization.
- The returned `edgeClosed` flag means every non-degenerate undirected edge appears exactly twice. It is not a proof of vertex-manifoldness or absence of self-intersection; those checks remain out of scope.


## Imported-model inspector integration

The local GLB/glTF/OBJ/STL importer computes a renderer-independent aggregate triangle analysis once, before viewport fit scaling. The R&D inspector now exposes that analysis after the user enters a known longest **axis-aligned bounding-box extent** in millimetres.

- The calibration factor is the supplied known extent divided by the largest source-coordinate bound.
- Bounds/dimensions, surface area and (when available) enclosed volume are scaled using the appropriate first, second or third power of that factor.
- A user-selected material density is an explicit assumption used only for an aggregate mass estimate. The app does not infer material from the file.
- Open, non-manifold, degenerate or inconsistently wound geometry continues to show volume/mass as unavailable. There is no bounding-box-volume fallback.
- The analysis is aggregate for the imported asset. It is not apportioned to individual BOM rows; the draft BOM continues to report component counts and mesh statistics only.

The UI labels the result as a mesh estimate and keeps the limitations visible. The user-provided dimension is a calibration input, not an independently verified measurement.


## Automated integration verification — 24 December 2026

GitHub Actions run #1166 passed 201 Node tests, 16 Python service tests, TypeScript/Vite production build, scene schema validation and browser E2E. The browser E2E verifies the open triangle GLB fixture is calibrated and displays surface area while withholding volume and mass.


## Visual section cuts

The R&D imported-model viewport supports a reversible X/Y/Z half-space clipping plane. Users can enable the cut, choose the world axis, move the plane and center it. Existing material clipping planes are preserved and restored when the feature is disabled or the asset changes.

This is a visual inspection aid only:
- the cut is not capped;
- it does not generate a section drawing or cross-sectional area;
- it does not alter source mesh bytes;
- it does not calculate volume or certify engineering suitability;
- it is not a CAD kernel section operation.

### Automated verification — 24 December 2026

Run #1177 passed 209 Node tests, 16 Python tests, production build, schema validation and browser E2E. The E2E toggles the section cut and changes axis/offset on an imported assembly.


### Stacked branch verification — 24 December 2026

PR #21 was synchronised with the latest PR #20 base. Run #1182 passed the full Node/Python/build/schema/browser E2E pipeline on the synchronised branch head.


## Per-component local transform editing

The imported assembly tree exposes an Edit transform panel for each mesh node:
- Position X/Y/Z in the node's source-local coordinate units.
- Rotation X/Y/Z in degrees.
- Positive per-axis scale.

Edits are applied to the imported Three.js node, retained as validated local overrides, and included in the portable project manifest beside visibility overrides. Existing visibility controls and isolate operations preserve transform edits. Show all / reset restores all captured source-local transforms and visibility.

**Unit warning:** position values remain in source-file units. They are not converted to millimetres by the aggregate longest-extent calibration field. Scale is relative. The editor does not create CAD constraints, modify original source bytes, or make the imported assembly a native editable solid. This is a reversible scene-level transform, not a manufacturing feature-tree operation.

Automated browser coverage edits position, rotation and scale, saves a portable package, reopens it and verifies that the transforms are restored.


## Calibrated GLB export

The imported assembly can be exported as a derived binary GLB after the user supplies a known longest bounding-box extent in millimetres. The exporter removes the viewport-only fit/centering transform on a clone, applies the user-derived metres-per-source-unit factor, and exports visible mesh nodes with their current local transforms.

- Hidden nodes are omitted; use Show/Isolate controls to choose the visible export set.
- Position, rotation and scale edits are included.
- The source asset bytes are not modified.
- The visual X/Y/Z section clipping is not baked into exported geometry.
- Export is mesh interchange in glTF metres, not STEP/native CAD. It carries no parametric feature history, assembly constraints, tolerance validation, material certification or engineering validation.
- The conversion is only as reliable as the user-supplied longest extent. Do not use an unverified dimension as a manufacturing scale.

Browser E2E verifies the GLB container, visible mesh count and edited node transforms after export.
