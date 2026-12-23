# Real local 3D asset import

## Implemented in this branch

The manufacturing workspace now has a local-file import action backed by Three.js loaders:

- GLB and self-contained glTF 2.0 through `GLTFLoader`.
- OBJ through `OBJLoader`.
- STL (ASCII or binary accepted by the STL parser) through `STLLoader`.

All files pass the shared preflight checks before parsing. External glTF buffer/image URIs are blocked; no remote asset URLs are fetched. OBJ material libraries and texture references are not loaded. STL naturally has no assembly hierarchy.

The imported object is rendered in the existing Three.js viewport. GLTF/OBJ object hierarchy is retained in the loaded Three.js scene graph. The import inspector reports source-coordinate bounds, node/mesh/vertex/triangle counts, file size and viewport fit scale.

## Units and measurements

The source unit is deliberately recorded as **unspecified**. The displayed fit-to-viewport scale is only a visual convenience and must never be treated as a physical unit conversion. The inspector now accepts a user-provided known longest-side length in millimetres and computes a per-asset scale. A material density can then be selected to produce a rough mass estimate, but only for a mesh whose topology checks allow an enclosed volume. Calibration and density are user assertions, not inferred facts; incorrect inputs produce incorrect results. Axis conventions are not yet inferred or normalized.

## Resource and persistence limits

- 50 MB maximum source file size.
- Reject imported scenes above 20,000 nodes, 5 million vertices or 2 million triangles.
- Assets up to 6 MB are embedded in the portable `.holo.json` project file and restored through the same local loader.
- Larger assets can be viewed in the current session, but are **not embedded** in the project; the UI warns when saving. A future manifest/sidecar asset package is needed for large files.
- The project file remains subject to the 10 MB project limit.

## Known limitations

- No source-file hash or cryptographic provenance yet.
- No automatic units or axis inference.
- A read-only imported component hierarchy navigator is implemented for GLTF/OBJ. It displays up to the first 100 nodes, preserves the complete underlying object graph, and links row selection to the viewport bounds highlight and inspector. Per-node transforms, visibility, rename, drag/reparent and assembly constraints are not implemented.
- Imported meshes are connected to the triangle-mesh analyser. Before calibration, area and volume are reported in source units. After entering a known longest-side length, area/volume are converted to mm²/mm³; selecting a material enables a rough mass estimate only for closed, consistently wound meshes. Disconnected closed shells are summed independently using absolute per-shell volume so opposite winding conventions do not cancel. Nested cavity relationships are not inferred and may be over-counted. These are screening estimates, not CAD validation.
- OBJ MTL and texture sidecars are not loaded.
- External glTF resources are intentionally rejected.
- No browser E2E with generated redistributable GLB/OBJ/STL fixtures has yet been run. Unit tests now cover disconnected closed solids whose winding conventions differ.
- Parser resource limits are checked after parsing as well as at file-size preflight; hostile-file sandboxing and worker isolation remain future hardening work.

## Verification

Run `npm test` and `npm run build`. Add browser tests with small redistributable fixtures for all four formats, hierarchy preservation, invalid geometry rejection and save/reopen of an embedded asset before describing the workflow as production-ready.


## Current geometry-analysis caveat

Imported assemblies often contain multiple independent closed solids. Their triangle winding conventions can differ even when each solid is internally consistent. Aggregate signed-volume summation would allow opposite orientations to cancel. The analyser now identifies connected triangle components and sums the absolute signed volume per component, while retaining edge-closure and per-edge winding checks. If more than one disconnected shell is present, the inspector warns that nested cavity relationships are not inferred; nested shells can therefore be over-counted. Do not interpret this as certified solid-volume or mass calculation.
