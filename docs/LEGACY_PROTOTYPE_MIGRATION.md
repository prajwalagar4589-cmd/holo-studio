# Legacy prototype migration register

**Source:** founder-supplied `holo-studio-repo.zip` archive dated 23 December 2026.
**Status:** inspected as a migration input; it has not yet been copied wholesale into this repository branch or re-verified against the current React application.

## What the archive contains

- A standalone `holo-studio-dashboard.html` with Three.js rendering, a nine-part click-pen demo, part list, exploded view, realistic material rendering, section cut, assembly sequence, callouts, BOM, CSV/JSON BOM export, scripted demo mode, model import (STL/GLB/OBJ/JSON), STL export, gesture controls, voice commands and quality modes.
- A local Python `server.py` with text-to-flat, text-to-part and blueprint-to-flat routes. Text generation calls an NVIDIA-hosted model and therefore needs a separately configured key and fresh terms/model availability checks.
- `scan_model.py`, `floorplan_pipeline.py`, `run_local.py` and `train_lora.py` for experimental floor-plan image extraction/training.
- Sample floor-plan JSON prompts and browser end-to-end test scripts.
- A real-estate side-product experiment with furnished sample flat, room checks, flooring changes, first-person walkthrough, wall visibility controls and glasses-style split view.

The archive's own historical notes recorded 62/62 checks for the manufacturing demo at that point. This number is historical only: those checks were not re-run against the current branch or current browser/dependency versions.

## Migration rules

1. Do not discard a working legacy feature until an equivalent modular implementation and regression test exist.
2. Keep manufacturing R&D as the default product surface. Reality Studio remains a separate product route, not a replacement for manufacturing.
3. Preserve the legacy plan schema only behind an adapter; do not couple apartment room objects to manufacturing part objects.
4. Re-run tests from the source archive before relying on its old pass counts.
5. Check licences and provenance before reusing any downloaded model, plan or asset. The archive notes that one third-party pen CAD model was non-commercial; do not use it in a commercial demo without replacing it with an appropriately licensed or original asset.
6. Treat the old AI endpoint, model ID, free-tier terms and blueprint reader as experimental until revalidated. Never commit an API key or customer plan.
7. Avoid committing generated datasets and trained binaries by default; document reproducible download/training steps and required attribution instead.

## Priority migration sequence

- [ ] Bring the legacy dashboard and Python service into a clearly isolated `prototype/legacy/` folder, with dependency and licence notes.
- [ ] Migrate robust STL/GLB/OBJ loaders and STL export into the React workspace; test units, hierarchy, malformed files and large meshes.
- [ ] Port the section cut, realistic material mapping, callouts and scripted engineering demo.
- [ ] Port pinch/grab manipulation through a worker-based tracker with explicit camera lifecycle, calibration, confidence gates and tracking-loss cancellation.
- [ ] Port voice input as an optional command adapter; typed commands must remain available.
- [ ] Migrate the apartment room schema and walkthrough to a separate Reality route.
- [ ] Rebuild the floor-plan pipeline evaluation with held-out dimensioned plans, measured scale/geometry error and provenance.
- [ ] Replace the old model-specific endpoint with the provider-neutral, schema-validated AI job API described in `AI_INTEGRATION.md`.

## Acceptance gate

A migrated feature is complete only when its source is in this repository, the new implementation has automated tests, browser/manual tests are recorded where necessary, known limitations are visible in the UI/docs, and the handoff log links to the commit. Historical screenshots and old test counts are not sufficient evidence.
\n## Modular app migration update — 24 Dec 2026\n\nThe React workbench now includes its own tested STL/OBJ/binary-GLB triangle mesh intake. It preserves per-mesh assembly paths, source provenance and explicit units. This does not migrate the legacy dashboard's old loader implementation; it is a new modular implementation. Native STEP, texture fidelity, advanced glTF features, solid-volume analysis and native-format export remain pending.\n