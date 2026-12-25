# Life-size Iron Man armour — Holo Studio flagship demo

Status: **Approved direction from Prajwal, 2026-12-25.** This document defines the next flagship engineering-model target. It is a digital engineering/visualisation target first; a wearable physical prop is a later, separately reviewed output.

## Objective

Replace the pen as the primary demo subject with a full-body, life-size Iron Man cinematic armour replica. The pen may remain as a small regression fixture for assemblies, springs and exploded views, but it is no longer the flagship or the main product narrative.

The model must be recognisably faithful to one specific screen-used design and suit variant, with coherent proportions, panel topology, silhouette, surface transitions and component separation. Do not mix details from different film suits or concept-art variants.

**Variant selection is an unresolved founder decision.** Until Prajwal specifies a Mark, use Mark III (2008 film) as the provisional reference because there are accessible community models and detailed public reference material. Mark III is a working default, not a claim that it is the final approved variant.

## Accuracy contract: never fake millimetre precision

A screen image is a perspective projection, not a dimensioned engineering drawing. A downloadable mesh may be a fan recreation, may have been scaled for a different wearer, and may contain non-manifold or printability compromises. Therefore:

- Store every measurement with a provenance record: source URL, creator, retrieval date, license/terms, measurement method, confidence and reviewer.
- Classify dimensions as `verified`, `source-reported`, `derived`, or `estimated`. Never silently promote an estimate to verified.
- Use a known scale reference (published dimensions, measured physical prop, or a validated human anthropometric measurement) before assigning real-world millimetres.
- Calibrate global height and body proportions to the intended wearer; then solve local fit independently. A generic 1.8 m model is not a fit guarantee.
- Use multiple orthogonal views and reference landmarks. Record camera/perspective uncertainty. Do not infer hidden surfaces as source-accurate.
- Preserve the original source mesh and a separate cleaned/retopologised working mesh. Record every transform and unit conversion.
- A visual match is not structural validation, safe wearability, or manufacturing certification.

## Source and asset policy

Potential research leads (not pre-approved assets):

- CGTrader: [Iron Man MK III Printable Suit](https://www.cgtrader.com/3d-models/character/sci-fi-character/iron-man-mk-iii-printable-suit). The listing describes an articulated, test-printed suit and indicates an editorial/no-AI license. Treat as **not usable for AI ingestion/training or commercial reuse** unless the actual license grants the specific use. Its creator reports a 183 cm / 75 kg fit target; independently verify before using as a scale reference.
- Cults3D: [Iron Man MK3 wearable, no helmet](https://cults3d.com/en/3d-model/fashion/iron-man-mk3-wearable-no-helmet). 22 STL parts are listed. Inspect the actual license and creator permissions before downloading, modifying, importing into a shared repo or using in a commercial demo.
- Sketchfab: [Ironman Mark 3 by MrUnBlakeable](https://sketchfab.com/3d-models/ironman-mark-3-f5e68486b6394c9cb6b7a5fcf8e3b718). Use only if the current model license and creator terms explicitly permit the intended use. A model's platform license does not grant rights to Marvel character IP.
- Sketchfab: [Iron Man Suit by arnavkajjewad2008](https://sketchfab.com/3d-models/iron-man-suit-d6b97e705edb4b98a3cdb3856ccfe2d2). Listing states CC Attribution; attribution obligations apply to that creator's mesh, and this does not grant Marvel character/trademark rights.

**Hard rules:** Do not scrape paywalled assets, bypass download controls, remove attribution, ingest NoAI assets into AI systems, or assume that a marketplace license grants commercial rights to the underlying Marvel character. Keep asset provenance and license metadata with each imported model. For public/commercial Holo Studio demonstrations, use a properly licensed original armour design or obtain the necessary permissions. Private fan-study and commercial product use are different legal questions; obtain qualified IP advice before distribution or monetisation.

## Model architecture

Create a versioned, renderer-independent `ArmourAssembly` scene:

- `suit_variant`: canonical variant name and reference revision.
- `scale`: millimetres; no implicit scene-unit assumptions.
- `wearer_profile`: height and measured anthropometric dimensions with consent and provenance; avoid storing personal identifiers.
- `components[]`: stable component ID, anatomical region, left/right/centre side, parent ID, mesh URI/hash, transform, material, thickness where known, mass properties where known, visibility and explode vector.
- `joints[]`: connected components, joint type, axis, limits, clearance envelope and evidence status.
- `measurements[]`: value, units, confidence class, source and review state.
- `references[]`: image/model/document provenance and rights metadata.
- `validation[]`: mesh integrity, scale checks, fit checks, articulation checks, printability checks and results.

Do not bake scene state into Three.js objects. Keep assembly, dimensions, constraints, AI edit proposals and undo history in the domain model.

## Component breakdown

Start with separate selectable subassemblies:

1. Helmet: crown, faceplate, jaw, rear shell, neck interface, eye lenses.
2. Torso: chest shell, back shell, abdominal segments, side/rib panels, arc-reactor housing as a non-functional visual component.
3. Shoulders and arms: shoulder caps, upper-arm shells, elbow guards, forearm shells, wrist interfaces, palm shells and finger segments.
4. Pelvis: waist ring, front/back pelvic shells and hip interfaces.
5. Legs: thigh shells, knee caps, shin shells, calf shells, ankle interfaces and foot shells.
6. Internal fit/structure: non-powered mounting harness, padding zones, retention points and service access, modelled separately from the exterior armour.

Every part needs a stable ID, left/right pairing where applicable, origin, local coordinate frame, bounding dimensions, material assignment and source confidence.

## Holo Studio workflows to demonstrate

- Assemble / explode / reassemble the entire suit and any selected subassembly.
- Select a panel by click or gesture; isolate, hide, ghost, pin and inspect.
- Exploded view with deterministic offsets and a reassemble animation.
- Section cuts and transparent shell mode to inspect internal layout.
- Dimension tool in mm with datum/landmark selection and exportable measurement report.
- Articulation preview for shoulder, elbow, wrist, hip, knee and ankle joints; display limits and collision warnings where supported.
- AI conversational edits as **proposals**: e.g. “isolate the left forearm”, “show the wrist joint”, “increase this shell clearance by 3 mm”. Validate and preview before applying; keep undo.
- Assembly tree, bill of materials, source/licence panel and confidence overlay.
- Low-spec mode: progressive mesh levels, frustum/occlusion culling, instancing, texture budgets, lazy-loaded subassemblies and background processing. The full model must remain usable without live camera tracking.

## Physical-build boundary

The first deliverable is a high-quality digital replica and engineering interaction demo. Do not imply that the suit can fly, provide strength augmentation, stop bullets, or function as a powered exoskeleton. No weapons, propulsion, high-voltage systems or hazardous actuators are part of this scope.

A later wearable prop must undergo separate fit, mobility, thermal, visibility, ventilation, electrical and mechanical safety reviews. Begin with a passive, non-powered costume shell and safe quick-release mechanisms. A digital model alone cannot certify safe wearability.

## Acceptance gates

### Gate A — source and geometry intake
- One exact suit variant chosen and frozen.
- At least one asset with documented rights suitable for the intended demo, or a clean-room reconstruction from permitted references.
- Mesh units, axis, scale, normals, manifold status, connected components and bounding box audited.
- Each source-derived dimension tagged with provenance and confidence.

### Gate B — life-size assembly
- Full-body silhouette and major armour panel boundaries match the selected reference set.
- Scene scale in mm is explicit and verified against a documented scale anchor.
- Major components independently selectable; no single monolithic mesh for the whole suit.
- All missing/hidden geometry labelled as reconstructed or estimated.

### Gate C — engineering interaction
- Full-suit and per-subassembly explode/reassemble works deterministically.
- Selection, hide/isolate, section cut, dimension measurement and undo work.
- Articulation previews do not silently claim validated mechanical clearances.
- Export includes geometry, units, component IDs, transforms and provenance.

### Gate D — performance
- Measure on the founder's actual laptop and a low-spec reference machine.
- Target 30 FPS in Lite mode for the assembled suit, excluding camera tracking; record actual hardware and scene complexity.
- Lazy-load high-detail parts and keep a static/low-poly fallback.
- Camera/gesture tracking must be optional and must not block modelling.

### Gate E — wearable prop (separate project)
- Wearer-specific fit review, safe range of motion, visibility, ventilation, thermal and electrical checks.
- No powered movement or dangerous features.
- Test one low-risk part before full-body fabrication.

## Immediate implementation sequence

1. Add a dedicated Armour Assembly demo route/scene without breaking the current product workspace.
2. Build a synthetic, clearly labelled blockout mannequin and armour-panel layout as a stand-in until licensed geometry is approved.
3. Implement component hierarchy, stable IDs, mm metadata, source confidence and per-part transforms.
4. Add assembly/explode, selection/isolation, section cut and dimension UI to the armour scene.
5. Add an asset-intake validator for GLB/GLTF/OBJ/STL with unit declaration, mesh diagnostics and provenance manifest.
6. Create a reference capture/measurement worksheet for the chosen suit variant.
7. Integrate a rights-cleared detailed model; do not fabricate precision or claim a source model is movie-accurate without validation.
8. Benchmark Lite/Standard/High modes and document actual frame rates.

## Session handoff — 2026-12-25

- Agent: ChatGPT/Codex.
- Goal: Replace the pen as the flagship demo subject with a full-scale cinematic armour engineering model.
- Completed: Defined target architecture, part taxonomy, accuracy/provenance contract, source leads, rights guardrails, performance plan and acceptance gates.
- Verification: Public source listings reviewed; no candidate model has yet been downloaded, inspected, licensed or dimensionally validated. No implementation or physical suit fabrication is claimed by this document.
- Next: Implement the armour scene and importer/provenance layer on a dedicated branch; ask Claude to reconcile with the current scaffold and approve variant selection.
