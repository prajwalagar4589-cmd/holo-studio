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


## Integrated workspace — 24 December 2026

The integrated branch retains the Manufacturing R&D and Real-estate Studio tabs. Manufacturing R&D includes the canonical scene inspector, local MediaPipe hand tracking, local Ollama concept drafting with accept/discard preview, local GLB/glTF/OBJ/STL import, a mesh BOM CSV export, and canonical scene JSON save/open.

The wearable activation panel accepts a screen double-click test or a USB-HID controller that sends **Ctrl + Alt + Shift + H twice**. The app must already be open. Camera capture remains opt-in and is stopped when entering standby. A camera dropdown supports choosing an external shirt-mounted USB camera. The tracker supports one-hand commands and optional two-hand scaling, but gestures currently map only in Manufacturing R&D.

Audio controls let the user select and locally meter a microphone input; the meter does not record, store, transcribe or transmit audio. A short speech-output test and optional activation/standby speech use the OS default output device. Local speech-to-text is not yet integrated; browser/cloud transcription is intentionally avoided pending a local-engine decision.

The Real-estate Studio supports local evidence preflight, manual floor-plan scale calibration and room/opening tracing, and a full-colour geometric first-person walkthrough. It is not an automatic AI reconstruction pipeline. Photo/scan reconstruction, automatic OCR/segmentation, property gestures, and photorealistic inference remain future work.

The local AI drafting service requires Ollama at `127.0.0.1:11434` and the Python service at `127.0.0.1:8000`. It is local-only and produces limited frustum/cylinder/box/sphere concept geometry with preview/accept/discard and revision context; it does not certify dimensions, fit, strength or manufacturability. Imported assets can be saved in portable .holo.zip packages with SHA-256 verification; scene-only JSON does not embed them.

 
### Experimental local floor-plan vision

In the floor-plan trace editor, the user may explicitly request room-outline suggestions from the local `gemma3:4b` vision model. The image is sent only to the loopback Ollama service, with a 6 MB image limit and PNG/JPEG/WebP signature checks. The service returns normalized room polygons; the editor displays them as amber overlays and requires the user to add or discard them. Calibration, wall verification and door/window spans remain manual. This is a room-outline proposal only, not automatic full 3D/photo/scan reconstruction.

 
The Real-estate Studio can also load an existing GLB/glTF/OBJ/STL scan/model into a separate orbitable preview. This displays supplied mesh geometry only; it does not reconstruct a scan from photographs, infer physical units or align the scan to the traced floor plan. The preview is session-only.

 
Accepted AI room suggestions and manual room traces can be selected and corrected by dragging polygon vertex handles directly on the floor-plan image. Adding AI suggestions preserves existing manual traces; resetting/changing the image cancels any in-flight local vision request.
