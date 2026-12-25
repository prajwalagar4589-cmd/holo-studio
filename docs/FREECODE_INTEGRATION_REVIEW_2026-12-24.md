# Freecode integration review — PR #16 baseline (2026-12-24)

Requested by founder: make PR #16 (`codex/complete-software-build-2026-12-24`,
head `1e8243b`) the single integration target; review it; keep building until
complete. Manufacturing-first priority preserved; Real Estate Studio kept.

## Verified independently (this workspace, cloned PR #16 tree)

- `npm ci && npm test` — **196/196 JS tests pass**
- `python3 -m unittest discover -s service` — **16/16 Python tests pass**
- `npm run build` — passes (main chunk ~1.17 MB / 329 kB gzip, handTracking
  split out; large-chunk warning only)
- PR body claims (gestures/MediaPipe, Ollama drafting + vision, portable
  `.holo.zip`, property tracing + first-person walkthrough) are backed by
  substantial domain modules under `src/domain/scene` + `src/domain/property`
  and matching test files. CI run #1055 per `PENDING_WORK.md` also green.

## What PR #16 superseded from the earlier cloud copy

The prior cloud copy had built a parallel legacy layer (schema v1 `schema.mjs`,
legacy BOM/STL/GLB, Worker template, room builder). PR #16's canonical scene
(`schemas/scene-0.1.0.schema.json`, `src/domain/scene/validateScene.mjs`,
commands, portable packages) + property tracing supersede all of it. Those
legacy files and their tests were **retired** in this workspace rather than
merged, to avoid two competing scene models — the exact integration risk the
founder flagged.

## Ported onto the canonical scene this round

Missing-from-PR#16 quality features from the cloud copy, rebuilt on its model:

- `src/domain/scene/scenePreflight.mjs` — STEP-style preflight on canonical
  entities (materials, thin features, inferred-geometry provenance warnings,
  interpenetration). UI panel in the R&D workspace.
- `entity.resize` / `entity.rename` scene commands (+ validation, immutability).
- `src/domain/assembly/sequencedExplode.mjs` — staggered assembly-sequence
  playback (Play/Pause/Restart/Step) over PR #16's exploded endpoints.
- Viewport tools in `src/main.tsx`: measure (click two surface points →
  distance/Δ), camera presets + auto-rotate + focus, PNG screenshot,
  per-part hide/isolate in the model hierarchy, numeric inspector
  (name/position/size), and **Redo** (Ctrl+Shift+Z-equivalent button; history
  now keeps a future stack — note: only the new `pushScene/undoScene/redoScene`
  paths maintain it; older direct `setHistory` call sites still clear-by-omission
  is *not* guaranteed — see limitations).
- `vite.config.ts` preview host allow-list (cloud preview only; proxy kept).

## Combined verification after merge

- `npm test` — **210/210 pass** (196 PR #16 + 14 ported/cloud: measure, history,
  camera maths, canonical-port)
- Python — **16/16 pass**
- `npm run build` — passes
- Preview — HTTP 200; WebGL interactions (measure clicks, camera moves) remain
  unverified in the no-WebGL test browser; logic is unit-tested.

## Remaining gaps (from PR #16's own backlog — unchanged, honestly listed)

- Browser E2E (`tests/browser/import.e2e.mjs` exists) not run in this
  environment (no Playwright/Chromium here) — still needs a configured run.
- Real Ollama/Gemma inference, webcam/gesture accuracy, USB-HID button,
  microphone/STT, and target-laptop performance all unverified — founder's
  Windows machine is the test bed.
- AI room-polygon editing/benchmarks, photo/scan reconstruction pipeline,
  first-person collision polish — spec'd backlogs in `PENDING_WORK.md`.
- History future-stack: PR #16's many direct `setHistory([...history, next])`
  call sites don't push onto the future stack, so Redo is best-effort until
  those sites route through `pushScene`. Flagged for the next integration pass.
- Still cloud-only: none of this workspace's changes are on GitHub yet.
  Push path = Desktop clone (`C:\Users\Prajwal\holo-studio\holo-studio`)
  → copy this tree → reconcile against PR #16 head → dedicated branch
  `freecode/cloud-build-2026-12-23` (see `docs/PUSH_HANDOFF.md`, updated below).

## Recommendation

Keep PR #16 as the integration target. Next highest-value software work:
(1) route all history mutations through one push/undo/redo helper;
(2) run the Playwright E2E in CI/Windows and record results;
(3) founder-machine smoke tests (Ollama draft + vision, camera gestures);
(4) only then widen features (holes/plates/shafts primitives, STT choice).

## Addendum — history unification + primitives (2026-12-24 sprint, Freecode)

- **History unified:** all scene mutations now route through a single `pushScene`
  (defined before `commitGesturePreview`, clears the future/redo stack). Only the
  initializer, `pushScene`, undo and redo touch `setHistory` directly. Verified:
  `npm test` 213/213, Python 18/18, `npm run build` passes, preview HTTP 200.
- **New allowlisted primitives** `plate` / `shaft` / `hole` (plus existing
  frustum/cylinder/box/sphere) across `src/scene.mjs`, `src/manufacturing.mjs`,
  canonical `entity.add` command (`src/domain/scene/commands.mjs`, also allowed in
  AI proposals), preflight hole-host checks, renderer (hole = red open cylinder
  marker), Add-part inspector panel, `convertLegacyParts` host bridge, and Python
  `service/scene_service.py` validation (plate thinness, shaft/hole diameter
  equality, hole host must exist and contain the marker centre).
  Holes are zero-volume annotations, never solid geometry; `entity.add` rejects
  unknown fields/shapes/materials and duplicate IDs.
- Still unverified on real hardware: WebGL picking/camera in the test browser,
  live Ollama/Gemma, webcam gestures. Founder's Windows machine remains test bed.

## Addendum 2 — slot, remove/duplicate, STL export (2026-12-24 sprint continues)

- **`slot` primitive** added end-to-end (completes PENDING_WORK: holes, slots,
  shafts, plates): `[width, length, width]`, length ≥ width, zero-volume marker
  requiring a host. Mirrored in `src/scene.mjs`, `src/manufacturing.mjs`,
  `entity.add`, preflight (`hole-outside-host`/`hole-no-host` now cover slots),
  renderer (red open cylinder), Add-part panel, and Python service validation.
- **`entity.remove` / `entity.duplicate`** canonical commands: remove deletes a
  part's subtree plus any hole/slot markers hosted on it (scene never dangles);
  duplicate deep-copies with a fresh ID and positional offset. UI buttons in the
  numeric inspector plus keyboard shortcuts: Delete/Backspace removes, Ctrl+Z
  undo, Ctrl+Y / Ctrl+Shift+Z redo (all ignored while typing in fields).
- **Parametric STL export** (`src/domain/scene/exportStl.mjs`): binary STL of
  solid primitives (box/plate/frustum/cylinder/shaft/sphere) with transforms
  applied; hole/slot markers are *reported as skipped* in the status message,
  never silently exported or dropped. Honest limit in UI copy: markers are cut
  annotations — subtract in CAD; not boolean CSG, not certification.
- Verified: JS 217/217, Python 19/19, build passes, preview HTTP 200.
- Still hardware-unverified: WebGL picking/camera in test browser, live
  Ollama/Gemma, webcam gestures. All changes remain in this workspace only.

## Addendum 3 — integrated upstream PR stack #17–#22 (2026-12-24)

Founder asked to access the updated GitHub repo. Findings:
- `main` (b1c48b9) is still docs-only; PR #16 (1e8243b) is still open/unmerged.
- Six newer Codex PRs stack on PR #16: #18 API hardening, #19 mesh analysis,
  #20 assembly visibility, #21 section cuts, #22 chest-camera framing
  (tip `chest-camera-framing-calibration@3ac3348`). PR #17 targets `main`
  directly and does NOT contain PR #16's head — it is a parallel line.
- This workspace checked out the #22 tip (93 commits past PR #16) and reapplied
  the Freecode sprint (history unification, primitives, STL export) on top.
  Conflicts resolved keeping both sides: upstream `createClippingRenderer`
  (now also `preserveDrawingBuffer` so screenshots still work) + our
  `pushScene`/node-override lines; upstream `.camera-framing` CSS + ours.
- Verified after merge: JS 238/238, Python 19/19, build passes, preview HTTP 200.
- Backup of pre-merge workspace: `/tmp/backup-workspace/` tar (session-local);
  stash `freecode sprint before PR17-22 integration` also retained.
