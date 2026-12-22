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
