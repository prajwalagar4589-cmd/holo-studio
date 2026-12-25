# Holo Studio browser preview deployment

This deployment deliberately separates the hosted browser UI from local AI inference.

## Architecture

- Render serves the built React/Three.js application over HTTPS.
- The browser requests the local companion at http://127.0.0.1:8000 for mechanical text drafting, image-to-3D concept drafting and floor-plan room suggestions.
- The companion calls Ollama at http://127.0.0.1:11434 on the same computer.
- Images, prompts and design geometry are not sent to Render or a cloud AI provider. The hosted service contains no Ollama credentials and does not receive design uploads.

This design allows the UI to be opened from a phone or laptop while preserving local inference on the computer running Ollama. For camera gestures and local AI, use the browser on the same computer as the companion; a phone cannot reach another device's loopback address.

## Deploy the browser UI to Render

1. In Render, choose New → Blueprint.
2. Connect prajwalagar4589-cmd/holo-studio and select the branch containing this deployment configuration.
3. Render reads render.yaml and builds the holo-studio-preview Docker web service.
4. Wait for the deploy to complete. Verify https://YOUR-RENDER-HOST/health returns {"status":"ok","service":"holo-studio-browser-preview"}.
5. Open the HTTPS service URL. The 3D workspace and local-only import/edit tools work without the local AI companion. Camera permission is available over HTTPS.

The service is a public prototype preview. It does not include user accounts, saved cloud projects, customer-data storage or private workspaces. Do not put confidential designs or customer data into a public preview.

## Start the local AI companion on Windows

Install Python 3.12+ and Ollama. Ensure the local models are installed:

    ollama pull llama3.1:latest
    ollama pull gemma3:4b

From a clone of this branch, open PowerShell in the repository root and run:

    $env:HOLO_ALLOWED_ORIGINS="https://holo-studio-preview.onrender.com"
    py -3 service/scene_service.py

If Render assigns a different host or you later use a custom domain, replace the origin with the exact HTTPS origin (scheme and hostname only; no trailing slash or path). Multiple origins can be comma-separated. Never use *.

Verify the companion locally at http://127.0.0.1:8000/health. Then open the hosted website in a browser on the same computer. When the browser asks for local-network access, allow it for the Holo Studio site. The companion only accepts exact configured browser origins and loopback local clients.

For local development, no hosted origin is needed. Run the companion and npm run dev; Vite proxies /api to the local service.

## AI workflows

- Text-to-3D: describe a concept; the local model returns a schema-validated primitive assembly.
- Conversational refinement: send the current supported parametric assembly with a revision prompt; review the full proposal and explicitly accept or discard it.
- Image-to-3D: upload a PNG/JPEG/WebP sketch, product image or technical drawing (up to 6 MB). Gemma 3 proposes simple visible primitives. An optional known reference dimension anchors one scale value; other dimensions remain estimates.
- Floor-plan-to-property: upload a PNG/JPEG/WebP plan. Gemma 3 proposes room polygons; the user reviews and edits them, supplies a known scale dimension, traces openings and builds the 3D property draft.

All AI geometry is a concept draft, not CAD-grade geometry, measured output, structural analysis or manufacturing approval. Hidden geometry, threads, holes, joints, tolerances and unseen room surfaces are not inferred. Human review and independent measurement remain mandatory.

## Browser local-network note

A public HTTPS page connecting to a loopback companion is subject to browser local-network access and CORS protections. The companion uses an explicit origin allowlist and supports the browser's private-network preflight header. If a browser blocks the request, use local development mode or review the browser's site permission for local-network access; do not weaken the companion to wildcard CORS.

## Operational limits

- Free Render instances may sleep while idle; first load can take longer after inactivity.
- AI inference runs on the user's laptop and depends on installed Ollama models, available RAM/VRAM and model latency.
- The hosted UI is public. Do not enter confidential customer information into it.
- No cloud accounts, project persistence, collaboration, rate-limited public AI API, backups or production monitoring are provided by this preview.
- Before a customer pilot, add authentication, tenant isolation, project storage with consent, monitoring, abuse controls and a formal data-retention policy.
