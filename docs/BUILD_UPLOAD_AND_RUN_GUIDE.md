# Holo Studio — Repository, Upload, Build and Run Guide

**Last updated:** 22 December 2026  
**Audience:** Founder and future contributors  
**Status:** Current-development instructions plus a release checklist. This is not a claim that Holo Studio is production-ready.

This document explains how the repository is organized, how changes reach GitHub, how to run the current prototype on Windows, and what must happen before a finished product can be packaged or deployed.

## 1. Understand the repository

The repository is the source of truth. Do not treat a downloaded ZIP, a local folder, a branch, or an AI assistant's separate copy as the canonical project.

| Path | Purpose | Current status |
|---|---|---|
| `src/` | React/TypeScript application and browser-side scene logic | Active scaffold; pen assembly prototype |
| `src/main.tsx` | Current React entry point and main workspace UI | Implemented prototype |
| `src/scene.mjs` | Small scene data, validation, edits and exploded-view transforms | Prototype; not the future complete scene engine |
| `service/` | Local Python scene-draft service used by the React app | Deterministic pen template only; no external AI |
| `claude-build/` | Imported standalone Claude dashboard and its Python server | Preserved reference implementation; not yet integrated into the React app |
| `tests/` | JavaScript/Node tests | Current automated test suite |
| `service/test_scene_service.py` | Python service unit tests | Current automated Python tests |
| `docs/` | Architecture, product, research, audit, safety and operating documents | Project knowledge base |
| `docs/CLAUDE_BUILD_README_ARCHIVE.md` | Original Claude project notes preserved as an archive | Historical reference; do not use as the current run guide |
| `plans/`, `pairs/`, model files | Imported floor-plan/training material described in the import manifest | Not all source archive assets are committed; check the manifest |
| `.github/workflows/ci.yml` | Automated GitHub Actions checks | Runs tests and production build on pushes/PRs |
| `package.json` / `package-lock.json` | JavaScript dependencies and commands | Use the lockfile with `npm ci` |
| `.gitignore` | Excludes local dependencies, build output and environment files | Keep secrets and generated data out of Git |

### Important distinction between the two Python servers

There are two different Python services in the repository:

1. `service/scene_service.py` is the simple local service used by the current React app. It returns an illustrative pen template and does not call an AI model.
2. `claude-build/server.py` belongs to the imported standalone dashboard. It has separate endpoints and optional NVIDIA API integration. It is not the backend currently wired to the React app.

Do not start both on port 8000 at the same time. Do not assume that starting the simple local service enables blueprint generation, scan reconstruction or AI features.

## 2. Software required on a Windows development PC

Install:
- Git for Windows.
- Node.js 20 or newer (npm is included).
- Python 3.12 or newer.
- A modern browser with WebGL support (Chrome or Edge recommended for initial testing).
- A code editor such as VS Code (optional but recommended).

Check installations in PowerShell:

```powershell
git --version
node --version
npm --version
py -3 --version
```

The current React prototype does not require Docker, a paid AI account, an NVIDIA API key or a GPU just to start the local pen workspace. Camera/gesture, hosted AI and scan workflows have separate requirements and are not yet integrated into this runnable path.

## 3. Get the project from GitHub

### After the pull requests are reviewed and merged

The intended release flow is:
1. Review and merge the import PR into `main`.
2. Retarget/review the stacked real-estate specification PR after its base is available on `main`; merge only after its review.
3. Keep `main` as the stable, founder-approved branch.
4. Clone the repository on the development PC.

PowerShell:

```powershell
cd $HOME\Documents
git clone https://github.com/prajwalagar4589-cmd/holo-studio.git
cd holo-studio
git switch main
```

Because the repository is private, GitHub will require an authenticated account with repository access. Never paste a GitHub token into a source file or commit it.

### To inspect the current work before it is merged

The current documentation work is on `codex/real-estate-walkthrough-spec`. You can clone that branch explicitly:

```powershell
cd $HOME\Documents
git clone --branch codex/real-estate-walkthrough-spec https://github.com/prajwalagar4589-cmd/holo-studio.git
cd holo-studio
```

This branch is a review branch, not a release. It includes the stacked import history. Do not merge it to `main` just to make the commands work.

## 4. Install dependencies

From the repository root (the folder containing `package.json`):

```powershell
npm ci
```

Use `npm ci` for a reproducible install from `package-lock.json`. If it reports a dependency or Node version problem, record the exact error before changing package versions or deleting the lockfile.

No Python third-party packages are required for the current `service/scene_service.py` pen-template service; it uses Python's standard library.

## 5. Run the current React prototype

Use two PowerShell windows. Both commands must be run from the repository root.

**Terminal 1 — start the local Python service:**

```powershell
py -3 service/scene_service.py
```

It listens on `127.0.0.1:8000`. Leave this window open. Check it in a browser at:

```text
http://127.0.0.1:8000/health
```

Expected response:

```json
{"status": "ok"}
```

**Terminal 2 — start the React/Vite development server:**

```powershell
npm run dev
```

Open the local URL printed by Vite, normally:

```text
http://127.0.0.1:5173/
```

The current prototype should show the Holo Studio pen assembly. You can select parts, explode/assemble the view, move a selected part, undo, and request the deterministic local pen template.

The Vite development proxy forwards the browser's `/api/draft` request to the local Python service. Keep both terminal processes running while using this prototype.

To stop either service, focus its terminal and press `Ctrl+C`.

## 6. Run checks before uploading changes

From the repository root:

```powershell
npm test
npm run build
py -3 -m unittest discover -s service -p "test_*.py"
```

What these checks mean:
- `npm test`: runs the Node test files in `tests/`.
- `npm run build`: runs TypeScript checking and creates the Vite production bundle in `dist/`.
- Python unittest command: runs the current local scene-service tests.

A successful build does not prove that webcam tracking, AI generation, blueprint parsing, scan reconstruction, first-person property navigation or real-estate accuracy work. Those capabilities need their own tests and real-device evaluation.

## 7. How to upload your work to GitHub safely

For normal development, use Git rather than uploading individual files through the GitHub website.

```powershell
git status
git switch -c feature/short-description
# Edit files and run the checks above.
git add .
git status
git commit -m "Describe the change"
git push -u origin feature/short-description
```

Then open a pull request on GitHub:
- Base: the agreed integration branch (usually `main`, unless the work is deliberately stacked).
- Compare: your feature branch.
- Explain what changed, why, how to test it and what remains unverified.
- Link relevant screenshots or test output without including private property images or secrets.
- Wait for review and CI. Merge only with founder approval under the project rules.

Before committing:
- Confirm `.env`, API keys, access tokens, customer floor plans, scans and private data are not staged.
- Review `git status` and the staged diff.
- Do not commit `node_modules/`, `dist/`, temporary caches, raw customer data or unlicensed datasets.
- Large datasets/model weights need a deliberate Git LFS or separate storage decision; follow `docs/IMPORT_MANIFEST.md`.
- Never force-push shared branches or overwrite another agent's work.

## 8. What "upload and execute the finished project" will mean

There are three separate steps. They must not be confused.

### A. Upload source code

Reviewed source changes are merged into the private GitHub repository. GitHub stores version history and acts as the collaboration source of truth. GitHub itself does not automatically make the application runnable for customers.

### B. Build a release

Once the product has a stable frontend/backend contract and all required assets, run the test suite and:

```powershell
npm ci
npm test
npm run build
```

The frontend bundle is written to `dist/`. It is a browser application, not a standalone Windows executable. Users access it through a browser unless a desktop wrapper is deliberately built later.

### C. Deploy the complete application

The final product will include more than the static `dist/` folder:
- Frontend hosting over HTTPS.
- A production backend for AI requests, file processing, authentication and saved projects.
- Secure server-side API credentials (never embedded in browser JavaScript).
- Private file/object storage for user uploads, with deletion and access controls.
- Database/project metadata and version history.
- Background workers/queues for long-running image, scan and geometry jobs.
- Monitoring, rate limits, backups, cost controls and tenant isolation.

The current Vite proxy is development-only. The current Python scene service is a local demo service, not a secure production backend. The imported Claude server is also a prototype and must undergo security, reliability and API review before any public exposure.

Therefore, **do not deploy the current prototype as a public customer service**. A production hosting provider and deployment workflow should be selected only after the backend, privacy model, authentication, upload limits, data retention and operating costs are designed and tested.

## 9. Final release checklist

Before calling Holo Studio ready for external users, all applicable items must be checked:

- [ ] Founder-approved architecture and requirements.
- [ ] One integrated frontend; no duplicate competing dashboards.
- [ ] Reproducible install and clean production build.
- [ ] JavaScript and Python tests pass in CI.
- [ ] Manufacturing assembly workflow tested with representative licensed models.
- [ ] Scene schema versioned, validated and migration-tested.
- [ ] AI outputs are proposals with preview, accept/reject, undo and provenance.
- [ ] No API key or private data in client bundles or Git history.
- [ ] Upload validation, file-size limits and safe parsing tested.
- [ ] Camera permission, visible camera state, stop control and no-recording default verified.
- [ ] Real-estate output is full-colour, evidence-labelled and dimensionally benchmarked.
- [ ] First-person navigation has continuous movement, collision, floor support and room reachability tests.
- [ ] Target-laptop performance and ergonomics measured.
- [ ] Export formats tested in the receiving applications.
- [ ] Privacy notice, retention/deletion process, authentication and access control implemented.
- [ ] Dataset, model, font, CAD and third-party asset licences reviewed.
- [ ] Backups, monitoring, rate limits and recovery procedure tested.
- [ ] Pilot users have tested the workflow and limitations are disclosed.

## 10. Troubleshooting

| Problem | First check |
|---|---|
| `npm` is not recognized | Reinstall Node.js LTS, reopen PowerShell and check `node --version` / `npm --version`. |
| `py` is not recognized | Install Python 3.12+ and enable the launcher/PATH, or use `python --version`. |
| Port 8000 is already in use | Stop the other server. Check whether another Holo Studio Python process is running. |
| UI opens but draft request fails | Confirm Terminal 1 is running and `http://127.0.0.1:8000/health` returns status ok. |
| Blank/slow 3D viewport | Update the browser/GPU driver; check WebGL support and browser console errors. |
| `npm run build` fails | Read the first TypeScript/build error; do not suppress type checking to force a release. |
| Git asks for credentials | Authenticate with GitHub using its supported credential flow; never put a token in the repository. |

## 11. Source-of-truth documents

- [Project aim and objectives](../AIM_AND_OBJECTIVES.md)
- [Rules and regulations](../RULES_AND_REGULATIONS.md)
- [Pending work and roadmap](../PENDING_WORK.md)
- [Current project status](../PROJECT_STATUS.md)
- [Import manifest](IMPORT_MANIFEST.md)
- [Development quickstart](development.md)
- [Real-estate walkthrough specification](REAL_ESTATE_WALKTHROUGH_SPEC.md)
- [First-person navigation specification](FIRST_PERSON_NAVIGATION_SPEC.md)
- [Property reconstruction pipeline](PROPERTY_RECONSTRUCTION_PIPELINE.md)

Update this guide whenever commands, directory layout, service wiring or release architecture changes. Do not leave obsolete run instructions in the root README.
