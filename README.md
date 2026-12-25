# Holo Studio

Holo Studio is a gesture-controlled 3D visualization and design workspace. The long-term vision is to turn verbal ideas or 2D blueprints into editable 3D drafts, refine them through conversation, and inspect them with small hand gestures. The initial business focus is real estate, especially showing prospective buyers a walkthrough of an under-construction flat. Manufacturing and prototyping are additional use cases.

## Collaboration

All agents must follow [Rules and Regulations](RULES_AND_REGULATIONS.md). Claude should maintain the operating plan and propose rules for Prajwal's review.

Priority order is **Claude (lead), ChatGPT/Codex, Gemini, DeepSeek**, followed by additional models as Prajwal adds them. Claude coordinates the shared project and approves proposals. All agents work toward the same goals and review the latest changes before editing.

At the start of every Claude session, Claude must publish the goal for the next few sessions, the immediate goal, measurable acceptance values and tests, and the division of work. ChatGPT and Gemini work toward those goals alongside Claude. If another agent starts first, it records a provisional plan for Claude to review. Continue iterations until agreed acceptance values and tests pass, or record the blocker and evidence for Prajwal. Never claim a pass without running the check.

Each model should append its own dated session result and build suggestions here. Include agent name, goal, changes, tests, evidence, next steps and branch or commit links. Claude records approval, rejection or deferral with reasons based on safety, plausibility, profitability and ease of execution. Suggestions remain proposals until approved. Use separate branches and review before merging. Avoid overwriting another agent's log or concurrent changes. Escalate material scope, cost and safety decisions to Prajwal.

These instructions coordinate agents when they are connected and active. They do not start other models or grant them repository access. Never commit credentials or private customer data.

## Proposed architecture

Start with a browser-based prototype, then add AI and real estate capabilities incrementally. These are starting choices for Claude to review and revise as evidence comes in.

| Layer | Proposed approach |
| --- | --- |
| Workspace | React and TypeScript for the UI, Three.js with React Three Fiber for rendering, camera controls, selection and exploded views. |
| Gesture tracking | MediaPipe Hand Landmarker in the browser, with a small mapping layer for low-hand gestures. Smooth landmarks, debounce actions and keep mouse/keyboard controls available. Profile frame rate on the target laptop. |
| Scene model | A versioned JSON scene description with object IDs, transforms, dimensions, materials, hierarchy and named assembly parts. Keep the scene state independent of the renderer so AI edits can be validated and undone. |
| AI workflow | A Python/FastAPI service accepts text or blueprint inputs and returns a proposed structured scene or edit operations. Start with an interchangeable external model adapter. Validate outputs and show a preview before applying changes. Keep API keys server-side. |
| Geometry and export | Begin with simple parametric meshes and imported glTF/GLB assets. Export scene assets and metadata for external tools. Evaluate Blender or a CAD kernel for richer geometry when needed. |
| Real estate | Start with a manually prepared apartment scene and a guided walkthrough. Add floor-plan interpretation and scan import after evaluating accuracy, scale and capture requirements. |

### Data flow

Camera frames stay in the browser for hand tracking. Gestures map to scene commands, which update the renderer. Text and blueprint inputs go to the AI service only when the user requests generation. The service proposes a scene or validated edits, then the user accepts or revises the draft. Preserve undo history and distinguish estimated dimensions from verified measurements.

### Milestones

1. **Pen demo** — Show a pen with body, refill, spring and tip. A gesture switches between assembled and exploded views. Include mouse controls and measure responsiveness.
2. **Conversational edits** — Generate a draft from a text prompt, then apply a request such as adding a spring. Validate scene edits and show changes before acceptance.
3. **Blueprint experiment** — Test a small set of floor plans with known dimensions. Measure geometry and scale errors, and flag missing information for review.
4. **Real estate demo** — Present a furnished flat walkthrough suitable for a builder's sales office. Evaluate usability and rendering performance with prospective users.
5. **Business validation** — Interview builders, estimate scene preparation costs and test willingness to pay before committing to production scope.

The desired draft-to-refinement workflow is an aspiration. Accuracy depends on input quality and must be measured. A visual model needs independent dimensional verification before manufacturing use.

## Scope and timing

Prajwal has authorized initial infrastructure now. The scaffold is a starting point for Claude to reconcile with its existing build. The broader build schedule remains subject to Prajwal's direction.

## Current implementation

See [development](docs/development.md) for setup and current limitations. The browser workspace supports pen selection, exploded view, movement and undo. The local Python service provides a deterministic draft template. Gesture mapping is unit tested independently. Live camera tracking, external AI, blueprint processing, export and production hosting remain to be integrated.

The proposed business advantage and pilot scorecard are in [business validation](docs/business.md). The advantage requires evidence from consenting customers. Claude should review pilot gates before investment.

For the hosted browser preview, see [deployment instructions](docs/deployment.md). A Render Blueprint and Docker-based single-origin preview are prepared on the `codex/render-preview-readiness` branch; deployment still requires Prajwal to connect and confirm the Render service.

## Session log

### 2026-12-22 — Codex

- Goal: Document the project direction, proposed architecture and collaboration process.
- Completed: Added the initial architecture, milestones and session handoff format. Claude is designated project lead.
- Verification: Confirmed the repository is private before updating this README.
- Next few sessions: Claude reviews the architecture and sets the next goals. Codex can research feasibility and review the proposed demo scope alongside Claude.
- Open questions: Which input format and sample assets should the first demo use? What frame-rate target and hardware should be measured?

### 2026-12-22 — Codex

- Goal: Initialize the shared development scaffold and collaboration process.
- Completed: Added browser workspace, scene validation and edits, local draft service, gesture mapper, tests, CI, setup instructions and business validation plan.
- Verification: Five JavaScript tests, two Python tests and the production build passed locally. Build reported a large bundle warning.
- Next few sessions: Claude should review the scaffold against its existing build, set acceptance criteria and assign integration tasks to ChatGPT and Gemini.
- Open items: Live tracking, external AI, export, real estate workflows and pilot economics need validation. The local draft service uses a template.

### 2026-12-22 — Codex, governance draft

- Added editable rules and regulations, agent entry points and DeepSeek participation.
- Claude should review the draft and propose the operating plan and acceptance criteria. Approval is pending.

### 2026-12-25 — ChatGPT/Codex

- Goal: Make the existing prototype deployable as a browser preview without changing the product's data/privacy boundary.
- Completed on branch `codex/render-preview-readiness`: added a multi-stage Docker build (Node 20 frontend build + Python 3.12 runtime), Render Blueprint, deployment instructions, a Docker build-context ignore list for large training assets and Git history, and updated the local Python service to serve the built frontend and API from one origin. Added a Render-compatible `PORT` binding, health endpoint, bounded request size, and basic browser security headers.
- Verification: Python syntax check passed. HTTP smoke tests passed for health, static homepage, successful local pen draft and rejection of an unsupported prompt. Full npm build and JavaScript suite were not rerun in this environment.
- Safety: Preview uses a deterministic pen template only. No authentication, persistence or customer-data protections; do not upload customer plans or confidential files. Render deployment has not been created.
- Next: Review/merge this branch, then Prajwal can connect the repository in Render and explicitly create the preview service. After deployment, test camera permissions and the prototype on target devices.
- Branch: [codex/render-preview-readiness](https://github.com/prajwalagar4589-cmd/holo-studio/tree/codex/render-preview-readiness)
- Latest branch commit: [251835e](https://github.com/prajwalagar4589-cmd/holo-studio/commit/251835ee91dda84deb16ee869f3409db44b73542)
