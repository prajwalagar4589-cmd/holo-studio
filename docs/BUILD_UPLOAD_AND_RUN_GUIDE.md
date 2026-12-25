# Holo Studio — Repository, Build, Upload and Run Guide

**Last updated:** 24 December 2026  
**Audience:** Founder and future contributors  
**Status:** Current integrated prototype instructions. This is not a claim that Holo Studio is production-ready.

This guide describes the current React application, local Ollama services, wearable activation/gesture prototype, property workflow, GitHub review branches and release limitations.

## 1. Repository source of truth

The private GitHub repository is the source of truth. Do not treat a downloaded ZIP, a local folder or an agent's separate copy as canonical.

Current development branch:

`codex/complete-software-build-2026-12-24`

Open draft pull requests:
- [PR #15 — Codex integration onto Freecode's integrated workspace](https://github.com/prajwalagar4589-cmd/holo-studio/pull/15), base `freecode/integrated-workspace`.
- [PR #16 — Full candidate against main](https://github.com/prajwalagar4589-cmd/holo-studio/pull/16), base `main`.

Both PRs are deliberately draft and unmerged. PR #14, the earlier standalone activation-only draft, was closed as superseded. Do not merge either active PR without Claude/Freecode review and founder approval.

### Important paths

| Path | Purpose |
|---|---|
| `src/main.tsx` | Main React workspace and R&D/property integration |
| `src/handTracking.ts` | MediaPipe hand tracking, camera selection and stream lifecycle |
| `src/gestures.mjs` | One-hand and two-hand gesture sessions |
| `src/domain/scene/` | Canonical scene schema, validation, conversion, commands and portable project support |
| `src/assetLoader.ts`, `src/meshAnalysis.mjs` | Local GLB/glTF/OBJ/STL import and analysis |
| `src/property/` and `src/domain/property/` | Floor-plan tracing, scale calibration, property geometry, scan preview and first-person navigation |
| `service/scene_service.py` | Loopback-only local Ollama text/vision adapter |
| `tests/` | Node unit tests and browser E2E |
| `service/test_scene_service.py` | Python service tests |
| `docs/hardware/prototype-1-wearable-interaction.md` | Low-cost first-build camera and activation module specification |
| `docs/LOCAL_AI_DRAFTING.md` | Local Ollama drafting and refinement setup |
| `PROJECT_STATUS.md`, `PENDING_WORK.md` | Current status and remaining work |
| `docs/AI_AGENT_HANDOFF.md` | Append-only collaboration and handoff log |
| `claude-build/` | Preserved standalone Claude reference implementation; not the current React app entry point |
| `.github/workflows/ci.yml` | GitHub Actions verification |

### The current Python service

`service/scene_service.py` is the backend used by the React app. It binds to `127.0.0.1:8000` and calls Ollama on the same computer:
- `POST /draft`: local text-to-parametric concept drafting and revision.
- `POST /property/draft`: opt-in local Gemma 3 vision proposal of normalized room polygons from a floor-plan image.
- `GET /health`: local health check.

The separate `claude-build/server.py` belongs to the archived standalone dashboard. It is not the current React backend. Do not start both services on port 8000.

## 2. Windows prerequisites

Install:
- Git for Windows.
- Node.js 20 or newer (npm included).
- Python 3.12 or newer.
- Ollama for local AI features.
- Chrome or Edge with WebGL support.
- A webcam/USB camera for gesture testing.

Check in PowerShell:

```powershell
git --version
node --version
npm --version
py -3 --version
ollama --version
```

The core React app can run without Ollama, but local AI drafting and floor-plan vision will not work unless Ollama is running with the required models. No Docker, paid API key or cloud AI account is required for the current local prototype.

## 3. Get the current development branch

Because the active work is not merged into `main`, clone the development branch explicitly:

```powershell
cd $HOME\Documents
git clone --branch codex/complete-software-build-2026-12-24 https://github.com/prajwalagar4589-cmd/holo-studio.git
cd holo-studio
```

The repository is private; GitHub requires an authenticated account with access. Never paste a GitHub token into a source file or commit it.

If the folder already exists:

```powershell
git fetch origin
git switch codex/complete-software-build-2026-12-24
git pull --ff-only
git status
```

Do not force-push the shared branch or overwrite commits from Freecode/Cursor/Claude. Check the current branch and GitHub state before editing.

## 4. Install JavaScript dependencies

From the repository root:

```powershell
npm ci
```

Use `npm ci` so the dependency lockfile remains authoritative.

The Python service uses only the Python standard library. No `pip install` is required for the current scene/vision adapter.

## 5. Prepare Ollama

Start Ollama if it is not already running. In a separate PowerShell window:

```powershell
ollama list
```

The UI currently uses:
- `llama3.1:latest` — local text-based parametric concept drafting/refinement.
- `gemma3:4b` — local text drafting and image-capable floor-plan room suggestions.

If a model is missing, install it explicitly:

```powershell
ollama pull llama3.1:latest
ollama pull gemma3:4b
```

Model downloads can be several gigabytes. They are not required just to open the React workspace, but they are required for the corresponding AI features. No AI request should be sent to a cloud provider by this service.

## 6. Run the application

Use two PowerShell windows. Run both commands from the repository root.

**Terminal 1 — local Python/Ollama adapter:**

```powershell
py -3 service/scene_service.py
```

Leave this terminal running. Check:

```text
http://127.0.0.1:8000/health
```

Expected response:

```json
{"status":"ok"}
```

**Terminal 2 — React/Vite application:**

```powershell
npm run dev
```

Open the URL printed by Vite, normally:

```text
http://127.0.0.1:5173/
```

The Vite proxy forwards `/api/draft` and `/api/property/draft` to the local Python service. Keep both terminals running while using AI features.

Stop a service with `Ctrl+C` in its terminal.

## 7. Current prototype workflows

### Manufacturing R&D and wearable activation

1. Launch the app manually. It starts in Standby.
2. Use the on-screen activation test control (double-click) or press `Ctrl + Alt + Shift + H` twice.
3. Select the camera input before starting tracking.
4. Enable/disable two-hand scaling before activation. The setting is locked while tracking is active.
5. Start gesture tracking and allow camera permission. A live preview uses the same camera stream as MediaPipe; it is removed when tracking stops.
6. Point/dwell to select, pinch-drag to move, open hand to toggle explode. If two-hand scaling is enabled, select a part first, pinch with both hands and move apart/together; release both hands to commit.

The physical shirt-mounted USB double-click module is not yet connected. A future USB-HID controller can emit the same keyboard chord. The app does not automatically launch from a powered-off laptop.

### Local AI concept drafting and refinement

In Manufacturing R&D:
- Enter a design prompt and choose an installed local model.
- The current generator supports frustum, cylinder, box and sphere primitives.
- Enable **Refine current assembly** to send the current supported parametric parts as context for a revision.
- Review the full proposal and explicitly Accept or Discard it.

AI dimensions/materials are illustrative proposals, not verified CAD, engineering calculations or manufacturing approval.

### Floor-plan room suggestions and property draft

In the Real-estate Studio:
1. Load a PNG/JPEG/WebP floor plan in the tracing editor.
2. Choose **Suggest rooms with local AI · Gemma 3** only if you want local vision assistance. The selected image is sent to the loopback Ollama service on this computer; it is not sent to a cloud model.
3. Review the amber polygons. Add suggestions to the room list or discard them.
4. Select a room and drag its amber vertex handles to correct the outline.
5. Calibrate using a dimension you know in the real world. AI does not infer metric scale.
6. Trace doors/windows manually and build the 3D property draft.
7. Use the first-person walkthrough to inspect the generated room geometry.

The floor-plan workflow does not reconstruct unseen surfaces, infer materials or create a photorealistic environment from ordinary photographs.

### Existing 3D scans/models

The property evidence panel can preview existing GLB/glTF/OBJ/STL models locally with orbit/zoom controls. This displays an existing mesh; it does not create a scan from photographs or align it automatically to a floor plan.

### Audio

The first build can use the laptop microphone and speakers. The app includes a local microphone-level test and a speech-output test. Local speech-to-text and voice-command transcription are not implemented yet. An earpiece can be tested later as a selectable input/output device.

### Saving projects

- **Export scene** saves the canonical scene JSON only.
- **Save portable project** creates a `.holo.zip` containing the canonical scene and, when present, the original imported mesh asset with SHA-256 verification.
- Open portable projects only from trusted sources. The package parser validates entry names, sizes, schema and asset hash before replacing the current scene.

## 8. Run tests and build

From the repository root:

```powershell
npm test
npm run build
py -3 -m unittest discover -s service -p "test_*.py"
```

At the latest recorded CI verification (run #1055):
- 196 Node tests passed.
- 16 Python tests passed.
- TypeScript check and Vite production build passed.
- Browser E2E passed.

To run the browser E2E locally, install Playwright temporarily:

```powershell
npm install --no-save --no-package-lock playwright@1.55.0
npx playwright install chromium
node tests/browser/import.e2e.mjs
```

The E2E script starts Vite and uses mocked local AI/vision responses. It verifies UI contracts and end-to-end browser workflows; it does not prove real Ollama model accuracy or physical camera behavior.

## 9. Upload changes to GitHub safely

Use feature branches and pull requests:

```powershell
git status
git switch -c feature/short-description
# Edit files, then run tests/build.
git add .
git diff --cached
git commit -m "Describe the change"
git push -u origin feature/short-description
```

Before committing:
- Confirm `.env`, API keys, access tokens, private floor plans, customer scans and personal data are not staged.
- Review `git status` and the staged diff.
- Do not commit `node_modules/`, `dist/`, caches, raw customer data or unlicensed datasets.
- Never force-push a shared branch or overwrite another agent's work.
- Record what changed, what was tested and what remains unverified in `docs/AI_AGENT_HANDOFF.md` and the status/backlog files.

## 10. What is still not finished

The current software is a prototype foundation, not a finished customer product.

- Physical chest/collar camera framing, wearable clip and USB double-click controller have not been tested.
- Two-hand tracking thresholds, occlusion, latency and target-laptop performance need real-device evaluation.
- Real Ollama/Gemma inference quality and latency have not been benchmarked on the founder's laptop.
- Local speech-to-text/voice-command engine is not implemented.
- Mechanical blueprint-to-CAD reconstruction, holes, threads, joints, constraint solving and engineering validation are not implemented.
- Photo-to-3D/photogrammetry/NeRF reconstruction is not implemented; the property scan view only displays an existing mesh.
- Property room polygons, wall dimensions, openings and materials still need validation against real plans and site measurements.
- Production authentication, multi-user storage, secure deployment, retention/deletion controls, monitoring and backups are not implemented.

Do not deploy the current prototype as a public customer service.

## 11. Release and deployment boundary

A production release requires more than the Vite `dist/` folder:
- HTTPS hosting and a production backend.
- Authentication, project storage and access controls.
- Secure file storage, deletion and retention policies.
- Background processing for long-running AI/image/geometry jobs.
- Monitoring, rate limits, backups and recovery.
- Licence review for models, datasets, CAD assets, fonts and dependencies.
- Security review of every file parser and local/remote AI integration.

The current Vite proxy and Python service are development tools, not production infrastructure. Do not expose the Python service publicly.

## 12. Source-of-truth documents

- [Project aim and objectives](../AIM_AND_OBJECTIVES.md)
- [Rules and regulations](../RULES_AND_REGULATIONS.md)
- [Pending work and roadmap](../PENDING_WORK.md)
- [Current project status](../PROJECT_STATUS.md)
- [Development quickstart](development.md)
- [Local AI drafting and refinement](LOCAL_AI_DRAFTING.md)
- [Prototype 1 hardware specification](hardware/prototype-1-wearable-interaction.md)
- [Import manifest](IMPORT_MANIFEST.md)
- [Real-estate walkthrough specification](REAL_ESTATE_WALKTHROUGH_SPEC.md)
- [First-person navigation specification](FIRST_PERSON_NAVIGATION_SPEC.md)
- [Property reconstruction pipeline](PROPERTY_RECONSTRUCTION_PIPELINE.md)

Update this guide whenever commands, service wiring, branch strategy or release architecture changes. Do not leave obsolete run instructions in the root README.


## Hosted preview without downloading the application

The Render deployment is a static browser preview. Connect the repository in Render using the Blueprint in render.yaml; detailed steps are in deployment.md. Once deployed, open the HTTPS URL from a browser. The hosted UI does not include a cloud AI backend.

For local AI from the hosted page, start Ollama and the local companion on the same computer as the browser:

    $env:HOLO_ALLOWED_ORIGINS="https://holo-studio-preview.onrender.com"
    py -3 service/scene_service.py

Use the exact deployed origin. The local service remains bound to 127.0.0.1 and rejects browser origins that are not explicitly allowlisted. Do not expose port 8000 to the internet or change CORS to wildcard. Camera gestures also require the browser and camera to be on the same computer.
