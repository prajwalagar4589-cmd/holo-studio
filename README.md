# Holo Studio

Holo Studio is an AI-assisted 3D engineering and visualization workspace. The primary product is a manufacturing R&D workbench: load or create a multi-part concept, inspect components, refine the design, compare variants, review estimated material requirements and export structured handoff data. Gesture interaction is an optional presentation/manipulation layer, not a substitute for precise CAD controls.

**Product priority:** manufacturing R&D first. **Holo Reality** remains a significant second track for turning floor plans and scans into realistic first-person real-estate walkthroughs. The supplied historical dashboard is a migration source; its features must be carried forward deliberately rather than discarded.

## Current React workspace

- Nine-part parametric pen assembly, selectable in a Three.js viewport.
- Exploded view with per-part separation vectors and staged assembly sequence.
- Local deterministic component-template prompts for spring, clicker, clip, grip, button, washer and housing. This is **not hosted AI generation**.
- Undoable scene edits, component properties and notes.
- Estimated bill of materials with dimensions, mass and raw-material cost; CSV export.
- JSON scene import/export (schema v1 read, schema v2 write).
- Native triangle-mesh intake for STL, OBJ and binary GLB, with explicit STL/OBJ units, glTF metre handling, multi-mesh assembly paths, mesh selection, exploded inspection, orbit/pan/zoom and source provenance.
- Replace-scene or add-beside-current import modes; imported meshes remain editable as assembly components and export through scene JSON.
- Centre-to-centre measurement between selected part origins.
- A/B scene snapshots with estimated mass/material-cost deltas.
- Preliminary printer-envelope and thin-feature screening, clearly labelled as estimates.
- Separate Reality Studio entry point; the richer previous real-estate prototype remains a migration target.

## Not yet implemented or verified in the modular React workspace

- Real hand tracking and calibration. The earlier MediaPipe prototype needs a fresh real-hand test on the target laptop.
- Hosted/local generative AI adapters for text, images and blueprints.
- Native STEP import/export, CAD-kernel geometry operations and native-format export. STL/OBJ/GLB intake is now implemented for triangle meshes; GLB texture maps are not preserved; skinned/morph-animated meshes and external-resource .gltf files are rejected with an explanation.
- CAD-kernel geometry, true wall thickness, constraints, tolerance analysis, simulation or production-grade manufacturing checks.
- Full migration of the Reality Studio experience.
- Multi-user workspaces, customer isolation, authentication, audit logs and production hosting.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
npm install
npm test
npm run build
npm run dev
```

Open the local URL printed by Vite. Camera permission is not requested by the current React workspace.

## Architecture direction

- `src/scene.mjs`: renderer-independent scene model, validation, edit operations, deterministic component templates and estimated BOM calculations.
- `src/main.tsx`: React workspace, Three.js viewport, component list, inspector, variants and exports.
- `src/gestures.mjs`: small gesture-mapping primitive; camera/tracker lifecycle is not yet integrated in the React UI.
- `service/`: local deterministic scene template service. It is not generative AI.
- `prototype/legacy/`: reserved migration destination for the earlier standalone dashboard and plan-processing experiments; do not mark a legacy capability as migrated until its source and tests are present here.
- `docs/`: technical contracts, handoffs, evaluation, roadmap and the [legacy prototype migration register](docs/LEGACY_PROTOTYPE_MIGRATION.md).

AI should return a constrained scene representation or validated edit operations. Never execute model-generated source code. A generated scene must be previewed, validated, accepted by a human and saved as an undoable revision. Distinguish inferred dimensions from verified measurements. Provider credentials stay server-side, uploads require consent, and manual editing must remain available during provider outages.

## Engineering honesty

The pen geometry, 50 mm/unit scale, density values and material-cost rates are illustrative demo assumptions. The BOM is not a quote or engineering release. Printer checks use primitive bounding dimensions only. No model is certified manufacturable by these checks. Never claim a test passed unless it was run; distinguish implementation, automated verification, manual verification and untested work.

## Collaboration and repository boundaries

Read `RULES_AND_REGULATIONS.md`, `AGENTS.md`, `CLAUDE.md` and `docs/AI_AGENT_HANDOFF.md` before contributing. Check the latest branch and commits first. Use focused branches, append-only handoffs, run tests and report exact evidence. Business strategy, pricing, market experiments and commercial model updates belong in the separate `holo-studio-business-model` repository; this repository contains product engineering only.

## Next build priorities

1. Run the modular React workspace and CI on a clean machine; add browser-level regression tests.
2. Extend imported assembly handling with robust selection/isolation, true measurements, mesh-aware sectioning and export.
3. Implement proper measure, isolate/hide, section analysis and part-family/variant workflows.
4. Integrate a replaceable AI provider adapter with schema validation, job progress, cancellation and explicit upload consent.
5. Add MediaPipe in a worker with permission lifecycle, low-hand calibration, smoothing, confidence gates and tracking-loss cancellation.
6. Migrate the manufacturing demo and Reality Studio features from the earlier dashboard without losing working behaviour.
7. Add STEP/CAD-kernel support only after selecting and testing a suitable library; keep simulation/viability validation external until reliable.

## Session log

### 2026-12-24 — Codex — Manufacturing-first product foundation

- Reviewed live `main` and the supplied historical project archive before editing.
- Created a focused implementation branch.
- Replaced the four-part scaffold demo with a nine-part parametric assembly and added an engineering workbench, inspector, estimated BOM, scene JSON import/export, measurement, variant snapshots and preliminary prototype checks.
- GitHub Actions run `51552967607` passed `npm install`, all 20 Node tests, the TypeScript/Vite production build and both Python service tests at code commit `5d47c6b3264c8225058fa013b39d3e2f98984440`.
- Browser E2E, real-device camera testing and manual visual QA have not yet been completed. Do not claim a browser-tested release.
- Open items: STEP/CAD-kernel import, hosted AI, real camera integration and full Reality Studio migration.

### 2026-12-24 — Engineering model intake

- Added STL, OBJ and binary GLB triangle-mesh import with 100 MB, 500-mesh and vertex-count guards.
- STL/OBJ units are selected explicitly (mm/cm/m/in); GLB follows glTF metre units and all imports convert to the 50 mm scene unit. Model parsing is local in the browser; external-resource GLB files are rejected.
- Multi-mesh hierarchy paths and source provenance are retained and shown in the inspector; imported assemblies are centered and can replace the scene or be added beside the current assembly.
- Added orbit controls and dynamic camera framing. Imported mesh BOM volume/mass/cost remain unavailable rather than being guessed from a bounding box.
- STEP, native CAD solids, GLB texture maps, skinned/morph-animated geometry, animation, and native-format export remain out of scope for this increment.
