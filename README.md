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

1. **Life-size Iron Man armour flagship demo** — Replace the pen as the primary demonstration subject with a full-body, millimetre-scaled, multi-part cinematic armour assembly. Build the digital engineering model first: component hierarchy, source provenance, measured-versus-estimated dimensions, explode/reassemble, section cuts, inspection and articulation previews. See [Iron Man armour demo specification](docs/IRON_MAN_ARMOUR_DEMO.md). The pen remains only as a lightweight regression fixture.
2. **Conversational edits** — Generate or modify armour components from text, validate proposed edits, preview changes and preserve undo. Do not claim AI-generated dimensions are verified.
3. **Blueprint experiment** — Test a small set of floor plans with known dimensions. Measure geometry and scale errors, and flag missing information for review.
4. **Real estate demo** — Keep the furnished flat walkthrough working as a separate product track. Evaluate usability and rendering performance with prospective users.
5. **Business validation** — Interview manufacturers and builders, estimate scene preparation costs and test willingness to pay before committing to production scope.

The suit is a visualisation and engineering-workflow benchmark, not a claim that Holo Studio is building a powered exoskeleton. Exact millimetre accuracy requires licensed source geometry or independently validated measurements; estimates must remain labelled.

The desired draft-to-refinement workflow is an aspiration. Accuracy depends on input quality and must be measured. A visual model needs independent dimensional verification before manufacturing use.

## Scope and timing

Prajwal has authorized initial infrastructure now. The scaffold is a starting point for Claude to reconcile with its existing build. The broader build schedule remains subject to Prajwal's direction.

## Current implementation

See [development](docs/development.md) for setup and current limitations. The browser workspace currently supports the earlier pen scaffold's selection, exploded view, movement and undo. The life-size armour scene is the next flagship implementation target; it is specified but not yet implemented. The local Python service provides a deterministic draft template. Gesture mapping is unit tested independently. Live camera tracking, external AI, blueprint processing, export and production hosting remain to be integrated.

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


### 2026-12-25 — ChatGPT/Codex

- Goal: Replace the pen prototype as the flagship demo subject with a life-size Iron Man armour engineering model.
- Completed: Added [docs/IRON_MAN_ARMOUR_DEMO.md](docs/IRON_MAN_ARMOUR_DEMO.md), covering the component taxonomy, millimetre accuracy contract, source provenance, licensing constraints, scene schema, interaction workflows, low-spec performance plan and acceptance gates. Updated the milestones to make the suit the flagship target and retain the pen only as a regression fixture.
- Verification: Reviewed the current main-branch README and development notes before editing. Researched public CGTrader, Cults3D and Sketchfab listings. No candidate mesh has yet been downloaded, license-cleared, inspected or dimensionally validated; no suit scene is claimed as implemented.
- Next: Implement a dedicated armour scene and model-intake pipeline on this branch. Claude should review the suit variant and source/licensing approach before asset integration. Use Mark III only as the provisional variant until Prajwal confirms the exact film suit.
- Branch: feature/life-size-iron-man-suit-demo
