# Product roadmap

## Track 1 — Core engineering workspace

- [x] Nine-part parametric demo assembly and exploded inspection.
- [x] Undoable scene editing, component properties and notes.
- [x] Local component-template insertion from text prompts.
- [x] Estimated BOM with CSV export and scene JSON import/export.
- [x] Centre-to-centre measurement and A/B snapshots.
- [x] Preliminary printer-envelope and thin-feature screening.
- [x] STL, OBJ and binary GLB triangle-mesh intake, explicit units, assembly paths and provenance.
- [x] Replace/add assembly import modes, dynamic camera framing and orbit controls.
- [ ] GLB texture/material fidelity and native-format export. Skinned/morph-animated meshes are explicitly rejected until supported.
- [ ] Mesh-aware volume estimation and reliable solid checks.
- [ ] True point-to-point measurement, hide/isolate, section analysis and transform controls.
- [ ] STEP import/export via a selected, tested CAD kernel.
- [ ] Supplier/part-number catalogue and validated material/process cost tables.
- [ ] Browser E2E coverage for all engineering workflows.

## Track 2 — AI-assisted creation and refinement

- [ ] Versioned JSON schemas for scenes, parts, edits, plans and validation reports.
- [ ] Backend job API: create, poll, cancel, retry and retrieve a proposal.
- [ ] Replaceable model-provider adapters; deterministic local fallback.
- [ ] Text-to-part and text-to-assembly generation with preview/accept/reject.
- [ ] Image/drawing extraction with source references, confidence and unresolved assumptions.
- [ ] Blueprint-to-3D pipeline with known-dimension evaluation set and measured geometric error.
- [ ] Conversational edits as validated scene operations; no generated source-code execution.

## Track 3 — Interaction

- [ ] Mouse/keyboard interaction remains complete and accessible.
- [ ] MediaPipe Hand Landmarker in a Web Worker.
- [ ] Opt-in camera permission, visible active state, stop/pause and hidden-tab handling.
- [ ] Low-hand calibration, one-hand mode, smoothing, confidence gates and debounce.
- [ ] Tracking-loss cancellation; preview-only transforms until release.
- [ ] Real-device false-positive, latency and comfort evaluation.

## Track 4 — Holo Reality

- [ ] Migrate apartment walkthrough, room/flooring/furniture tools and plan-check experiment into a separate React route.
- [ ] Add non-rectangular room geometry and better door/window extraction.
- [ ] Evaluate image/scan reconstruction against dimensioned reference flats.
- [ ] First-person walkthrough optimization and mobile continuation.

## Release gates

Do not describe Holo Studio as a production CAD system, engineering validator, AI blueprint converter or reliable gesture interface until the corresponding benchmark and real-device acceptance tests pass. Keep manufacturing and real-estate data separate. Do not commit customer plans or credentials.
