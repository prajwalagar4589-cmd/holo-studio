# Dashboard setup and integration status

**Updated:** 23 December 2026  
**Purpose:** Keep the stronger standalone manufacturing demo usable while the React/Vite workspace and Freecode source are reconciled safely.

## What exists today

There are two dashboard implementations in the repository's development branches:

1. **React/Vite workspace** — the structured long-term application shell. It is where the canonical scene schema, undoable transforms, component inspector, geometry checks and manual property-plan tracing have been developed. Run it from the repository root with `npm install` and `npm run dev`.
2. **Standalone Three.js dashboard** — currently imported under `claude-build/` on the `claude-import/initial-codebase` development line. It has the richer ready-to-demo manufacturing UI: nine-part click-pen assembly, exploded manipulation, BOM, section cut, assembly sequence, callouts, model import/export and a real-estate side workflow. Its local Python server is in the same folder.

These are separate prototypes, not yet one unified app. Do not iframe one into the other or silently replace the React entry point: both have independent UI state, scene representations and server assumptions.

## Run the standalone dashboard on Windows

From the repository root in PowerShell:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\Run-Standalone-Dashboard.ps1
```

The launcher starts `claude-build/server.py` if port 8000 is not already listening, waits for the listener, and opens `http://127.0.0.1:8000/`. Python 3 is required. The server uses the Python standard library for its local HTTP layer. The AI endpoints require a separately configured provider key; do not put keys in the repository. The dashboard's fake-model tests do not prove a live provider works.

To run the React/Vite workspace instead:

```powershell
npm install
npm run dev
```

Use the local URL printed by Vite. These launch paths are intentionally separate for now.

## Freecode source status — important distinction

The uploaded Freecode archive contains its own `holo-studio-dashboard.html` (62,712 bytes) and `server.py` (10,042 bytes). The earlier repository import contains `claude-build/holo-studio-dashboard.html` (62,711 bytes) and a different `claude-build/server.py` (9,579 bytes). The files are not identical, and the uploaded archive's embedded Git repository has only commit `63c6ceace6253a3ad4104621f3ddb5db9a14f0dc` with no remote. No Freecode source branch is currently visible in the repository.

Therefore, this launcher makes the existing standalone dashboard easy to run; it does **not** claim that the exact Freecode archive has already been imported. Freecode should publish its source files on a dedicated branch (without bulk datasets/model binaries initially) and identify the exact version. Then we can diff the two standalone dashboards and port the Freecode improvements deliberately.

## Integration strategy

- Keep the React/Vite app as the candidate long-term shell, subject to Claude's architecture review and founder approval.
- Preserve the standalone Three.js dashboard as a runnable reference/demo until feature parity is demonstrated.
- Reuse the standalone dashboard's strongest manufacturing interactions as acceptance references: BOM/export, realistic materials, section cut, assembly sequence, part callouts, model import and direct part manipulation.
- Port features into the React app through shared scene/domain contracts, not by copying UI code wholesale.
- Keep manufacturing R&D as the main product and real estate as a secondary workspace.
- Keep AI provider calls opt-in, secrets server-side, and generated geometry clearly labelled as draft until verified.

## Known integration gaps

- The two apps do not yet share one canonical scene data model or persistence layer.
- Standalone dashboard endpoints and React service endpoints are not unified.
- The imported dashboard's AI route is provider-dependent; fake-model coverage is not live AI verification.
- Real webcam gesture control, real speech recognition, founder-laptop performance and real CAD/STEP interoperability remain unverified.
- The Freecode archive's plan dataset, training pairs and model binary have not been imported; licensing, provenance, size and privacy review are still required.
