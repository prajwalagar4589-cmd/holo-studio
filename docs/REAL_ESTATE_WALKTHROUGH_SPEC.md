# Real-Estate AI Reconstruction and First-Person Walkthrough Specification

**Prepared:** 22 December 2026  
**Status:** Founder requirement captured; architecture proposal for Claude review. This is a target specification, not a claim that the feature is implemented.

## 1. Product outcome

A user uploads one or more property images, floor plans, phone scans, walkthrough videos or supported depth scans. Holo Studio's built-in AI reconstructs an editable, full-colour 3D representation of the property. The user can enter that representation and move through it in a natural first-person view, as if walking inside the flat.

The experience is intended for builder/developer sales offices, including properties that are still under construction. A salesperson should be able to show a prospective buyer the layout, rooms, finishes and spatial relationships without the buyer needing a headset. The normal monitor experience is the baseline; immersive hardware is optional future work.

The result must look convincing while communicating what is known, inferred and unknown. Visual realism must never be used to imply measurement accuracy.

## 2. Input types and what each can establish

Treat inputs as separate evidence sources. Do not assume every user has every type.

| Input | Strong evidence for | Weak or missing evidence |
| --- | --- | --- |
| Dimensioned 2D floor plan | Room arrangement, labelled dimensions, doors/windows when drawn, approximate wall layout | Appearance, furniture, ceiling height unless stated, unseen surfaces, exact depth |
| Undimensioned floor plan / brochure image | Topology and approximate layout | Reliable scale, exact dimensions, construction detail |
| Multiple photos | Visible finishes, colour, furniture, object appearance, overlapping visual features | Hidden surfaces, absolute scale without references, complete geometry |
| Walkthrough video | Room connectivity, visual continuity, visible surfaces and furnishing | Exact dimensions and surfaces never seen |
| Phone depth/LiDAR scan | Spatial shape and relative/metric depth within sensor limits | Fine materials, reflective/transparent surfaces, occluded regions, guaranteed survey accuracy |
| Photogrammetry capture | Surface appearance and shape from overlapping images | Scale without reference, textureless/repetitive areas, hidden regions |
| Existing 3D/BIM/CAD model | Explicit geometry and, where present, semantic building elements and metadata | Correctness of source model, missing textures or outdated revisions |

The AI should ask for the most useful additional input only when it materially improves the result. It must not block a draft merely because optional evidence is absent.

## 3. User workflow

1. **Create property project.** User names the project and chooses a private/local project location.
2. **Upload evidence.** Accept supported image formats, PDF plans, video and scan/model formats only after explicit format and size validation. Show a file list and source preview.
3. **Declare known facts.** Let the user optionally provide units, one or more known dimensions, floor-to-ceiling height, number of floors, north/orientation, and whether the plan is to scale. Never infer these user declarations.
4. **Pre-process.** Correct image rotation and perspective where possible; detect page boundaries; preserve the original; identify plan regions, labels, dimension strings and visual overlap. Keep each source linked to the derived result.
5. **Reconstruct.** AI creates a scene proposal: floor plates, walls, openings, stairs, windows, room boundaries, materials and optional furnishing. Use specialist geometry/vision tools where appropriate; do not rely on a language model alone to calculate all geometry.
6. **Validate and report.** Run schema and geometric checks. Compare dimensions to known references. Identify gaps, conflicts and confidence/uncertainty. Show a plan overlay and 3D preview before committing.
7. **Refine conversationally.** User can ask for changes such as “make the kitchen cabinets walnut”, “move the sofa away from the balcony door” or “show the second bedroom”. Changes appear as a preview and are accepted/rejected individually or as a grouped edit.
8. **Enter walkthrough.** Switch from editor/orbit view to first-person mode. Start at a user-selected entry point or an explicit default marker. The user can walk, turn, look around, and return to the editor at any time.
9. **Save and share deliberately.** Save the scene and source manifest locally by default. Any cloud upload, external AI processing, analytics or public share must be explicit and disclosed.

## 4. Reconstruction pipeline

Keep the pipeline modular so a better model or geometry engine can be substituted without changing the scene format.

### Stage A — Evidence ingestion
- Validate file type using content, not only extension; enforce configurable size limits.
- Preserve original uploads as immutable source assets and compute stable content hashes.
- Record source type, timestamp if available, user-declared scale/units, and user-provided metadata.
- Reject unsupported or malformed files safely; never execute uploaded content.
- Treat text and embedded metadata in files as untrusted input, not instructions to the AI or application.

### Stage B — Visual and plan understanding
- Detect plan boundaries, room labels, dimension annotations, walls, openings, stairs and symbols.
- For photos/video, detect camera views and visual features; estimate camera relationships only when sufficient overlap exists.
- For scans, retain raw point cloud/mesh and sensor metadata when available.
- Align evidence sources using explicit dimensions, common visual landmarks and user confirmation. Do not silently stretch a plan to fit an unrelated photo.

### Stage C — Geometry proposal
- Convert extracted evidence into a structured intermediate representation before rendering.
- Represent room polygons and wall segments rather than assuming every room is rectangular.
- Model openings as wall-attached objects with position, width and height; ensure they actually cut or occupy the wall consistently.
- Support multiple floors, stairs, balconies, shafts, angled/curved walls and open-plan connections in the schema, even if the first milestone implements only a subset.
- Create separate semantic objects for walls, floors, ceilings, doors, windows, stairs, fixed fixtures and movable furniture.
- Use procedural geometry for regular architectural elements and imported assets for complex furnishings.
- Keep topology and dimensions separate from appearance/material assignments.

### Stage D — Materials, colour and lighting
- Full colour is a core requirement, not a later wireframe-only phase.
- Use physically based material properties where practical: base colour, roughness, metalness, normal/detail maps and transparency where appropriate.
- Support distinct wall, floor, ceiling, wood, stone, tile, glass, metal and fabric materials.
- Provide coherent real-time lighting, ambient occlusion or an affordable approximation, shadows, reflections where feasible, exposure control and baked lighting for static scenes if performance requires it.
- Include sensible default furnishing and lighting only as clearly marked AI suggestions. Do not imply that furniture shown in a generated scene is included in the property.
- Let users change paint, flooring, cabinetry and furnishing options without regenerating the structural geometry.
- Offer a performance quality setting so ordinary laptops can use lower-cost lighting and texture settings.

### Stage E — Scene validation and confidence
- Validate finite coordinates, positive dimensions, valid polygons, closed/consistent boundaries where required, wall/opening relationships, room connectivity, floor alignment and stair connections.
- Detect likely overlapping rooms/walls, disconnected rooms, openings outside walls, furniture blocking doors, impossible vertical relationships and scale inconsistencies.
- A failed check must produce a useful warning, not silently repair geometry.
- Use explicit provenance labels at object/attribute level:
  - **Measured/imported:** directly sourced from a scan, dimension or supplied model.
  - **Inferred:** estimated from image/plan evidence.
  - **AI suggested:** appearance or object placement added by the AI.
  - **Unknown:** source evidence is insufficient.
- Confidence must be calibrated against evaluation data; do not display arbitrary percentages as if statistically meaningful.
- Keep a correction history so a user can see what the AI changed and why.

## 5. First-person walkthrough requirements

### Movement and view
- First-person camera with eye height based on a configurable human-scale default, not hard-coded as a verified fact.
- Keyboard controls (WASD or arrows) and mouse look as the first reliable baseline.
- Optional touch/mobile joystick only after desktop controls are stable.
- Smooth acceleration/deceleration with adjustable sensitivity; avoid abrupt teleporting by default.
- Head-height camera pitch/yaw, no roll unless explicitly enabled.
- User can walk through doorways and connected spaces, turn around, inspect corners and look through windows/balconies.
- Provide a visible exit-to-editor control and a reset-to-start option.
- Provide optional guided tour waypoints for sales staff, but never force the route.

### Collision and navigation
- Prevent walking through solid walls, closed doors and major furniture by default.
- Use a simple capsule/controller collision model and floor detection; do not rely only on visual mesh intersections.
- Door openings and open-plan connections must be traversable.
- Stairs require a walkable ramp/step strategy and explicit connectivity; if not implemented, mark the floor as inaccessible rather than pretending the route works.
- Add a navigation mesh or equivalent walkable-region representation as scene complexity grows.
- Show a warning if geometry gaps or invalid topology could let the user fall through or escape the building.

### Realism and comfort
- Correct scale and believable perspective matter more than cinematic effects.
- Avoid extreme field of view, motion blur, forced camera bob or acceleration that can cause discomfort.
- Provide adjustable movement speed, field of view and motion-reduction settings.
- Do not require the user to wear a headset. VR/AR support is an optional later output mode.
- The walkthrough should preserve colour/material quality while maintaining interactive frame rate on the target laptop.

## 6. Shared scene model requirements

The property must use the same canonical scene foundation as manufacturing assemblies, with real-estate-specific semantic types. The renderer is not the source of truth.

Minimum conceptual entities:
- Project, source asset, floor, room, wall segment, opening, floor surface, ceiling, stair, window, door, fixture, furniture item, material, camera/waypoint and annotation.
- Stable IDs, parent-child relationships, transforms, units, coordinate system, geometry references and material references.
- Source provenance and confidence attached to entities and important attributes.
- Distinction between structural geometry, decorative appearance and movable furnishing.
- Schema version and migration rules.
- Undo/redo and revision history for accepted edits.

Do not store only a flattened mesh. The user must be able to select a room, wall, door or furniture item and edit it without rebuilding the entire flat.

## 7. AI system boundaries

The built-in AI experience should feel like one system to the user, but the implementation should use specialized, replaceable components:
- Vision/document understanding for plans and photos.
- OCR/label/dimension extraction for text and annotations.
- Reconstruction/photogrammetry/depth processing for spatial geometry when input supports it.
- Geometry builder for deterministic walls, openings, floors and scene assembly.
- Language model for intent understanding, questions, edit planning and conversational refinement.
- Validation engine for deterministic structural checks.
- Renderer for real-time display and first-person movement.

The language model should return constrained structured proposals, not arbitrary executable code. All geometry and material edits pass schema validation and preview/approval. Model provider selection must be based on benchmark quality, cost, latency, commercial terms, retention and privacy—not branding alone.

## 8. Privacy, ownership and security

- Treat property floor plans, scans, room photos and videos as sensitive customer data.
- Local processing is preferred where feasible. Clearly identify any upload to a hosted AI provider and obtain user consent before sending.
- Never use customer property data for model training or analytics by default.
- Provide delete/export controls for source files and derived projects.
- Keep API credentials server-side; do not place secrets in browser code or Git.
- Strip or avoid exposing location metadata in shared exports unless the user explicitly chooses to include it.
- Ensure the user has rights to upload and process the property material.
- No automatic public sharing, remote access or persistent recording.

## 9. Milestones and acceptance gates

### R0 — Deterministic walkthrough prototype
- One manually authored, dimensioned sample flat.
- Full-colour materials and lighting.
- First-person movement with collision, floor detection and doorway traversal.
- Keyboard/mouse fallback and exit-to-editor.
- Test route through every intended room; log frame rate and navigation failures.

### R1 — Floor-plan-to-3D draft
- One supported floor-plan input type and a small benchmark of plans with known dimensions.
- Generate room/wall/opening geometry and a navigable draft.
- Show scale source, uncertain dimensions and missing vertical data.
- Compare geometry to ground truth; report errors rather than hiding them.

### R2 — Image-assisted appearance reconstruction
- Add photos of the same property and align visible materials/features to the floor-plan scene.
- Apply colour, textures and selected furnishings.
- Mark unseen surfaces and AI-suggested details.
- Evaluate visual consistency and geometry drift separately.

### R3 — Scan-assisted reconstruction
- Add one selected scan workflow (phone depth/LiDAR or photogrammetry) after device/input support is chosen.
- Register scans to the floor-plan coordinate frame with user correction.
- Preserve measured source geometry and confidence.

### R4 — Sales-office experience
- Branded project selection, guided tour, room/finish options and reliable reset.
- Test with consenting prospective buyers and sales staff.
- Measure time to prepare a project, walkthrough completion, frame rate, user understanding and willingness to pay.

No milestone is complete merely because a model looks plausible. Each requires repeatable tests, known reference data and human review.

## 10. Non-goals and explicit limitations

- A brochure floor plan alone cannot reveal exact colours, materials, furniture, ceiling height or unseen details. These must be supplied, selected by the user or visibly labelled as suggestions.
- A photorealistic render is not a building survey, BIM certification, structural assessment or construction drawing.
- Do not claim centimetre-level accuracy without measured evidence and a documented validation process.
- Do not generate hidden structural elements as facts when the input does not show them.
- Do not imply a generated property model is suitable for construction, pricing guarantees or legal area calculations.

## 11. Evaluation scorecard

Track separate metrics:
- Geometry: room-boundary error, wall-position error, dimension error, opening-position error, floor-to-floor alignment and topology/connectivity correctness.
- Appearance: material/colour consistency against reference photos, texture artefacts and visible coverage.
- Walkthrough: collision failures, inaccessible intended rooms, doorway traversal, floor-detection errors, frame rate and input latency.
- AI: valid structured output rate, edit success, clarification rate, uncertainty calibration, latency and cost per property.
- Human factors: users' ability to understand which details are measured versus inferred; comfort during a complete walkthrough.
- Workflow economics: time and human effort required to turn one real builder's source pack into a reviewable walkthrough.

Keep held-out properties separate from any training or prompt-example set. Report results by input type and source quality.

## 12. Decisions still required

- First supported upload combination: floor-plan image/PDF only, plan plus photos, or scan-first.
- Initial file types and maximum upload sizes.
- Whether the first user experience is entirely local or uses an explicitly consented hosted AI endpoint.
- First benchmark property and source pack, with permission to use it.
- Target laptop performance baseline.
- Whether furnishings are auto-generated by default or added only after the structural draft is approved.

These are product and implementation decisions for founder/Claude review. Until resolved, use conservative defaults and keep components replaceable.


## Implementation update — 23 December 2026

A first user-driven bridge from a floor-plan image to a walkable geometric draft is now implemented in the stacked property-tracing branch. It provides local image preflight, known-dimension calibration, manual room tracing, manual door/window annotations and entry-room first-person navigation. This does not meet the full target by itself: AI extraction, photo/scan reconstruction, photorealistic material inference, exterior entrances, furnishing and real-property evaluation remain unimplemented. See [PROPERTY_PLAN_TRACE_EDITOR.md](PROPERTY_PLAN_TRACE_EDITOR.md).


## Scan overlay registration increment — 24 December 2026

A locally imported 3D scan can now be calibrated from a user-known longest extent and overlaid with the current property draft. Manual translation (X/Y/Z metres) and Y rotation controls align the scan in the property coordinate frame. The scan clone uses metre conversion; the original source file is not mutated. The overlay is orbit-inspected, not first-person-walked while registration is active.

The registration is a manual aid only. It does not automatically align scans, recover missing surfaces, infer materials or replace a survey. Registration persistence and point-correspondence alignment remain future work.
