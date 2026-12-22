# User Workflows and Acceptance Criteria

**Date:** 22 December 2026  
**Priority:** Manufacturing R&D first; real estate is a secondary vertical.  
**Status:** Product workflow proposal for founder and Claude review.

## 1. Product boundary

Holo Studio is a 3D understanding, design and visualization workspace. It should help people inspect, communicate and revise spatial/product concepts. It is not initially a replacement for certified CAD, CAE, BIM, surveying or engineering sign-off systems.

The common platform should provide:
- A versioned semantic scene with stable object IDs and units.
- 3D rendering, selection, hierarchy and annotations.
- Input adapters for mouse/keyboard, touch and optional low-hand gestures.
- AI-generated scene/edit proposals with preview, validation, accept/reject and undo.
- Import/export adapters and provenance.
- Clear distinction between measured, observed, inferred and AI-suggested information.

## 2. Manufacturing workflow A — Inspect an assembly

**Actor:** Product designer, manufacturing engineer or student reviewing a mechanical assembly.

**Goal:** Understand the parts and their spatial relationships.

**Steps:**
1. Create a project and import a supported model/assembly or open a sample.
2. Show the model in a 3D viewport with visible hierarchy.
3. Select a component from the parts list or viewport.
4. Highlight the selected component and show its name, dimensions, source and available metadata.
5. Hide/isolate a part or group to inspect internal relationships.
6. Explode the assembly into a deterministic inspection layout.
7. Reassemble it without changing original transforms.

**Inputs:** Supported GLB/glTF first; additional CAD formats only after importer support is implemented and tested.

**Outputs:** Interactive scene, selected-part details, optional saved camera/inspection state and annotations.

**Risks:** Incorrect unit interpretation, lost hierarchy, duplicated IDs, incorrect transforms, misleading mesh-only geometry.

**Acceptance criteria:**
- Imported object count and hierarchy are reported.
- Stable IDs are assigned and persist across save/load.
- Selecting a part highlights the correct object.
- Explode/reassemble returns all parts to original transforms within a documented numeric tolerance.
- Unsupported formats or units produce clear errors, not silent corruption.

## 3. Manufacturing workflow B — Propose and inspect a design change

**Actor:** Product designer or R&D engineer.

**Goal:** Ask the built-in assistant to add or modify a component, then inspect the proposal before accepting it.

**Steps:**
1. Open a validated assembly.
2. Select a part or assembly region.
3. Ask a natural-language request, e.g. “Add a compression spring inside the barrel, behind the refill.”
4. Assistant asks for missing dimensions or constraints rather than inventing critical measurements.
5. AI returns a structured edit proposal referencing existing scene IDs.
6. Validator checks schema, dimensions, bounds and allowed operations.
7. UI previews the proposed geometry and a change summary.
8. User accepts or rejects. Accepted changes become an undoable revision.
9. Export a neutral geometry package for specialist CAD/CAE review where supported.

**Inputs:** Scene, selected part context, user prompt, optional dimensions/reference images.

**Outputs:** Proposed edit, validation report, accepted revision or rejection reason, provenance and export package.

**Risks:** Hallucinated geometry, wrong fit, invalid units, false implication of engineering validation.

**Acceptance criteria:**
- No AI proposal mutates saved scene state before explicit acceptance.
- Reject leaves the scene byte-for-byte or semantically unchanged.
- Accept creates an undoable revision.
- Every generated or changed object records origin and assumptions.
- The UI states that fit, strength, tolerances and manufacturability are unverified until checked in appropriate tools.

## 4. Manufacturing workflow C — Build a concept from an idea or drawing

**Actor:** Founder, product designer, inventor or engineering student.

**Goal:** Turn a verbal concept or a 2D reference into a manipulable early 3D draft.

**Steps:**
1. User describes the object and its intended function.
2. Assistant identifies required parts, approximate geometry and missing information.
3. User can upload a drawing or reference image with permission to process it.
4. System proposes a part breakdown and dimension assumptions.
5. Geometry generator creates a draft from constrained primitives or imported assets.
6. Validator checks object count, bounds, finite geometry, units and hierarchy.
7. User refines the draft conversationally and manually.
8. The final draft can be exported to a specialist tool.

**Inputs:** Text, optional image/drawing, user-specified dimensions and constraints.

**Outputs:** Editable scene draft, part list, assumptions, validation report and export.

**Risks:** A visually plausible model may not be mechanically correct; 2D drawings may omit hidden features and tolerances.

**Acceptance criteria:**
- Unknown dimensions remain unknown or explicitly estimated.
- The system asks targeted clarification questions for critical missing constraints.
- User can inspect and edit each generated component.
- The model is labelled conceptual until independently validated.

## 5. Real-estate workflow D — Reconstruct and walk through a property

**Actor:** Builder sales team, architect, property marketer or property owner.

**Goal:** Create a realistic, full-colour first-person walkthrough from uploaded property evidence.

**Steps:**
1. User creates a property project and sees a clear privacy/processing notice.
2. User uploads a floor plan, photographs, video and/or supported spatial scan.
3. System identifies source type, scale information, room labels and visible features.
4. It aligns evidence into a shared coordinate system and asks the user to confirm ambiguous scale/orientation.
5. AI creates semantic room/wall/opening geometry, assigns observed colours/materials, and marks inferred or unknown areas.
6. System validates connectivity, dimensions, openings and navigation surfaces.
7. User previews the result, sees uncertainty/evidence indicators and corrects errors.
8. User approves a version for walkthrough.
9. User enters continuous first-person mode, walks with keyboard/mouse and looks around naturally.
10. User can pause, reset, exit, switch quality settings and optionally use a guided tour.
11. User can edit finishes or add clearly labelled virtual staging without confusing staging with existing property conditions.

**Inputs:** Floor plan, photographs, video, supported depth/LiDAR scan, user-entered dimensions and corrections.

**Outputs:** Editable full-colour property scene, evidence/uncertainty report, first-person walkthrough and optional shareable presentation after access controls exist.

**Risks:** Inaccurate scale, occluded/unknown spaces, invented finishes, misleading furniture/staging, private home data exposure and motion discomfort.

**Acceptance criteria:**
- Full-colour materials are visible in the accepted scene.
- The user can continuously walk, not only teleport between viewpoints.
- Walls/closed doors/furniture block movement; valid doorways permit passage.
- Reachability and collision tests pass on a known reference flat.
- Measured, observed, inferred and AI-suggested attributes are distinguishable.
- The system never markets an AI reconstruction as a measured survey or certified BIM model.

## 6. Shared interaction principles

- The app must remain usable without a camera. Mouse/keyboard is the baseline.
- Gestures are optional commands, not the only way to operate the product.
- Camera activation requires browser permission, a visible active indicator and a clear stop control.
- Camera frames remain local by default and are not recorded or transmitted unless a separately explained feature explicitly requires it and the user consents.
- Small, low-hand gestures should have smoothing, confidence thresholds, debounce and tracking-loss handling.
- Avoid accidental actions: show selection/hover feedback and require confirmation for destructive edits.
- Support undo for all accepted scene edits.
- Use accessible controls and text alternatives.

## 7. Cross-workflow success measures

Measure separately:
- Task completion time and number of manual steps.
- Selection/gesture accuracy and accidental activation rate.
- Scene import success and hierarchy preservation.
- Geometry validation pass rate and actionable error rate.
- AI proposal acceptance, rejection and correction time.
- Export compatibility in the receiving application.
- Property reconstruction dimensional error and appearance agreement.
- Walkthrough room reachability, collision failures and frame-time stability.
- Per-project compute cost and user-perceived value.

Do not define product success solely by visual impressiveness or AI-generated draft percentage. Collect evidence from real workflows and consenting pilot users.

## 8. Founder decisions still required

- Which manufacturing workflow should be the first customer-facing pilot?
- Which CAD/3D import format should be the first supported format beyond GLB/glTF?
- Which scan format/device should be supported first for property reconstruction?
- Should AI processing default to local-only where possible, or offer an explicit hosted mode?
- What minimum hardware target should define Lite quality?

These decisions should be made from user needs, test assets, licensing and measured implementation cost—not assumptions.
