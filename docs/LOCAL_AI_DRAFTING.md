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
- If Ollama is unavailable, the service returns an explicit local-service error; it does not fall back to a fake AI result.

## Verification status

- Python tests mock Ollama responses and validate schema, primitive, revision-context and error paths. Browser E2E mocks the local HTTP adapter to test prompt preview, refinement payload, accept/discard and scene integration.
- **No real Ollama inference has been verified in CI or on the founder's laptop.** Model quality, response latency, GPU/CPU suitability and actual geometry accuracy remain to be tested locally.


## Image / blueprint to 3D concept drafting

The Manufacturing R&D AI panel also accepts a PNG, JPEG or WebP mechanical sketch, product image or technical drawing (maximum 6 MB). Select an optional known reference dimension in millimetres when one reliable dimension is visible, then choose Generate 3D draft from image.

The browser sends the selected image only to the local companion endpoint POST /image/draft. The companion calls the local Gemma 3 vision model and validates the returned parts using the same strict primitive schema as text drafting. The output is limited to frustum, cylinder, box and sphere components. It is previewed in the workspace and must be explicitly accepted or discarded.

A reference dimension anchors only one scale value; other dimensions remain estimates. Without a reference, the output is unscaled. The workflow does not infer hidden geometry, threads, holes, joints, tolerances or unseen components. It is not a CAD reconstruction or manufacturing approval.

## Hosted browser preview with local AI

The Render service hosts only the static browser UI. In a production Vite build, the API helper defaults to http://127.0.0.1:8000, so AI requests go from the browser to the local companion on the same computer. Start the companion on Windows with the exact Render origin allowlisted:

    $env:HOLO_ALLOWED_ORIGINS="https://holo-studio-preview.onrender.com"
    py -3 service/scene_service.py

Replace the origin with the actual Render hostname or custom domain. Do not use wildcard origins. The browser may ask permission for the hosted site to access local-network services. AI works only when Ollama and the companion are running on the same computer as the browser.


## Accepted conversational refinement

Text drafting keeps a bounded history of accepted user/assistant turns (up to 12 messages) and sends that context with the current supported assembly when Refine current assembly is enabled. A proposed revision is not added to the accepted history until the user accepts it; discarding a proposal leaves both the committed scene and accepted conversation unchanged. The user can clear the context independently of the scene.

Only plain user/assistant text is accepted by the local service. System-role messages, extra fields, empty messages and oversized histories are rejected. The current validated assembly remains the source of truth for geometry.


## Real local-model smoke test

After starting Ollama and the Holo Studio companion, run the verification script from the repository root with a representative mechanical drawing:

    py -3 scripts/verify_local_ai.py --image "C:\path\to\mechanical-sketch.png" --reference-dimension-mm 120

The script checks the companion health endpoint, confirms the configured text and vision models are installed, runs a real text-to-3D request, performs a conversational revision with accepted context, and runs image-to-3D with the selected image. It prints component counts and pass/fail results only; it does not upload the image or design data to a cloud service.

Use a representative drawing with a known longest overall extent. Compare the returned dimensions with independent measurements and record correction time. A passing smoke test confirms the local model/API contract, not geometric accuracy or manufacturability.
