# AI Agent Handoff Log

## Operating protocol

1. Read `RULES_AND_REGULATIONS.md`, `README.md` and the relevant technical specs before editing.
2. Check the latest branch and commits before making changes. Do not assume unpushed work is visible.
3. Use focused branches. Do not force-push or overwrite another agent's work.
4. Append dated handoffs; never rewrite another agent's entry.
5. Record exact files, tests run, evidence, limitations and next action.
6. Push work and provide a commit/PR link before calling a handoff complete.
7. Do not claim tests passed unless they were run. Keep proposals separate from implemented behaviour.
8. Never commit credentials, private customer models, floor plans or personal data.

## 2026-12-24 — Codex — Manufacturing-first product foundation

- **Task:** Reconcile the product implementation with the updated manufacturing R&D direction while retaining the Reality track.
- **Branch:** `codex/manufacturing-rnd-product-foundation`
- **Files changed:** `src/main.tsx`, `src/scene.mjs`, `src/style.css`, `tests/scene.test.mjs`, `tests/gestures.test.mjs`, `service/scene_service.py`, `service/test_scene_service.py`, `README.md`, `docs/PRODUCT_ARCHITECTURE.md`, `docs/PRODUCT_ROADMAP.md`, `docs/LEGACY_PROTOTYPE_MIGRATION.md`.
- **Implemented:** Nine-part parametric pen scene; exploded assembly; inspector and notes; deterministic local component-template insertion; undoable scene edits; estimated BOM and CSV export; scene JSON import/export; centre-to-centre measurement; A/B snapshots; preliminary envelope/thin-feature screening; spring BOM uses a wire-volume approximation rather than the full bounding cylinder.
- **Tests run:** 20 Node tests; 2 Python service tests; TypeScript/Vite production build.
- **Status:** Implemented and CI-verified. GitHub Actions run `51552675093` at code commit `4f3f822da44e38e6025e6e2336756ca6fc7edb1e` passed dependency installation, all 20 Node tests, the TypeScript/Vite production build and both Python service tests. Browser E2E and manual visual QA remain outstanding.
- **Limitations:** BOM values and 50 mm/unit calibration are illustrative; printer checks use primitive bounding boxes; imported mesh mass/volume/cost are deliberately unknown; local component insertion is not hosted AI; live camera tracking is not integrated; STEP/CAD-kernel support and Reality migration remain pending. GLB texture maps are not retained; skinned/morph-animated meshes and external-resource glTF are rejected.
- **Next action:** Browser-test real STL/OBJ/GLB samples and the import/replace/add/undo flows. Then build hide/isolate, true point measurements, section analysis and native CAD/STEP evaluation.

## 2026-12-24 — Model import and assembly handling

- Added `src/model-import.mjs`: STL, OBJ and binary GLB parsing, source-unit conversion, world-transform baking, mesh limits, hierarchy path retention and assembly centering.
- Added triangle mesh rendering and orbit controls; import can replace the current scene or add the imported assembly beside it.
- Imported mesh bounding dimensions are displayed, but BOM mass/volume/material cost are blank. No bounding-box-to-solid-volume shortcut is used.
- Added importer tests for multi-mesh hierarchy, unit conversion, STL parsing, OBJ parsing, GLB metre convention and input limits.
- Remaining: STEP/CAD kernel, textures and advanced glTF features, native mesh export, robust mesh measurements/sectioning, browser/device testing.
