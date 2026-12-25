# Uploaded legacy archive audit

**Audit date:** 23 December 2026  
**Source:** Founder-provided `holo-studio-repo.zip`  
**Status:** Static inspection only. The archive was extracted and inspected locally; it has not been merged into this repository or independently rerun end-to-end.

## What the archive contains

The archive is a separate, older standalone Holo Studio prototype, not a clean snapshot of the current React/Vite repository. Its main components are:

- `holo-studio-dashboard.html`: standalone Three.js dashboard with the pen and flat modes.
- `server.py`, `run_local.py`: local Python server and setup runner.
- `floorplan_pipeline.py`, `scan_model.py`, `scan_model.joblib`, `train_lora.py`: floor-plan conversion, a CPU-trained reader and an optional vision fine-tuning script.
- `plans/clean/`, `pairs/`, `examples/`: plan data, training pairs/images and examples.
- `tests/run_e2e.py`, `tests/launch_test.py`: Playwright browser test harness and a fake-model test server.
- `docs/screenshots/`: screenshots of the legacy pen and flat interface.

The extracted archive is approximately 70 MB. The plan data occupies approximately 24 MB, training-pair data/images approximately 8.9 MB, and `scan_model.joblib` approximately 1.3 MB. These assets are intentionally not copied into the current source branch by this audit.

## Useful product capabilities found

The legacy README and source describe a richer manufacturing demo than the current React/Vite prototype:

- Nine-part click-pen assembly with a mechanism.
- Material, dimensions, estimated mass and raw-material cost in a bill of materials.
- CSV and JSON bill-of-materials/assembly export.
- Realistic material mode, section cut, step-by-step assembly and hover callouts.
- Voice command handler, built-in part library and an AI-backed unknown-part route.
- STL/GLB/OBJ loading paths and STL export.
- A sample flat workflow with furnishing, flooring, open walls, room plan checks and a guided room tour.
- Lite/Auto rendering quality modes and an optional glasses side-by-side view.

These are legacy prototype capabilities described in its README and automated test script. They are not automatically present in the current React app, and the archive's README status claims have not been independently reproduced in this audit.

## Screenshot observation

The included pen screenshot shows the older dashboard's parts list, exploded pen and control bar. The furnished-flat screenshot shows a wireframe/dollhouse-style flat with simplified furniture blocks. It is useful as a functional prototype reference, but it does not demonstrate photorealistic property reconstruction or a continuous first-person walk through a scanned real property.

## Test evidence and caveats

- `tests/run_e2e.py` is a Playwright browser suite that starts the local server with a fake NVIDIA model. It needs Playwright/Chromium and either network access to its Three.js/MediaPipe CDN dependencies or a correctly populated offline library directory.
- The README reports 62/62 checks passed in a prior run. Static inspection finds 62 calls to the `check(...)` helper (63 textual `check(` matches including the helper definition). This audit did not rerun those browser checks.
- Real webcam/human-hand use, the founder's laptop, a live AI provider, GPU fine-tuning and real customer CAD were explicitly listed as untested in the archive README.

## Data, licensing and security

- The archive README states that ResPlan data is CC BY 4.0 and its code is MIT. Verify the upstream licence/version and preserve required attribution before any reuse or redistribution.
- The archive README identifies the GrabCAD retractable-pen model as CC BY-NC. Treat it as private/non-commercial testing material only; do not use it in commercial demos, sales material or shipped assets without a different licence.
- CubiCasa5K is explicitly marked as licence-unverified in the archive README. Do not train on or redistribute it until rights are confirmed.
- The archive's `.gitignore` is much narrower than the current repository's security rules. The archive's `push_to_github.sh` changes the `origin`, renames the current branch to `main` and pushes `main` directly. Do not run it in the current collaboration workflow.
- The archive's local Git metadata contains a single `main` commit and no configured remote. It is not evidence of a current pushed branch or a safe merge base.

## Integration recommendation

Treat the archive as a reference implementation and preserve its useful workflows while migrating deliberately into the canonical React scene architecture. Do not copy its data/model binaries wholesale. First select the highest-value manufacturing workflows (BOM, assembly steps, section view, demo script), define clean data contracts, replace non-commercial demo assets, and port one capability at a time with tests. Keep the real-estate legacy workflow as a reference, but continue the separate requirement for full-colour AI reconstruction and continuous first-person navigation; the included screenshots do not satisfy that bar.
