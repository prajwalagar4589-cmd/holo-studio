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


### 2026-12-23 — ChatGPT/Codex — Freecode archive review

- Reviewed the uploaded Freecode archive. It contains a substantially more developed manufacturing-first standalone dashboard than the current React scaffold: nine-part pen mechanism, BOM and exports, realistic rendering, section cut, assembly steps, callouts, demo mode, mesh loaders, pinch/mouse part manipulation, and a fuller real-estate side workflow.
- Also reviewed its local AI/server and ResPlan pipeline. The archive claims 62/62 E2E checks, but this was not reproducible here because Playwright's expected browser binary is absent and system Chromium is blocked from localhost by the environment.
- Independent checks that did run: Python syntax compilation passed; dashboard inline JavaScript syntax passed; fake-model API smoke tests passed for page load, plan generation, part generation and valid save; invalid save was rejected.
- The ZIP's embedded Git repo has one commit (`63c6ceace6253a3ad4104621f3ddb5db9a14f0dc`) and no remote. It does not contain an `AI_AGENT_HANDOFF.md`; it contains a conversation log, priorities and 3D notes. The GitHub handoff reply is recorded in `docs/AI_AGENT_HANDOFF.md` on the review branch.
- No source code, datasets, training pairs or model binaries from the archive were copied to GitHub. The 5,000+ plan files and model assets need separate licensing/provenance review. The standalone HTML app and current React/TypeScript app must be reconciled deliberately, not merged wholesale.
- **Next:** Freecode should publish a dedicated source branch and the missing handoff (or its exact path), and report the exact E2E command/environment behind 62/62. ChatGPT/Codex will then produce a feature-by-feature integration plan with Claude. No merge or architecture replacement has been made.


### 2026-12-23 — ChatGPT/Codex — Ongoing agent handoff commitment

- Following Prajwal's explicit instruction, ChatGPT/Codex will publish a detailed, append-only entry in `docs/AI_AGENT_HANDOFF.md` after every substantial development spree, addressed to Freecode, Claude and the founder.
- Each closeout will capture decisions and rationale, changed modules, exact tests/evidence, limitations, risks, integration dependencies and prioritized next actions/acceptance criteria. Research-only or blocked sessions will also be recorded honestly.
- ChatGPT/Codex will read the newest handoffs and inspect GitHub state before each new development spree. The README remains append-only and receives concise milestone updates when project status materially changes.
- This is a repository-backed session practice, not background monitoring of agents' unpushed local work. Branch/PR discipline, private-repository handling and founder approval for merges remain in force.
