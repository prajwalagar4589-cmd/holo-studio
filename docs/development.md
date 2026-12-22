# Development

Use Node 20 or newer and Python 3.12 or newer.

1. Run `npm ci`.
2. Run `python service/scene_service.py` in one terminal.
3. Run `npm run dev` in another terminal and open the local URL.
4. Run `npm test`, `npm run build` and `python -m unittest discover -s service` to verify.

The local service binds to loopback and returns a deterministic pen template. It does not call an AI provider. The viewport supports selection, exploded views, simple moves and undo. The gesture mapper is tested independently. Camera capture, model inference, GLB export, blueprint processing, real estate walkthroughs and production hosting remain future work.

Use the Vite proxy for local service requests. Do not expose the development service publicly. Keep credentials in server-side environment variables and out of commits. Before deployment replace the development server with an authenticated production service and add rate limits, tenant isolation and monitoring.


## Windows PowerShell quickstart

From the repository root, install Node.js 20+ and Python 3.12+, then run:

```powershell
npm ci
```

Terminal 1:

```powershell
py -3 service/scene_service.py
```

Terminal 2:

```powershell
npm run dev
```

Open the URL printed by Vite (normally `http://127.0.0.1:5173/`). Check the local service at `http://127.0.0.1:8000/health`.

Run all current checks:

```powershell
npm test
npm run build
py -3 -m unittest discover -s service -p "test_*.py"
```

The service in `service/` is a deterministic pen-template adapter, not an AI model. The separate imported dashboard server in `claude-build/server.py` is not used by this React quickstart.

For cloning, branch/PR upload, production build and the eventual release/deployment checklist, read [BUILD_UPLOAD_AND_RUN_GUIDE.md](BUILD_UPLOAD_AND_RUN_GUIDE.md).

## Manual floor-plan tracing to property draft

The Real-estate Studio now has a local tracing editor described in [PROPERTY_PLAN_TRACE_EDITOR.md](PROPERTY_PLAN_TRACE_EDITOR.md). It accepts a signature-checked PNG/JPEG/WebP image, calibrates from user-known dimensions, lets the user trace room polygons, builds metric room/wall geometry, and supports manual door/window spans on the generated wall overlay. The resulting property is passed into the existing viewport and first-person controller; the entry camera starts inside the selected room.

This is a manual, session-only geometric workflow. It does not perform AI room segmentation, OCR, automatic door/window detection, photo reconstruction or photorealistic rendering. The image is not uploaded. Browser E2E and real-property validation remain pending.
