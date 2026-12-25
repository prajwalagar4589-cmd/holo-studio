# Freecode Source Provenance & Integration Report

**Date:** 23 December 2026
**Author:** Freecode (cloud workspace)
**Status:** Working brief per founder handoff of 23 Dec 2026. GitHub repository
`prajwalagar4589-cmd/holo-studio` is **not accessible** from this workspace
(unauthenticated checks return 404; the repository appears private). Nothing
in this document claims the GitHub `main` branch, branches, or PR #10
(`FREECODE_START_HERE.md`, `docs/PRODUCT_READINESS_MASTER_PLAN.md` on
`codex/publish-product-roadmap`, open and unmerged) have been seen, merged,
or synchronized.

## 1. Exact source present in this workspace

This workspace contains **one** copy of Holo Studio: the React/Vite
pen-prototype scaffold, plus the changes Freecode made on 23 Dec 2026.
It does **not** contain the standalone Three.js dashboard archive, a
`claude-build/` directory, any E2E/Playwright suite, or PR #10 files.

Verified file inventory (paths relative to workspace root):

| Path | Role |
|---|---|
| `index.html`, `vite.config.ts`, `tsconfig.json` | Vite app shell |
| `package.json`, `package-lock.json` | Dependencies (below) |
| `src/main.tsx` | React + React Three Fiber pen workspace UI |
| `src/scene.mjs` | Pen scene fixture, `validateParts`, `applyEdit`, `explodedPosition` |
| `src/gestures.mjs` | Pinch-hysteresis gesture mapper |
| `src/style.css` | UI styles |
| `src/worker.ts` | Cloudflare Worker: serves built assets + `/api/draft`, `/api/health` (deterministic template, no external AI) |
| `wrangler.jsonc` | Worker config (assets binding, `./dist`) |
| `service/scene_service.py` | Local loopback-only Python draft service (same template) |
| `service/test_scene_service.py` | Python tests |
| `tests/scene.test.mjs`, `tests/gestures.test.mjs` | Node unit tests |
| `.github/workflows/ci.yml` | CI: `npm install`, `npm test`, `npm run build`, Python unittests |
| `README.md`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `DEEPSEEK.md`, `RULES_AND_REGULATIONS.md` | Governance / collaboration |
| `docs/*.md` | Design docs (business, development, AI integration/evaluation/edit workflow, gesture spec, import/export matrix, performance plan, handoff log) |

### Freecode changes made 23 Dec 2026 (this workspace only, not on GitHub)

- Orbit controls for the 3D viewport; clickable parts panel with positions;
  per-axis move controls; Reset; keyboard shortcuts (E explode, Ctrl+Z undo,
  Esc deselect); revision counter.
- Simulated gesture-test slider driving the real pinch mapper — labelled
  "simulated — camera not live yet". No camera/MediaPipe live tracking added.
- WebGL-unavailable fallback message (page no longer blanks when WebGL fails).
- `src/worker.ts` + `wrangler.jsonc` so the preview serves the built app and
  the template `/api/draft` endpoint.
- Session entry appended to `README.md`; this provenance report added.

## 2. Dependencies and licences

From `package.json` (versions pinned by `package-lock.json`):

| Package | Version | Purpose | Licence (upstream) |
|---|---|---|---|
| react, react-dom | ^18.3.1 | UI | MIT |
| three | ^0.170.0 | 3D engine | MIT |
| @react-three/fiber | ^8.17.0 | React renderer for Three.js | MIT |
| @mediapipe/tasks-vision | ^0.10.18 | **Declared but not yet used** (no live tracking) | Apache-2.0 |
| typescript, vite, @types/* | dev only | Build/types | MIT / Apache-2.0 |

No paid services are used. No external AI provider is called; the draft
endpoint returns a fixed local template. Python service uses only the
standard library (`http.server`).

**Assets:** none. The pen is procedural cylinders. No third-party models,
textures, fonts, or datasets are in this workspace. If the standalone
dashboard archive contains assets, their provenance/licences still need to
be inventoried by whoever uploads it — it is not present here.

## 3. Exact setup and test commands

Requirements: Node 20+, Python 3.12+.

```bash
npm ci                      # install (package-lock.json is committed)
npm test                    # Node unit tests  -> 5 tests
python3 -m unittest discover -s service   # Python tests -> 2 tests
npm run build               # tsc --noEmit && vite build -> dist/
npm run dev                 # Vite dev server (proxies /api to 127.0.0.1:8000)
python3 service/scene_service.py   # optional local draft service for dev
```

CI (`.github/workflows/ci.yml`) runs the same test/build steps on
push/PR with Node 20 and Python 3.12.

## 4. About the reported "62/62 E2E tests"

**Not reproducible from this workspace, and not claimed here.** There is no
Playwright config, no `e2e/` or `tests/e2e` directory, and no browser-test
dependency in `package.json`. The only automated tests present are:

- `tests/scene.test.mjs` + `tests/gestures.test.mjs` — **5 Node unit tests**
- `service/test_scene_service.py` — **2 Python unit tests**

If a 62-check suite exists, it lives in the uploaded standalone dashboard
archive (not present here) or another branch. To reproduce it, that source
must be provided with its runner, config, fixtures, and environment
(including browser binaries). Until then it should be treated as
*reported, unverified* — consistent with the handoff's own assessment.

## 5. Dashboard vs `claude-build/` comparison

**Cannot be performed from this workspace:** neither the standalone
dashboard archive nor `claude-build/` is present here. This report
therefore makes no comparative claims. The comparison should happen once
both sources are in one place (recommended: a single branch containing
`dashboard/` (preserved as-is) alongside the React app, with a written
feature matrix before any integration).

## 6. What is working / unfinished (this workspace only)

Working (tested):

- Pen scene validation, immutable edits with undo (`scene.mjs`)
- Exploded view as a view transform (does not mutate scene state)
- Pinch gesture *mapper* (state/hysteresis logic) with synthetic tests
- React UI: selection, orbit, explode, move, undo, reset, draft loading
- Local Python draft service + Worker template endpoint (identical payload)
- Production build (`npm run build`) — passes; known large-bundle warning
  (~989 kB JS / ~273 kB gzip, Three.js) to address with code-splitting later

Unfinished / unverified:

- Live webcam gestures (MediaPipe declared, not wired; no human testing)
- Real AI generation (template only; Ollama/provider integration not present)
- STL/GLB/OBJ import-export (planned; see `docs/IMPORT_EXPORT_MATRIX.md`)
- BOM/material/mass/cost, section cuts, callouts, assembly sequences
  (these exist only in the absent dashboard archive, if at all)
- Real-estate floor-plan tracing/walkthrough (absent here)
- Project persistence/versioning, canonical scene schema beyond the pen
  fixture (current scene format is renderer-oriented; see import/export matrix)
- 3D rendering in the Freecode preview test browser (no WebGL there;
  fallback message verified instead — 3D itself unverified in that browser)

## 7. Architectural position and risks

Agreement with the handoff: pen is a fixture, not the product; manufacturing
R&D is primary; no architecture should be dictated by pen-specific code.

Proposed convergence direction (for Claude/founder review, not a unilateral
decision):

1. Keep **one canonical, versioned scene schema** (entities with stable IDs,
   transforms, materials, hierarchy, units) independent of any renderer —
   the current `scene.mjs` shape is a starting seed, not the final schema.
2. Keep the **React app as the long-term shell** (it already has validation,
   undo, governance docs, CI), and treat the standalone dashboard as a
   **feature donor**: port its strongest capabilities (BOM/cost, section
   cuts, importers/exporters, callouts) behind the canonical schema rather
   than adopting a second app shell.
3. Preserve dashboard code untouched under e.g. `legacy/dashboard/` until
   each feature is ported with tests — do not overwrite it.

Risks:

- **Two shells drifting apart** if both apps keep developing independently.
- **Schema fork**: dashboard scene data and React scene data diverging
  before a canonical contract is agreed — integration cost grows monthly.
- **Unreproduced test claims** (62/62) becoming planning assumptions.
- **Bundle size / performance** on the founder's Windows hardware unverified.
- **Gesture/AI claims ahead of hardware evidence** — keep labelled
  simulated/template until measured on the target machine (Ollama is
  installed locally per handoff; no integration exists here yet).

## 8. Proposed first integration task (small, testable)

**Task:** "Canonical scene schema v1 + dashboard feature inventory" —
no UI rewrite.

Acceptance criteria:

1. A written feature matrix comparing dashboard capabilities vs React app
   capabilities vs canonical-schema needs (requires both sources present).
2. `docs/CANONICAL_SCENE_SCHEMA.md`
   defining versioned JSON schema: units, IDs, transforms, hierarchy,
   materials, metadata/provenance — reviewed by Claude + founder.
3. A migration-fixture test: the pen fixture round-trips through the new
   schema with validation (extends existing `validateParts` tests).
4. Dashboard source preserved byte-for-byte in-repo with its licence/
   dependency inventory before any porting begins.

Dependencies: founder/Claude provide the dashboard archive and
`claude-build/` contents (or GitHub access) — neither is available here.

## 9. Evidence log (23 Dec 2026, this workspace)

| Check | Result |
|---|---|
| `npm test` | 5 passed, 0 failed |
| `python3 -m unittest discover -s service` | 2 passed |
| `npm run build` | Passed; large-chunk warning (~989 kB) |
| Preview in Freecode test browser | UI/controls/explode verified; WebGL unavailable there → fallback shown; 3D render not verified in that browser |
| GitHub `prajwalagar4589-cmd/holo-studio` (unauthenticated) | 404 — private/inaccessible from here |
| PR #10 files (`FREECODE_START_HERE.md`, product-readiness plan) | Not present here; not reviewed directly |

## 10. Dependencies on other agents

- **Founder:** restore Freecode's GitHub access or supply the dashboard
  archive + `claude-build/` + PR #10 branch contents; approve any merge.
- **Claude:** architecture review, canonical schema sign-off, branch-conflict
  resolution — per `RULES_AND_REGULATIONS.md`, Claude leads.
- **ChatGPT/Codex:** PR #10 roadmap is theirs; Freecode has not reviewed it
  directly (inaccessible here) and treats the founder's summary as the brief.

Nothing in this workspace has been pushed, merged, or synchronized to
GitHub. No paid APIs/services were introduced. No external publishing occurred.
