# Imported triangle-mesh analysis

**Status:** Implemented as a pure analysis module with unit tests. It is not yet wired to the file picker/importer or the React inspector.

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
