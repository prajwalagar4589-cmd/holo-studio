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
- **Tests run:** 9 Node tests; 2 Python service tests; TypeScript TSX syntax transpilation; Python bytecode compilation; legacy dashboard JavaScript syntax check.
- **Status:** Implemented and partially verified. GitHub Actions run `51440326529` at code commit `8c81bb1ca528f8802fadacf144e52eb08d27c488` passed `npm install`, all 9 Node tests, `npm run build` and the Python service tests. This environment itself could not download npm dependencies. The legacy browser E2E harness was not run against this React branch.
- **Limitations:** BOM values and 50 mm/unit calibration are illustrative; printer checks use primitive bounding boxes; local component insertion is not hosted AI; live camera tracking is not integrated in the React workspace; native CAD formats and Reality migration remain pending. The historical dashboard was inspected and catalogued for migration but was not copied wholesale into this branch.
- **Next action:** Run `npm install`, `npm test` and `npm run build` in CI or a developer environment, then browser-test. Next migrate STL/OBJ/GLB import and unit normalization, followed by the AI job contract and gesture worker.
\n## 2026-12-24 — Model import and assembly handling\n\n- Added `src/model-import.mjs`: STL, OBJ and binary GLB parsing, source-unit conversion, world-transform baking, mesh limits, hierarchy path retention and assembly centering.\n- Added triangle mesh rendering and orbit controls; import can replace the current scene or add the imported assembly beside it.\n- Imported mesh bounding dimensions are displayed, but BOM mass/volume/material cost are blank. No bounding-box-to-solid-volume shortcut is used.\n- Added importer tests for multi-mesh hierarchy, unit conversion, STL parsing, OBJ parsing, GLB metre convention and input limits.\n- Remaining: STEP/CAD kernel, textures and advanced glTF features, native mesh export, robust mesh measurements/sectioning, browser/device testing.\n