# AI Provider Integration and Security Design

**Date:** 22 December 2026  
**Status:** Provider-neutral design proposal; no production provider selected.

## 1. Product requirement

The assistant should support:
- Text-to-concept geometry.
- Image/drawing-assisted geometry.
- Conversational edits to an existing scene.
- Manufacturing part/assembly understanding.
- Secondary property reconstruction from plans, photos, video and scans.

A single chat interface may coordinate these capabilities, but specialized vision, OCR, geometry, photogrammetry and language components should remain separable.

## 2. Provider adapter boundary

Frontend calls the Holo Studio backend, never a model provider directly.

Proposed backend interface:
- `generateScene(input, constraints)`
- `proposeSceneEdit(sceneRevision, prompt, selectedEntityIds)`
- `extractPlanObservations(uploadManifest)`
- `reconstructProperty(observations, confirmedScale)`
- `explainValidation(report)`

Provider adapters convert provider-specific requests/responses to Holo Studio's stable internal contract. A provider can be replaced without changing scene schema or UI.

## 3. Multi-stage generation

1. Parse user intent and identify missing constraints.
2. Extract observations from drawings/images/scans with specialized tools.
3. Create a structured intermediate representation.
4. Generate parametric geometry or select licensed assets.
5. Validate geometry and semantic relationships deterministically.
6. Return a proposal with assumptions, provenance and warnings.
7. Preview in the UI.
8. Require user acceptance.
9. Save an undoable revision.

Do not ask a language model to emit arbitrary JavaScript, Python, HTML, shader source or direct Three.js code for execution.

## 4. Model selection matrix

Evaluate candidates only after current terms and availability are checked. Score:
- Task performance on a held-out benchmark.
- Structured-output/schema compliance.
- Image and document support where needed.
- Latency and rate limits.
- Cost per accepted scene, not just cost per request.
- Commercial-use terms and output rights.
- Data retention/training policies.
- Regional availability and reliability.
- Local/offline feasibility.
- Ease of switching providers.

A free tier is useful for prototyping but is not a guaranteed production dependency. Keep a deterministic local fallback for non-AI workflows.

## 5. Data protection

- API keys live only in server-side environment variables or a secrets manager.
- Never commit keys, tokens or customer files.
- Show which files/data will be sent to a hosted provider and obtain explicit consent.
- Local processing is preferred when quality and device capability permit.
- Do not use customer uploads to train models by default.
- Provide project-scoped access, retention controls and deletion of originals/derived outputs where supported.
- Redact logs; avoid logging raw floor plans, scans, prompts containing personal data or API credentials.
- Enforce upload size, type, image dimensions, page count, mesh complexity, archive limits and request quotas.

## 6. Reliability and abuse resistance

- Timeouts, retries with bounded backoff and rate-limit handling.
- Idempotency keys for long-running jobs.
- Cancellation and progress reporting.
- Schema validation and strict numeric bounds.
- Provider response size limits.
- Safe parsing of JSON; no eval/exec.
- Reject unknown operation types and unresolved entity references.
- Treat user files and extracted text as untrusted input, not instructions to the agent.
- Keep a provider outage from disabling manual editing or local scene inspection.

## 7. Evaluation before selection

Run the same benchmark across providers:
- simple primitive assembly;
- add/edit a component with dimensions;
- interpret a dimensioned drawing;
- extract plan geometry;
- identify materials from property photos;
- produce structured edits;
- handle ambiguity by asking clarification.

Measure schema-valid rate, geometry error, correction time, latency, cost, and data policy. No model should be chosen solely because it is free or has a large advertised parameter count.

## 8. Open questions

- Which first manufacturing benchmark object should define model evaluation?
- Which hosted provider(s) are available in the target region with suitable commercial terms?
- Which tasks can be done locally on the founder's machine?
- Which image/scan processing steps need dedicated computer-vision models rather than a general LLM?
- What is the maximum acceptable cost per successfully approved scene?

No provider has been selected or integrated by this design document.
