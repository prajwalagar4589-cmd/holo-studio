# Holo Studio — honest progress snapshot

**Updated:** 23 December 2026  
**Product priority:** Manufacturing R&D first; real estate is a secondary product track.

This is a capability-based status report, not a percentage-of-completion claim. The product is still an early prototype made of multiple branches and two competing dashboard shells. No PR has been merged into `main`.

## Current capability

| Area | Status | What is actually present | What remains |
|---|---|---|---|
| Manufacturing 3D demo | Strong prototype | Standalone Three.js dashboard with nine-part click pen, exploded view, part selection/manipulation, materials, section cut, assembly sequence, callouts and demo mode | Reconcile exact Freecode source; unify scene model; test real assemblies and target laptop |
| BOM and estimates | Prototype | Dimensions, assumed material/density/cost, mass/cost estimates, CSV/JSON export | Mark assumptions clearly; validate units/material database; no certified cost or engineering result |
| Model import/export | Partial | Standalone loader for STL/GLB/OBJ and STL export; React mesh analysis foundation exists | Validate real-world files, units, malformed assets, GLB/OBJ/STL round-trip; STEP/CAD kernel support |
| Geometry inspection | Partial | React inspector, measurement/calibration, triangle-mesh bounds/surface/conditional volume, prototype build-envelope checks | Connect imported meshes end-to-end; CAD-grade validity, tolerances, feature recognition, stress simulation |
| AI-assisted design | Early prototype | Standalone text-to-part/plan endpoints and deterministic React proposal boundary | Live provider verification, local Ollama adapter, robust prompt-to-geometry, edit conversation, evaluation corpus and approval UX |
| Scene editing | Partial | Canonical scene schema, validation, immutable transforms, undo history and explode/reassemble work on development branches | Unify with standalone scene representation; add richer geometry/constraints/history persistence |
| Real estate | Early prototype | Furnishing, room measurements, floor-plan tracing/calibration, openings, synthetic full-colour viewport and single-storey first-person navigation | Automatic plan recognition/OCR, image/scan reconstruction, multi-floor/stairs, photorealistic materials and reliable walkthrough |
| Gesture control | Early prototype | Gesture mapper/hardening and synthetic landmark tests; standalone pinch/mouse manipulation | Live MediaPipe webcam pipeline, human testing, fatigue/false-trigger study and laptop profiling |
| Dashboard experience | Two working prototypes, not unified | React shell plus standalone manufacturing dashboard | Choose and integrate one product shell after architecture review; consistent navigation/workspaces |
| Local setup | Partial | Vite setup and standalone Python server; PowerShell launcher added on this branch | Clean Windows setup test, dependency lock/reproducible install, packaged launcher and logs |
| Automated tests | Good foundations, incomplete coverage | CI/unit tests reported on React branches; Freecode archive reports 62/62 E2E | Reproduce Freecode E2E from source; browser E2E for integrated app; real device/provider tests |
| Production readiness | Not ready | Local demos and development branches | Security review, data rights, robust validation, performance, installer, persistence, support and pilot evidence |

## What has been verified

- Earlier React branches report GitHub Actions passing for the scene/property work, including 104/104 Node tests, TypeScript/Vite build, scene-schema validation and Python service tests. Browser E2E and real-plan accuracy were not covered.
- The Freecode archive was independently smoke-checked: Python syntax, inline JavaScript syntax and fake-model API smoke routes passed. Full Playwright E2E could not be run in this environment because the Playwright browser executable was absent and system Chromium navigation to localhost was blocked.
- Freecode's README claims 62/62 E2E checks, but this result remains unverified independently here.
- Real webcam, human gesture, real AI provider, real speech, actual CAD files, founder laptop performance and real AR glasses have not been validated.

## Near-term order

1. Obtain Freecode's exact source branch and reproducible test command.
2. Diff the Freecode dashboard/server against the earlier standalone import; keep the stronger version and preserve provenance.
3. Run the standalone dashboard locally on Windows using the launcher and capture a founder-review screenshot/video.
4. Agree one shared scene contract and decide which standalone manufacturing features to port first.
5. Integrate BOM, assembly sequence, section cut and model import into the long-term dashboard with regression tests.
6. Connect real local AI only after provider/data boundaries and model capabilities are tested; keep a deterministic offline mode.
7. Bring the real-estate side track forward after manufacturing workflow parity is improving.
8. Run live webcam and target-laptop tests before calling gesture/performance ready.

## Overall assessment

Holo Studio has a compelling prototype/demo foundation, not a finished R&D product. The strongest progress is the visible 3D manufacturing interaction and the underlying scene/property engineering foundations. The largest remaining work is unification, real AI integration, robust CAD-grade geometry and real-device validation.
