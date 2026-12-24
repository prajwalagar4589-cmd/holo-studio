# Security, Privacy and Safety Review

**Date:** 22 December 2026  
**Status:** Initial source-informed threat checklist; not a penetration test or legal review.

## 1. Assets to protect
- Source code, GitHub credentials and provider API keys.
- Customer property plans, photographs, videos, scans and addresses.
- Manufacturing drawings, proprietary CAD and product concepts.
- Generated scene files, revisions, annotations and access permissions.
- Training/evaluation datasets and model weights.

## 2. Trust boundaries and threats

| Area | Threat | Required controls |
|---|---|---|
| GitHub | Secret or private data committed | Private repo, least privilege, secret scanning, environment variables, gitignore, staged-diff review |
| Uploads | Oversized/malformed files, parser exploits | Allowlist types, size/page/pixel/mesh limits, sandboxed parsers, timeouts |
| Archives | Zip slip/path traversal, decompression bombs | Reject traversal paths, cap extracted bytes/files/depth, isolate extraction |
| Images/PDF | Malformed parser payloads, metadata leakage | Updated libraries, pixel/page limits, metadata stripping for exports |
| 3D assets | Huge meshes, malformed geometry, embedded executable payloads | Parse as data, resource limits, reject scripts/macros, validate finite coordinates |
| AI prompts | Prompt injection in source documents or OCR | Treat extracted text as untrusted data; model cannot override system policy or run tools based on file content |
| AI output | Invalid geometry or unsafe operations | Strict schema, allowlisted operations, deterministic validation, preview and approval |
| API keys | Exposure in browser bundle/logs/Git | Server-side secrets only; redact logs; rotate if exposed |
| Local AI HTTP API | Cross-origin websites trigger expensive local model inference (CSRF), or submit form-encoded payloads | Bind to loopback; reject untrusted Origin headers; accept JSON content type only; enforce request byte limits |
| Camera | Unwanted capture/transmission | Explicit permission, visible indicator, stop control, local processing default, no recording default |
| Property data | Cross-customer leakage | Project/tenant isolation, authorization on every request, private storage, deletion controls |
| Hosting | Abuse/cost spikes | Authentication, rate limits, quotas, request timeouts and monitoring |
| Export | Misleading claims or hidden metadata | Explicit format limitations, provenance and warning reports |

## 3. Camera and gesture controls
- Camera remains off until explicit user activation.
- Display active state continuously and provide a clear stop button.
- Stop media tracks when disabled/closed.
- Pause inference when tab is hidden.
- Process frames locally by default.
- Ignore stale asynchronous tracker startup after a stop/restart; dispose any camera/model resource that resolves after cancellation.
- Pause frame inference while the document is hidden and reset active gesture state.
- Local AI POST endpoints reject untrusted browser Origin headers and require `application/json`.
- Allow at most one local model inference at a time; additional requests receive HTTP 429 rather than queuing unbounded work.
- API responses set `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
- Ignore stale asynchronous tracker startup after a stop/restart; dispose any camera/model resource that resolves after cancellation.
- Pause frame inference while the document is hidden and reset active gesture state.
- Local AI POST endpoints reject untrusted browser Origin headers and require `application/json`.
- Allow at most one local model inference at a time; additional requests receive HTTP 429 rather than queuing unbounded work.
- API responses set `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`.
- Never use gesture recognition as a machine safety interlock.
- Keep mouse/keyboard fallback.

## 4. AI and geometry safety
- AI returns structured data only.
- Never evaluate model output as JavaScript, Python, shell, HTML or shader code.
- Validate numeric finiteness, bounds, units, IDs, hierarchy and geometry.
- Keep preview separate from saved state.
- Require explicit user acceptance.
- Keep undo and revision provenance.
- Clearly label measured, observed, inferred and AI-suggested attributes.
- State that Holo Studio visualization is not certification, structural analysis or code compliance.

## 5. Data retention and consent
Before any hosted processing:
- Explain which file/content leaves the device.
- Name the provider/service receiving it.
- Explain purpose, retention and relevant terms.
- Obtain affirmative user consent.
- Provide project deletion and define backup/cache deletion timelines.
- Do not train on customer data by default.
- Limit staff/agent access to only what is needed.
- Redact logs; avoid retaining raw floor plans, scans, prompts containing personal data or API credentials.

## 6. Repository and dependency controls
- Keep the repository private until an explicit release decision.
- Use least-privilege collaborator/app permissions.
- Scan current files and Git history for secrets before release.
- Review dependency licences, advisories and update policy.
- Record licences for CAD assets, textures, fonts, datasets and model weights.
- Keep large data and binaries out of ordinary Git unless a storage decision is documented.
- Use protected branches/reviews for stable integration.
- Never force-push shared work or rewrite project history without founder approval.

## 7. Required pre-release security tests
- Upload wrong file type, oversized file and malformed content.
- Test archive traversal and decompression-bomb limits.
- Test cross-project file access and unauthorized API calls.
- Verify keys do not appear in browser source maps, bundles, logs or Git history.
- Test prompt injection embedded in a plan/document.
- Test malicious/oversized mesh data.
- Test camera permission denial, stop and tab-hidden behaviour.
- Test deletion of originals and derived outputs.
- Test rate limiting and cancellation for long-running AI jobs.
- Run dependency and secret scanners in CI.

## 8. Severity and status
- Critical: credential exposure, cross-tenant data leak, arbitrary code execution, public exposure of private customer uploads.
- High: unbounded file processing, unsafe AI operation mutation, missing authorization, persistent camera capture without consent.
- Medium: missing audit history, weak rate limits, ambiguous provenance, unhandled provider failure.
- Low: non-sensitive UI disclosure or recoverable usability issue.

No issue should be marked resolved without a commit, test/evidence and review. This is an initial checklist, not proof that controls are implemented.
