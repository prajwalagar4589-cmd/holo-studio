# Local Ollama parametric draft and refinement workflow

Holo Studio has an optional local-only text-to-parametric-part workflow. It uses Ollama on the same computer; no cloud model or paid API is called.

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
4. Open the local Vite URL and use **Local AI concept drafting**. Enter a design brief and generate a proposal. To revise an existing supported parametric assembly, enable **Refine current assembly** and describe the requested change.

## Contract and safeguards

- The browser sends a prompt (maximum 1,000 characters), model name and optional `base_parts` to the Vite same-origin `/api/draft` proxy. The local service receives `POST /draft`.
- The service calls only `http://127.0.0.1:11434/api/generate` with streaming disabled, JSON mode and a low temperature.
- The model must return 1–30 parts with unique IDs, finite bounded dimensions/positions, a six-digit hex colour and a known material key. Unknown fields, invalid vectors, shapes and materials are rejected before they enter the scene.
- Supported primitives are **frustum, cylinder, box and sphere**. Dimensions use consistent source units, not automatically millimetres. Arbitrary meshes, holes, threads, exact CAD constraints, tolerances and assemblies with complex joints are not generated.
- In refinement mode, the current supported parts are schema-validated and sent as context. The local model is asked to preserve unchanged IDs/geometry and return the complete revised assembly. This is a proposal, not a guaranteed minimal or dimensionally correct edit.
- The result is converted to a canonical scene and shown as a preview. The user must explicitly **Accept draft** or **Discard draft**. Discard leaves the committed scene unchanged; acceptance creates an undoable revision.
- AI-suggested dimensions, materials and interfaces are not measured or engineering-certified. Verify dimensions, interfaces, clearances, material choice, fit, strength, safety and manufacturability independently.
- The service binds to loopback and allows CORS only from the local Vite development/preview origins listed in the source.
- POST requests require `application/json`; browser requests with an Origin outside the explicit localhost development/preview allowlist receive HTTP 403. Origin-less requests are retained for deliberate local CLI/test clients.
- A single shared semaphore permits one model inference at a time across text drafting and floor-plan vision. Concurrent requests fail fast with HTTP 429 and a retry message.
- JSON responses use `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
- These controls reduce local browser abuse; they are not authentication for a multi-user service. Keep the server loopback-only and do not expose it to a LAN or public network.
- If Ollama is unavailable, the service returns an explicit local-service error; it does not fall back to a fake AI result.

## Verification status

- Python tests mock Ollama responses and validate schema, primitive, revision-context and error paths. Browser E2E mocks the local HTTP adapter to test prompt preview, refinement payload, accept/discard and scene integration.
- **No real Ollama inference has been verified in CI or on the founder's laptop.** Model quality, response latency, GPU/CPU suitability and actual geometry accuracy remain to be tested locally.
