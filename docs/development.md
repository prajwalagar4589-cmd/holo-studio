# Development

Use Node 20 or newer and Python 3.12 or newer.

1. Run `npm ci`.
2. Run `python service/scene_service.py` in one terminal.
3. Run `npm run dev` in another terminal and open the local URL.
4. Run `npm test`, `npm run build` and `python -m unittest discover -s service` to verify.

The local service binds to loopback and returns a deterministic pen template. It does not call an AI provider. The viewport supports selection, exploded views, simple moves and undo. The gesture mapper is tested independently. Live camera tracking is integrated behind an explicit "Enable camera gestures" button: MediaPipe HandLandmarker runs locally (WASM and model load from CDN on first use), point aims a reticle, dwell or pinch selects, pinch-drag previews a move committed on release, open hand toggles exploded view, and tracking loss cancels the preview. Camera stays off until enabled and must be stopped from the same button. Thresholds are uncalibrated defaults — not yet measured with a real webcam. GLB export, blueprint processing, real estate walkthroughs and production hosting remain future work.

Use the Vite proxy for local service requests. Do not expose the development service publicly. Keep credentials in server-side environment variables and out of commits. Before deployment replace the development server with an authenticated production service and add rate limits, tenant isolation and monitoring.
