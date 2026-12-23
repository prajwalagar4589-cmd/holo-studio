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
- Chromium browser E2E now exercises generated GLB, instanced GLB (`EXT_mesh_gpu_instancing`), multi-object OBJ, ASCII STL and binary STL fixtures, plus calibration, component editing, project save/reopen and invalid-file failure atomicity. A generated 101-component OBJ fixture exercises hierarchy search beyond the first 100 rows.
- Parser resource limits are checked after parsing as well as at file-size preflight; hostile-file sandboxing and worker isolation remain future hardening work.

## Verification

Run `npm test`, `npm run build` and the GitHub Actions `browser-e2e` job. Current green CI includes 59 Node tests, TypeScript/Vite production build, Python service tests and Chromium browser E2E. This is still prototype validation, not production or CAD certification.


## Current geometry-analysis caveat

Imported assemblies often contain multiple independent closed solids. Their triangle winding conventions can differ even when each solid is internally consistent. Aggregate signed-volume summation would allow opposite orientations to cancel. The analyser now identifies connected triangle components and sums the absolute signed volume per component, while retaining edge-closure and per-edge winding checks. If more than one disconnected shell is present, the inspector warns that nested cavity relationships are not inferred; nested shells can therefore be over-counted. Do not interpret this as certified solid-volume or mass calculation.


## Imported component editing and project persistence

- The hierarchy navigator supports text search and paginated display (100 rows per page), so assemblies larger than 100 nodes remain navigable without mounting every row at once.
- Selecting a hierarchy node exposes visibility and local transform controls: position, Euler rotation in degrees, and scale. Scale must remain positive and no greater than 1000; positions and rotations have finite safety bounds.
- For an `InstancedMesh`, the local transform affects the entire instanced group. Individual instance editing is not implemented.
- Visibility is a viewport presentation setting. Hidden components remain included in aggregate geometry counts and measurements; hiding does not delete or exclude parts from manufacturing analysis.
- Component overrides are saved as stable child-index paths from the imported asset root. Project restore validates the override data, loads the embedded asset and applies all overrides before replacing active workspace state. A path mismatch or invalid override therefore leaves the active workspace unchanged.
- Only local node transforms/visibility are editable. Vertex-level CAD editing, re-parenting, mesh boolean operations, external CAD export, and sidecar packaging for assets above 6 MB remain future work.
- Source-unit calibration remains tied to the original file dimensions. Component transforms update assembly measurements under that same source-unit scale; they do not redefine the calibration reference.


## Imported mesh BOM draft

- A mesh-level bill-of-materials panel lists each imported mesh node with its hierarchy path, effective quantity, vertex count, triangle count and own visibility state. `InstancedMesh` quantity is its instance count, so one shared geometry instanced N times contributes N units and N-fold triangle/vertex counts.
- Hidden nodes remain in the BOM and geometry totals; hiding is presentation-only. The currently selected asset material is shown as a user-supplied global material choice, not inferred per component.
- CSV export quotes fields and prefixes spreadsheet formula-leading text (including whitespace-prefixed formulas) to reduce CSV injection risk.
- This is a **draft quantity schedule**, not a costing system. It does not group duplicate names, infer material per part, calculate procurement yield, scrap, process cost, supplier pricing or verified mass per row.


## Source provenance and embedded-asset integrity

- When Web Crypto is available, the importer computes SHA-256 over the exact original file bytes and displays a short fingerprint in the inspector. The optional full hash is saved in the `.holo.json` asset manifest.
- On project reopen, the embedded asset is re-imported and its freshly computed hash is compared with the manifest before the active workspace is replaced. A mismatch rejects the project open, preserving the current workspace.
- Older project files without a source hash remain supported. If Web Crypto is unavailable, import continues with a visible warning and the hash field is omitted.
- This hash establishes byte-level identity for the embedded source asset; it is not a digital signature, publisher identity, or tamper-proof trust chain for the project document as a whole.


## Portable project packages for large assets

- `.holo.json` continues to embed assets only up to 6 MB, and the manifest/parser remains capped at 10 MB. Use **Save portable package** to export a `.holo.zip` containing `project.holo.json` plus the original source file as `assets/source.<format>`; this avoids base64 expansion and supports the existing 50 MB per-asset import limit within a 60 MB package cap.
- The package uses ZIP STORE (no compression) so the app needs no third-party ZIP runtime dependency. The reader intentionally accepts only this project's safe uncompressed package format; it rejects unsupported compression, duplicate entries, path traversal, inconsistent local/central headers, CRC mismatches, unreferenced/overlapping data, and size/entry-limit violations.
- Opening a package parses and validates the manifest, verifies the referenced source hash when available, loads geometry and applies component overrides before replacing the active workspace. `.holo.json` files that reference an external sidecar are rejected with a direction to open the `.holo.zip` package instead.
- **Verification:** unit tests cover ZIP round-trip, corruption, unsafe paths and compression rejection. GitHub Actions run #872 passed 70/70 Node tests, TypeScript/Vite build, Python service tests and Chromium E2E using a generated OBJ larger than 6 MB; the test exported the `.holo.zip`, inspected its manifest and binary sidecar, reopened it in the app, verified restored geometry/hash, then corrupted a sidecar byte and confirmed CRC rejection without replacing the active asset.
