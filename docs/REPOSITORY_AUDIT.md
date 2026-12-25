# Repository Audit

**Date:** 22 December 2026  
**Branch inspected:** `codex/real-estate-walkthrough-spec` and its imported history  
**Method:** GitHub source-file inspection. No local checkout, filesystem scan, secret scanner or runtime test was available during this audit.  
**Status:** Partial inventory; items marked not inspected require a local checkout or archive extraction.

## 1. Executive summary

The repository contains an early React/Three.js pen workspace, a small deterministic Python draft service, a separate imported Claude dashboard/server, tests and extensive planning documents. It is not yet one integrated application.

The most important integration risk is the existence of two frontends and two Python service paths:
- React app: `src/main.tsx` + Vite, calling `/api/draft` through a development proxy to `service/scene_service.py`.
- Imported Claude app: `claude-build/holo-studio-dashboard.html` served by `claude-build/server.py`, with its own AI and blueprint endpoints.

Neither path currently satisfies the complete manufacturing AI workflow or the founder's full-colour AI-generated first-person real-estate requirement.

## 2. Verified repository inventory

| Area | Verified files | Observed purpose/status |
|---|---|---|
| Frontend entry | `index.html`, `src/main.tsx` | React app renders the pen assembly using React Three Fiber |
| Scene logic | `src/scene.mjs` | Four-part pen sample, basic validation, add/move edit helper, exploded position helper |
| Build | `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts` | Vite, TypeScript check, Node tests; Vite proxies `/api` to local Python port 8000 |
| Local backend | `service/scene_service.py` | Standard-library HTTP service; deterministic pen template only |
| Local backend tests | `service/test_scene_service.py` | Two basic draft-service tests |
| Frontend tests | `tests/scene.test.mjs` | Sample validity, duplicate/size rejection, edit immutability and explode transform |
| CI | `.github/workflows/ci.yml` | Node 20, Python 3.12, npm install, npm test, npm build, Python unittest discovery |
| Imported dashboard | `claude-build/holo-studio-dashboard.html` | Separate standalone browser prototype |
| Imported AI/API server | `claude-build/server.py` | Separate standard-library HTTP server with optional NVIDIA API and local blueprint route |
| Plan validation | `claude-build/plan_validation.py` | Rectangular room and opening bounds plus room-overlap sanity checks |
| Documentation | `README.md`, `docs/development.md`, project governance and real-estate specs | Architecture, setup, business, import and product planning |

Additional assets and scripts are described in `docs/IMPORT_MANIFEST.md`; do not assume that files listed as archive-only have been committed.

## 3. Current runnable path

1. Vite serves the React app.
2. React Three Fiber renders the pen sample from `src/scene.mjs`.
3. User interactions select a part, change the exploded view, move a part and undo by restoring prior state.
4. The “Load local draft” action sends a request to `/api/draft`.
5. Vite development proxy strips `/api` and forwards to `127.0.0.1:8000/draft`.
6. `service/scene_service.py` returns a deterministic pen template. It does not call a language model.

This is a local prototype, not the final application.

## 4. Imported Claude path

The imported standalone dashboard and server are separate from the React path. Source inspection of `claude-build/server.py` shows:
- `/api/plan` calls the configured NVIDIA text model.
- `/api/part` asks the model for a new parametric part.
- `/api/blueprint` uses a local scan model unless a vision model environment variable is configured.
- `/api/save` appends liked plan examples to local JSONL data.

The server's plan schema is based on axis-aligned rectangular rooms. Its local blueprint path expects a specific ResPlan-style colour scheme. The hosted vision prompt currently says to assume a flat width of roughly 8–12 metres if no scale is printed; this is unsafe as a measured dimension and must be replaced with an explicit unknown/estimate requiring user confirmation.

These routes, model files, datasets and dashboard interactions need their own tests and security review before integration. Do not expose this prototype server to the public internet.

## 5. Major gaps and risks

### P0 — Integration and security
- Choose one primary frontend and define a migration plan. Do not maintain duplicate product implementations indefinitely.
- Define one backend API contract and avoid port/path conflicts.
- Inspect the full repository and all imported archive files locally before release.
- Run secret scanning and dependency/licence review locally; this audit did not scan Git history or binary assets.
- Do not upload customer plans/scans, API keys, model weights or large datasets without explicit storage, licensing and privacy decisions.

### P1 — Manufacturing workflow
- Current scene data is a small renderer-oriented part array, not a complete versioned product scene.
- Assembly parent/child relationships, constraints, part provenance, geometry references and stable edit operations need a canonical schema.
- Explode/reassemble should use deterministic transforms preserving original poses.
- Imported CAD geometry, material assignment and export interoperability are not proven by the current pen meshes.

### P1 — AI integration
- The React backend is deterministic and not AI-enabled.
- The imported Claude server calls an external provider directly and is not a provider-neutral adapter.
- AI responses need schema-constrained proposals, provenance, preview, validation, accept/reject, undo and audit history.
- Provider terms, retention, rate limits, pricing and commercial-use permissions require current verification before selection.

### P2 — Real estate
- Existing dashboard has a guided room-view tour, not continuous first-person movement with collision.
- Plan schema is rectangular and lacks full semantic property topology, multi-level structure and per-attribute evidence.
- Photo/scan registration and full-colour material reconstruction are not implemented in the inspected paths.
- AI-inferred dimensions and appearance must be distinguishable from measured/observed data.

### P2 — Runtime quality
- Browser E2E, webcam, GPU and target-laptop tests have not been run in this audit.
- Current CI workflow uses `npm install`; prefer `npm ci` for lockfile reproducibility.
- CI command and actual test discovery should be checked in a clean GitHub Actions run.
- Add performance telemetry before promising gesture latency or frame-rate targets.

## 6. Immediate remediation sequence

1. Keep both implementations intact while reviewing them; choose the React app as the proposed primary shell unless founder/Claude review identifies a stronger reason otherwise.
2. Document the API and scene boundaries before porting UI features.
3. Create a versioned canonical scene schema shared by manufacturing and property scenes.
4. Add tests for validation, stable IDs, unit conversion and deterministic transforms.
5. Harden the imported plan parser; remove unapproved scale assumptions.
6. Build a manual full-colour reference flat and a continuous collision-aware first-person controller as a separate, testable subsystem.
7. Add AI providers behind an adapter and never apply unreviewed generated geometry directly.
8. Run local tests, CI, browser checks and target-device benchmarks before marking capabilities complete.

## 7. Audit limitations

This report is based on selected source files fetched from GitHub. It is not a complete tree inventory, dependency vulnerability scan, secret scan, licence audit, runtime test or independent code review. Complete those tasks from a local clone before a public or customer-facing release.


## 8. Recursive Git tree inventory update

A recursive Git tree was fetched for the working branch at commit b772b5bbb3ca47054ffa7061c07d8770f54b1166. It contained 56 tracked file blobs at that point. Top-level project areas confirmed:
- Governance: AGENTS.md, CLAUDE.md, GEMINI.md, DEEPSEEK.md, RULES_AND_REGULATIONS.md, AIM_AND_OBJECTIVES.md, PENDING_WORK.md, PROJECT_STATUS.md and README.md.
- App/build: index.html, package.json, package-lock.json, tsconfig.json, vite.config.ts, src/, schemas/, tests/, service/ and .github/workflows/ci.yml.
- Imported Claude prototype: claude-build/holo-studio-dashboard.html, server.py, plan_validation.py, requirements.txt and one plan-validation test module.
- Documentation: build guide, import manifest, original README archive, architecture/workflows and manufacturing/real-estate specs.

The recursive tree confirms that the archive-only plan dataset, training pairs, trained model binary, ancillary training scripts and example plan collection described in docs/IMPORT_MANIFEST.md are not present as tracked files in that branch tree. Do not assume they are available from GitHub. This is a tracked-tree inventory, not a secret scan or complete binary/licence audit.


## 9. Updated working-branch inventory

A second recursive tree inspection at commit b836955874ef845c2497b87e3265b4815b5918ee found 62 tracked blobs. The six agent design documents (gesture, performance, AI integration, AI edit workflow, AI evaluation and import/export) are now present on this review branch. The earlier 56-file count was accurate for its earlier commit, before these documents were copied back from the default branch after the branch-targeting mistake. The dataset/model/training assets remain absent from the tracked tree as described above.
