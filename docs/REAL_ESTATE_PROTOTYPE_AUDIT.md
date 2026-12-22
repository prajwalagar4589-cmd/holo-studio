# Real-Estate Prototype Audit — Source Inspection

**Inspected:** 22 December 2026  
**Source:** `claude-build/holo-studio-dashboard.html`, `claude-build/server.py`, `claude-build/plan_validation.py` on `codex/real-estate-walkthrough-spec`.  
**Scope:** Static source inspection only. No browser session, webcam, AI endpoint or runtime test was performed in this audit.

## Executive finding

The imported prototype already contains useful real-estate experiments: rectangular room-plan generation, a sample 2BHK flat, a blueprint-image upload path, flooring choices, optional furnishing, a room checklist, a quality selector and a button labelled “Walk inside”.

However, the current “Walk inside” implementation is a room-to-room camera-position switch, not continuous first-person walking. It does not implement collision or free movement through the property. The current plan representation is rectangular-room based and does not yet provide the evidence-rich, full-colour, multi-input reconstruction workflow required by the founder. The imported prototype is a valuable experiment, not a completed real-estate walkthrough product.

## Findings by capability

| Capability | Source evidence | Audit status |
| --- | --- | --- |
| Sample flat | Dashboard includes “Sample 2BHK flat” action and `buildFlat(plan)` | Present; runtime not tested |
| Text-to-plan | Dashboard has prompt and “Generate with AI”; server exposes `POST /api/plan` and `make_plan` | Present as a plan proposal path; runtime/provider not tested |
| Blueprint image upload | Dashboard accepts one `image/*`; server exposes `POST /api/blueprint` and `make_blueprint` | Partial; only one image path is evident |
| Local blueprint reader | `make_blueprint_local` loads `scan_model.joblib` and uses `scan_model.segment/read_plan` | Depends on files not yet committed; only documented ResPlan colour style support |
| Hosted vision path | `make_blueprint` can use `NEMOTRON_VISION_MODEL`; prompt asks model to assume an 8–12 metre flat width if scale is absent | Risky assumption; must be removed or explicitly surfaced as an unverified estimate |
| Room geometry | `buildFlat(plan)` and `roomGeo(r,1)` create room meshes from x/z/w/d rectangles | Partial; axis-aligned rectangular rooms only |
| Openings | Server schema includes side-based openings with type door/window/open | Partial; limited to four sides of rectangular room |
| Overlap checks | Dashboard `checkPlan` checks pairwise room overlap; Python `validate_plan` checks finite coordinates, positive dimensions, opening bounds and rectangle overlap | Basic sanity validation only; not proof of adjacency, connectivity, scale, buildability or code compliance |
| Colour/materials | Dashboard exposes Wood/Marble/Concrete/Tile floor choice and Furnish rooms action; generated room floors use a selected colour material | Partial appearance controls; not evidence of complete realistic material/texture pipeline |
| Furnishing | Dashboard has Furnish rooms / Remove furniture flow | Present as prototype UI; runtime and asset provenance not tested |
| Walkthrough | `#tour` toggles `W.tour`; render loop places camera at the current room-part position and a fixed eye-height offset; left/right arrows change `W.idx` and call `faceRoom()` | Room-to-room viewpoint switching, not free first-person walking |
| Collision/navigation | No collision controller, walkable-region model or continuous movement controller was found in the inspected walkthrough code | Not implemented in inspected path |
| First-person look | Tour mode sets a 75-degree camera FOV and supports yaw/pitch from existing hand/mouse state | Partial view orientation; no complete navigation controller |
| Multi-floor/stairs | Current server room schema has x/z/w/d and no explicit floor, elevation, stair or vertical-connection entities | Not represented in current plan schema |
| Scan reconstruction | No upload route for depth/LiDAR/photogrammetry scan data was found in `server.py` | Not implemented in inspected server |
| Multiple evidence alignment | Current blueprint route accepts a single image and optional area; no visible registration flow for plan + photos + scan | Not implemented in inspected server |
| Provenance/uncertainty | Current plan objects do not carry per-attribute source evidence/confidence | Not implemented in current plan schema |
| Privacy/data handling | Server binds to 127.0.0.1; browser image is posted to local server. Hosted vision path can send the image to NVIDIA when configured | Local-only server binding is a useful baseline; hosted transfer needs clear consent and disclosure |

## Important implementation details

### 1. Current walkthrough is not continuous walking

The dashboard's render loop sets the camera position from the selected room part's centre and a fixed height offset while `W.tour` is active. The keyboard handler increments/decrements the room index and calls `faceRoom()`. This is effectively a sequence of room viewpoints. There is no movement vector, collision capsule, floor-contact test or wall/door collision handling in the inspected path.

This is a useful guided-tour prototype, but it does not satisfy the requested “as if I'm walking first person” interaction. Do not market or label it as free first-person walking until that controller exists and is tested.

### 2. Scale assumptions must be made explicit

The hosted blueprint prompt currently tells the vision model: “If no scale is printed, assume the whole flat is about 8 to 12 metres wide.” That is an unverified heuristic. It must not silently become a measured dimension. Better behaviour:
- preserve unknown scale;
- ask for one known reference dimension when scale materially matters;
- if the user chooses an estimate, label the entire affected geometry as estimated and retain the assumption;
- show resulting dimension uncertainty and do not use it for area guarantees or construction decisions.

### 3. Current geometry schema is too narrow for the target

The current room representation uses axis-aligned rectangles with `x`, `z`, `w`, `d`, and side-based openings. It cannot yet represent arbitrary polygon rooms, curved/angled wall segments, explicit wall thickness, floor elevation, ceilings, stairs, multi-floor relationships, scan meshes or per-object material/provenance. These should be introduced through a versioned property scene schema rather than adding unrelated fields ad hoc.

### 4. Appearance and geometry must be separated

The dashboard currently has floor finish options and a furnishing action. The target needs full-colour materials and lighting across all relevant surfaces, while keeping structural dimensions independent from visual choices. A buyer changing a wall colour or floor finish must not alter the room geometry.

## Recommended next implementation order

1. Keep the current flat prototype intact as a reference; do not delete its guided room-view feature.
2. Define a versioned semantic property scene schema that can coexist with the manufacturing scene core.
3. Build a deterministic reference flat with explicit dimensions and full-colour materials.
4. Implement a continuous first-person controller with collision, floor detection, doorway traversal, reset and exit-to-editor.
5. Add automated route tests: all intended rooms reachable, walls block movement, doors/openings permit movement, camera remains above the floor.
6. Upgrade plan parsing from axis-aligned rectangles to polygon/wall-segment geometry in a controlled sequence.
7. Add photo alignment and material inference, then one scan workflow. Keep source provenance and uncertainty on every derived object/attribute.
8. Remove silent scale guessing. Any estimate must be visible, editable and included in the project provenance.

## What this audit does not establish

- It does not prove the dashboard runs correctly in a browser.
- It does not prove the NVIDIA endpoint or local model works.
- It does not prove the imported sample plans are licensed for commercial use.
- It does not establish photorealistic quality, dimensional accuracy or customer readiness.
- It does not evaluate actual FPS on the founder's laptop.

The audit is source-based and should be followed by runtime tests once the required browser and model assets are available.
