# Holo Studio

Holo Studio is a gesture-controlled 3D visualization and design workspace. The long-term vision is to turn verbal ideas or 2D blueprints into editable 3D drafts, refine them through conversation, and inspect them with small hand gestures. The initial business focus is real estate, especially showing prospective buyers a walkthrough of an under-construction flat. Manufacturing and prototyping are additional use cases.

## Collaboration

**Claude is the project lead. Codex (ChatGPT) is the collaborating implementation and review partner.** Both agents should work toward Prajwal's vision, read this README and the latest session log before starting, and complement each other's work. Claude coordinates priorities and architecture decisions. Codex can implement agreed tasks, review changes, test, and flag risks. Record decisions and handoffs so either agent can continue without repeating work.

At the start of each session, Claude must state the goal for the next few sessions, the immediate session goal, and the proposed division of work. If Codex starts first, record a provisional goal and ask Claude to confirm it at its next session. Both agents should check for work already in progress before editing the same files. Use separate branches for implementation and review each other's changes before merging. Escalate decisions affecting scope or cost to Prajwal.

At the end of every session, append a dated entry below with the agent name, goal, work completed, verification, open questions, and next steps. Record branch or commit links when available. Never put credentials or private customer data in logs.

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

Prajwal plans to start building after JEE Advanced in May 2027. Until then, focus on planning and research unless he changes that direction. The initial architecture favors a small demonstrable workflow and external AI tools where useful.

## Session log

### 2026-12-22 — Codex

- Goal: Document the project direction, proposed architecture and collaboration process.
- Completed: Added the initial architecture, milestones and session handoff format. Claude is designated project lead.
- Verification: Confirmed the repository is private before updating this README.
- Next few sessions: Claude reviews the architecture and sets the next goals. Codex can research feasibility and review the proposed demo scope alongside Claude.
- Open questions: Which input format and sample assets should the first demo use? What frame-rate target and hardware should be measured?
