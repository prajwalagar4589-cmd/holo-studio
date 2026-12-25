# Browser preview deployment (Render)

This is a low-cost preview deployment, not a production customer environment.

## Architecture

A single Render Docker web service builds the Vite/React workspace in a Node 20 build stage, then serves the generated `dist/` assets and the Python draft API from one Python 3.12 process. Keeping the UI and `/api/draft` on one origin avoids permissive cross-origin rules and avoids exposing a separate development API.

## Deploy

1. In Render, choose **New → Blueprint** and connect the `prajwalagar4589-cmd/holo-studio` GitHub repository.
2. Select the `codex/render-preview-readiness` branch for review, or `main` after the pull request is reviewed and merged.
3. Review the service name `holo-studio-preview` and the `free` plan in `render.yaml`.
4. Confirm the Blueprint to create the service. Render builds the Dockerfile and deploys on later pushes to the configured branch.
5. Verify `/health` returns `{"status":"ok"}`, then open the service root URL and test the pen viewport, explode/assemble, selection, move, undo and local draft.

## Preview limitations and safety

- The local draft adapter is a deterministic pen template, not generative AI.
- The service has no authentication, customer accounts, persistence, tenant isolation, rate limiting or monitoring. Do not upload customer floor plans, confidential designs or personal data.
- Do not add API keys or external AI providers to this preview. Provider integration requires a separate privacy and retention review.
- Free instances may sleep while idle and cold-start on the next visit. Treat the deployment as a demonstration, not a reliability commitment.
- Before any customer pilot, add authentication, authorization, rate limits, request logging without sensitive payloads, monitoring, backups and explicit customer-data handling controls.

## Local development

Run `python service/scene_service.py` and `npm run dev` in separate terminals. Vite proxies `/api/draft` to the local service. The production server uses the same `/api/draft` route without a proxy.
