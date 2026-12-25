# Push handoff — cloud build → GitHub (Desktop session)

Written 2026-12-23 by Freecode (cloud copy). The cloud workspace cannot push to
GitHub: it has no git remote, credentials, or two-way link, and this chat's tools
cannot reach the founder's Windows machine. The push must happen from the local
clone on the founder's machine:

- Clone location: `C:\Users\Prajwal\holo-studio\holo-studio`
  (created by running `git clone` from inside an existing `holo-studio` folder)
- Verified state of this cloud copy at handoff: `npm test` 44/44 pass,
  Python `python3 -m unittest discover -s service` 8/8 pass,
  `npm run build` passes (one large-chunk warning, expected).

## What to do in the Desktop session

1. Open `C:\Users\Prajwal\holo-studio\holo-studio` as the Freecode Desktop project.
2. Tell the Desktop agent: "Reconcile the cloud copy into this clone and push on
   branch `freecode/cloud-build-2026-12-23`. Do not overwrite `main` or any
   `codex/*` branch."
3. Bring the cloud-copy changes in (copy the changed source files from the cloud
   workspace ZIP/download, or re-apply the features). Changed/added files in this
   copy include:
   - `src/main.tsx`, `src/scene.mjs`, `src/schema.mjs`, `src/stl.mjs`,
     `src/glb.mjs`, `src/bom.mjs`, `src/gestures.mjs` (existing, evolved)
   - New modules: `src/preflight.mjs`, `src/pick.mjs`, `src/measure.mjs`,
     `src/history.mjs`, `src/camera.mjs`, `src/room.mjs`
   - `src/worker.ts` (Ollama proxy endpoint), `wrangler.jsonc`
   - `service/scene_service.py`, `service/ollama.py`, `service/test_ollama.py`
   - Tests: `tests/preflight-pick.test.mjs`, `tests/measure.test.mjs`,
     `tests/berserk.test.mjs`, `tests/sequence.test.mjs`, `tests/stl.test.mjs`,
     `tests/glb.test.mjs`, `tests/schema.test.mjs`, `tests/scene.test.mjs`,
     `tests/gestures.test.mjs`
   - Docs: `docs/CANONICAL_SCENE_SCHEMA.md`, `docs/FREECODE_SOURCE_PROVENANCE.md`,
     `docs/PUSH_HANDOFF.md` (this file), updated `README.md` +
     `docs/AI_AGENT_HANDOFF.md` session logs
   - `vite.config.ts` (preview host allow-list)
4. Before pushing, reconcile against current `main` and the `codex/*` branches
   (project-save-load, part-inspector-measurement, real-3d-asset-import,
   imported-mesh-metrics, asset-import-preflight, property-plan-tracing,
   prototype-build-checks were observed unmerged on 2026-12-23). Expect overlap
   with their save/load/inspector work — surface conflicts for Claude/founder
   review; do not silently overwrite.
5. Push commands (in the clone, signed in to GitHub locally — never paste a token
   into chat):

   ```powershell
   git checkout -b freecode/cloud-build-2026-12-23
   git add -A
   git status            # review the file list before committing
   git commit -m "Freecode cloud build: schema, import/export, picking, preflight, Ollama (experimental), room builder"
   git push -u origin freecode/cloud-build-2026-12-23
   ```

6. Verify in the clone: `npm ci`, `npm test`,
   `python3 -m unittest discover -s service`, `npm run build`.
   Note: WebGL rendering and live Ollama remain unverified until run on the
   founder's machine/browser.
