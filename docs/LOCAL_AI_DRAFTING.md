# Local Ollama parametric draft workflow

Holo Studio now has an optional local-only text-to-parametric-part draft path. It uses the Ollama server on the same computer; no cloud model or paid API is called.

## Start the local stack

1. Confirm Ollama is running and the selected model is installed:
   ```powershell
   ollama list
   ```
   The UI currently offers `llama3.1:latest` and `gemma3:4b`. Set `HOLO_OLLAMA_MODEL` to change the backend default.
2. In the repository root, start the draft service:
   ```powershell
   python service/scene_service.py
   ```
   It binds only to `127.0.0.1:8000`.
3. In another terminal, start the frontend:
   ```powershell
   npm install
   npm run dev
   ```
4. Open the local Vite URL and use **Local AI part draft**. Choose a local model, describe the assembly and generate a draft.

## Contract and safeguards

- The browser sends a prompt (maximum 1,000 characters) and model name to `POST http://127.0.0.1:8000/draft`.
- The service calls only `http://127.0.0.1:11434/api/generate` with streaming disabled, JSON mode and a low temperature.
- The model must return 1–30 parts with unique IDs, finite bounded dimensions/positions, a six-digit hex colour, and a known material key. Unknown fields, invalid vectors and invalid materials are rejected before they enter the scene.
- Draft parts currently use tapered-cylinder/frustum primitives only. The service does not create arbitrary meshes, read drawings, infer tolerances or certify fit, strength, safety or manufacturability.
- AI parts are added as a separate assembly offset from the existing workspace; the user can then inspect and edit them.
- The service binds to loopback and allows CORS only from the local Vite development/preview origins listed in the source.
- If Ollama is unavailable, the service returns an explicit local-service error; it does not fall back to a fake AI result.

## Verification status

- Python tests mock the Ollama response and validate the schema/error paths. Browser E2E mocks the local HTTP adapter to test UI wiring.
- **No real Ollama inference has been verified in CI or on the founder's laptop.** Model quality, response latency, GPU/CPU suitability and actual geometry accuracy remain to be tested locally.
- Treat output as an approximate visual starting point. Verify dimensions, interfaces, clearances, material choice and every engineering requirement independently.
