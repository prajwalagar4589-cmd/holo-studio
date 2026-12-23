# Development

Use Node 20 or newer and Python 3.12 or newer.

1. Run `npm ci`.
2. Run `python service/scene_service.py` in one terminal.
3. Run `npm run dev` in another terminal and open the local URL.
4. Run `npm test`, `npm run build` and `python -m unittest discover -s service` to verify.

The local service binds to loopback and returns a deterministic pen template. It does not call an AI provider. The viewport supports selection, exploded views, simple moves and undo. The gesture mapper is tested independently. Camera capture, model inference, GLB export, blueprint processing, real estate walkthroughs and production hosting remain future work.

Use the Vite proxy for local service requests. Do not expose the development service publicly. Keep credentials in server-side environment variables and out of commits. Before deployment replace the development server with an authenticated production service and add rate limits, tenant isolation and monitoring.


## Manufacturing inspection and measurement

The browser workspace now has a component inspector and a measurement mode. Select a component to inspect its calibrated dimensions, the volume of its current cylinder/frustum representation, estimated mass from a selectable material density, and independent X/Y/Z scale previews. Apply commits scale/material as one undoable scene revision. Named variants are comparison snapshots held in memory for the current session; they can be previewed and then applied.

The known longest-side input defines the scene-to-mm conversion. The reference extent is captured from the original scene geometry, so preview scaling does not move the calibration baseline. Measurement mode assembles the model, then records the Euclidean distance between two clicked 3D surface points. Changing scale or calibration clears existing measurements to avoid stale values.

Run the calculation and scene tests with `npm test`. Current geometry is simplified; volume/mass are only estimates for the rendered primitive. Do not use these outputs as CAD, stress, tolerance, fit or manufacturing validation. Variants are not yet saved to a project file. The React workspace still uses the local deterministic draft service; no hosted AI provider was added by this milestone.


## Preliminary prototype constraint screening

The inspector includes a **Prototype checks** section. Enter the usable X/Y/Z build envelope for a particular machine, optionally enter a minimum external-feature threshold, then run the checks. The result shows calibrated axis-aligned assembly bounds, remaining margin per axis, and any primitive parts below the entered threshold. It uses the current calibration and selected component's what-if scale preview. Changing the scene, calibration or inputs invalidates the previous result.

This is an early screening aid only. It uses the current cylinder/frustum proxy dimensions, not arbitrary imported mesh geometry. It does not analyse wall thickness, holes, overhangs, supports, build-plate rotation/packing, process/material rules, tolerances, strength or actual slicer output. A passing result is not a printability or manufacturability guarantee. See [prototype constraint checks](PROTOTYPE_CONSTRAINT_CHECKS.md).

The founder-provided legacy standalone prototype has been statically audited in [UPLOADED_ARCHIVE_AUDIT.md](UPLOADED_ARCHIVE_AUDIT.md). Its BOM, section-cut, assembly-step and guided-flat features are references for deliberate migration; do not assume they are already implemented in this React workspace.


### Inspector interaction corrections

The stacked follow-up branch recalculates saved variant dimensions and mass from their stored scale/material using the current scene calibration, avoiding comparisons across different calibration baselines. Measurement mode now records a point on pointer-up only when pointer movement stays within a 5 px click threshold; orbit drags should no longer be interpreted as measurement clicks. This behaviour has unit coverage for the click/drag threshold, but pointer capture and OrbitControls still require browser verification.


## Imported triangle-mesh analysis foundation

A new pure module, [`src/meshAnalysis.mjs`](../src/meshAnalysis.mjs), analyses triangulated position/index buffers in calibrated millimetres. It calculates bounds, dimensions and surface area, and only returns volume/mass when the triangle shell is edge-closed and consistently wound. Non-indexed triangle buffers can be welded by coordinate quantization. The module is not yet connected to a file importer or inspector UI; it is the geometry-analysis boundary for a future GLB/glTF, OBJ and STL import workflow. It does not validate self-intersections, vertex-manifoldness, CAD tolerances, shell semantics or source units. See [imported mesh analysis](IMPORTED_MESH_ANALYSIS.md).


## Portable project save and restore

The manufacturing workspace now exports and opens a versioned `.holo.json` project file. The project document stores the current part scene and workspace state: selected part, assembled/exploded view, calibration reference, named variant snapshots, completed point-to-point measurements and entered build-envelope values.

The format is validated before import. It rejects unknown format/schema versions, duplicate or dangling IDs, invalid geometry vectors, unsupported materials, non-positive calibration, malformed measurements and invalid build-envelope values. Files larger than 10 MB are rejected. A failed import leaves the active scene untouched; a successful import starts a fresh undo history at the restored revision.

Use **Save project** to download a portable local file and **Open project** to restore it. This is explicit local file handling: there is no cloud upload, account sync or automatic browser-storage persistence. Imported mesh binary assets are not yet embedded; the current file stores the scene's supported part representation and metadata. See [project file format](PROJECT_FILE_FORMAT.md).
