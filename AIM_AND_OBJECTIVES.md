# Holo Studio — Aim, Vision and Product Objectives

**Status:** Founder-aligned working direction, prepared 22 December 2026. Claude review pending. Planned capabilities are not claims of completed functionality.

## 1. Central aim

Holo Studio aims to become an intuitive 3D design, inspection and visualization workspace that helps people understand, manipulate, refine and communicate complex objects and spaces without first becoming expert CAD operators.

It combines:
- A responsive 3D workspace for viewing, selecting, separating, inspecting and editing objects.
- Natural interaction through small hand gestures, mouse, keyboard and eventually voice.
- AI-assisted generation of editable 3D drafts from verbal descriptions, 2D drawings/blueprints and existing assets.
- Conversational refinement with preview, acceptance/rejection and undo.
- Interoperability with professional CAD/CAE and specialist tools so designs can be checked using appropriate engineering workflows.

The inspiration is the clarity and spatial interaction of a J.A.R.V.I.S.-style interface. The product must work well on a normal monitor before any physical hologram hardware is considered.

## 2. Markets and priority

### Primary: manufacturing R&D, product design and prototyping

The current primary direction is to help manufacturing teams and product developers inspect assemblies, understand internal components, communicate design intent and create/refine early-stage concepts.

Potential workflows:
- Import an existing assembly or individual parts.
- Display products as structured 3D assemblies.
- Select a part from the scene or hierarchy and highlight it in both places.
- Explode and reassemble components while preserving their relationships.
- Add annotations, dimensions and design notes.
- Ask AI to propose a component or modification, preview it, validate it and accept/reject it.
- Export to established formats and specialist CAD/CAE software for detailed engineering and simulation.

The exploded-view pen is a simple first demonstrator of part identity, hierarchy and interaction. It is not the long-term product boundary.

### Secondary: real estate and architecture visualization

Real estate remains an important secondary application, especially builders' sales offices demonstrating flats that are still under construction.

Potential workflows:
- Import a floor plan or scan/capture an existing house.
- Convert the plan into a navigable 3D draft with dimensions and uncertainty clearly marked.
- Walk through a furnished flat while physically remaining in one place.
- Isolate rooms, walls, furniture or building features to explain a property.
- Compare layouts and design options.

The house-scan/standing-in-one-place walkthrough is a product hypothesis requiring capture, alignment, rendering and usability research. Do not describe it as already solved.

### Why manufacturing first

Manufacturing R&D is the founder's current primary direction. The architecture must therefore prioritize general 3D assemblies, part identity, hierarchy, editing, export and validation. Do not hard-code the product around apartment rooms and floor-plan data. Real estate should be a vertical workflow on the same scene foundation.

## 3. Initial users to validate

1. Small and mid-sized manufacturers needing to explain or inspect assemblies.
2. Product designers, prototyping teams and independent inventors.
3. R&D engineers needing fast concept visualization and communication.
4. Builders and real-estate sales teams as a secondary segment.
5. Education/technical training only if user research demonstrates a real need.

Different groups have different accuracy, security, file-format and workflow requirements. Interview users before prioritizing segment-specific features.

## 4. Core experience principles

1. The 3D model is the focus; the central scene receives the most space.
2. A parts/object hierarchy identifies components. Selecting or pointing at a component highlights it in the scene.
3. A compact readout shows the current hand/action, tracking status and active mode.
4. Gestures are small and comfortable, with hands low near the natural working position. Do not require prolonged arms-outstretched movement.
5. Mouse, keyboard and touch remain available. Gesture tracking is an enhancement, never the only control method.
6. AI suggestions are previews. Users approve changes, can undo them and can return to the original model.
7. Estimated, AI-generated, scanned and measured geometry are clearly distinguished.
8. Responsiveness on an ordinary laptop matters more than decorative effects or a high-end GPU requirement.
9. Build a useful monitor-first workspace before custom optics, wearable cameras or floating-display hardware.

## 5. Product architecture objective

Build a stable, provider-independent 3D scene platform with these layers:

- Workspace UI: dashboard, viewport, hierarchy, properties, status, import/export and project controls.
- Scene core: versioned structured data, stable IDs, units, transforms, hierarchy, geometry references, materials, metadata and undo/redo.
- Rendering: Three.js initially; renderer objects must not own canonical project state.
- Input: MediaPipe hand landmarks mapped to deliberate commands, plus mouse/keyboard/touch.
- Geometry: primitives, transforms, assembly/explode, selection, measurement and later parametric/CAD-backed operations.
- AI orchestration: interchangeable model adapters proposing structured scene changes from text, images or drawings.
- Validation: schema, geometric and domain-specific checks, uncertainty and provenance, explicit user approval.
- Interoperability: useful formats such as GLB/glTF, OBJ and STL, plus specialist tools where justified.
- Specialist validation: export to suitable CAD/CAE tools; do not imply visual generation is engineering simulation.

The repository contains both an existing React/Vite scaffold and a standalone Three.js/MediaPipe dashboard/server prototype. Preserve both until a deliberate integration decision is documented and tested.

## 6. AI ambition and realistic workflow

1. User describes an object or supplies a drawing/blueprint.
2. AI produces a structured, editable draft.
3. The app validates the data and shows missing information, estimates and warnings.
4. User requests refinements conversationally.
5. Each proposed change appears as a preview/diff.
6. User accepts or rejects; accepted changes are undoable and saved.
7. The model can be exported for specialist design or simulation.

The previously discussed 50–75% starting-draft accuracy is a hypothesis to measure, not a promise. Define task-specific metrics and evaluate held-out examples. Blueprint interpretation must address scale, orientation, boundaries and uncertainty; visual plausibility is not dimensional accuracy.

Choose practical free/low-cost models behind a replaceable adapter. Verify current free-tier limits, commercial rights, retention and data handling before adoption. Do not lock the product to a named model without a documented evaluation.

## 7. Demonstration strategy

### First: exploded-view pen
- Recognizable assembly with body, refill, spring, tip and meaningful components.
- Parts list linked to selectable 3D parts.
- Assembled/exploded state with smooth reversible transition.
- Gesture interaction for selection and explode/reassemble, with mouse fallback.
- Compact tracking/action readout.
- Later, an AI-proposed component addition with safe preview and acceptance.

This validates the scene foundation, hierarchy, interaction loop and performance. Do not spend weeks on decorative effects before these work.

### Next: manufacturing-relevant assembly
Choose an assembly based on user interviews and accessible/licensable assets. Demonstrate a real inspection or design-communication workflow beyond the pen.

### Secondary: real-estate flat
Use a known-dimension plan and manually verified reference model. Compare generated geometry to ground truth and show uncertainty. Only then explore a builder sales-office walkthrough.

## 8. What Holo Studio is not yet

- Not a replacement for professional parametric CAD, CAE, CAM, BIM or surveying software.
- Not a guarantee that generated geometry is manufacturable, structurally safe or dimensionally accurate.
- Not a certified architectural or engineering design system.
- Not a machine, robot or CNC controller.
- Not dependent on custom hologram hardware.
- Not an autonomous agent permitted to modify files or send data externally without approval.

## 9. Success measures

Technical:
- Reliable import/display of selected target formats.
- Correct part identity and hierarchy for supported assemblies.
- Selection/highlighting consistency between tree and viewport.
- Repeatable explode/reassemble without corrupting transforms.
- Stable frame rate and input latency on the target machine.
- Gesture reliability across lighting, hand position and tracking loss, with usable fallbacks.
- AI structured-output validity, edit success, geometric error, missing-information rate, latency and cost.
- Reproducible tests and documented failure cases.

User/business:
- Target users complete a representative inspection/explanation task more quickly or clearly than with their current method.
- Users understand measured versus estimated geometry.
- Setup and model-preparation effort is acceptable.
- A buyer expresses willingness to pilot/pay after seeing the workflow.
- Customer data is handled under clear privacy, security and ownership terms.

## 10. Founder constraints and assumptions

- Intensive build work is planned after JEE Advanced, around May 2027. Until then, prioritize planning, architecture, safe prototype review, documentation and small preparatory tasks; do not assume the founder can run extensive local tests immediately.
- Prefer free/open-source tools and free tiers initially. Hardware can be considered later, but is not the first blocker.
- First usable product should work on an ordinary screen and available laptop; measure performance rather than assuming hardware capability.
- Keep the repository private. Do not share source, data or designs with new external services without explicit approval.

## 11. Definition of a successful first product slice

A user opens Holo Studio on a normal screen, loads a supported 3D assembly, sees its component hierarchy, selects/highlights a part, explodes and reassembles it with a small gesture or conventional control, adds an AI-proposed part as a reversible preview, and exports the result without losing source provenance. The workflow runs responsively on the target machine and makes no unsupported engineering-validity claims.


## 12. Real-estate experience requirement — full-colour AI reconstruction and first-person walk

The real-estate vertical must ultimately let a user upload property images and/or scans and have Holo Studio's built-in AI construct an editable, full-colour 3D environment. The result must support a realistic first-person walkthrough: the user can enter the property, look around and move through rooms as if walking inside the flat. A headset is not required; a normal monitor is the baseline.

This is a founder-specified product requirement, not a claim that the feature is already implemented. See [Real-Estate AI Reconstruction and First-Person Walkthrough Specification](docs/REAL_ESTATE_WALKTHROUGH_SPEC.md) for the detailed workflow, architecture, safety rules and acceptance gates.

Requirements:
- Accept floor plans, photos and supported scans as distinct evidence types; combine them when supplied.
- Generate full-colour walls, floors, ceilings, openings, materials, lighting and optional furnishing, not only a monochrome wireframe.
- Use AI for understanding and refinement, deterministic geometry tools for construction and validation, and a real-time renderer for the walkthrough.
- Support first-person movement, look controls, collision, floor detection, doorway traversal, exit-to-editor and conventional keyboard/mouse controls.
- Preserve an editable semantic model: rooms, walls, doors, windows, stairs and furniture must remain separately selectable.
- Distinguish measured/imported facts from inferred geometry and AI-suggested appearance or furnishing. Show unknowns and warnings.
- A floor plan alone cannot establish all visual details or vertical dimensions. Ask for additional evidence or mark assumptions; never portray guesses as verified facts.
- Keep property files private by default. Any hosted AI processing or sharing requires clear user consent.
- Evaluate geometry accuracy, appearance consistency, navigation reliability, performance and preparation time independently.

The walkthrough is a secondary vertical in the overall product strategy. Its architecture must reuse the shared scene core rather than creating a disconnected real-estate-only renderer.
