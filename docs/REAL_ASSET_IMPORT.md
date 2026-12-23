# Real local 3D asset import

## Implemented in this branch

The manufacturing workspace now has a local-file import action backed by Three.js loaders:

- GLB and self-contained glTF 2.0 through `GLTFLoader`.
- OBJ through `OBJLoader`.
- STL (ASCII or binary accepted by the STL parser) through `STLLoader`.

All files pass the shared preflight checks before parsing. External glTF buffer/image URIs are blocked; no remote asset URLs are fetched. OBJ material libraries and texture references are not loaded. STL naturally has no assembly hierarchy.

The imported object is rendered in the existing Three.js viewport. GLTF/OBJ object hierarchy is retained in the loaded Three.js scene graph. The import inspector reports source-coordinate bounds, node/mesh/vertex/triangle counts, file size and viewport fit scale.

## Units and measurements

The source unit is deliberately recorded as **unspecified**. The displayed fit-to-viewport scale is only a visual convenience and must never be treated as a physical unit conversion. Do not use the current pen calibration to claim measurements of an imported file. A separate per-asset unit/axis calibration workflow is required before physical dimensions, volume, mass or manufacturing checks can be trusted.

## Resource and persistence limits

- 50 MB maximum source file size.
- Reject imported scenes above 20,000 nodes, 5 million vertices or 2 million triangles.
- Assets up to 6 MB are embedded in the portable `.holo.json` project file and restored through the same local loader.
- Larger assets can be viewed in the current session, but are **not embedded** in the project; the UI warns when saving. A future manifest/sidecar asset package is needed for large files.
- The project file remains subject to the 10 MB project limit.

## Known limitations

- No source-file hash or cryptographic provenance yet.
- No automatic units or axis inference.
- No per-node component tree/selection/editing controls yet; hierarchy is preserved in the underlying GLTF/OBJ object graph.
- Imported meshes are connected to the triangle-mesh analyser for source-unit surface area, conservative volume and edge/winding diagnostics. The results are not yet connected to BOM/material mass because source units and density are unknown.
- OBJ MTL and texture sidecars are not loaded.
- External glTF resources are intentionally rejected.
- No browser E2E with licensed real GLB/OBJ/STL fixtures has yet been run.
- Parser resource limits are checked after parsing as well as at file-size preflight; hostile-file sandboxing and worker isolation remain future hardening work.

## Verification

Run `npm test` and `npm run build`. Add browser tests with small redistributable fixtures for all four formats, hierarchy preservation, invalid geometry rejection and save/reopen of an embedded asset before describing the workflow as production-ready.
