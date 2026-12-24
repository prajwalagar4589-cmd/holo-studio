# Property Reconstruction and Full-Colour Rendering Pipeline

**Status:** Architecture proposal; no reconstruction pipeline is claimed implemented.  
**Date:** 22 December 2026  
**Founder requirement:** Built-in AI creates a full-colour 3D property from user-uploaded images and/or scans, then supports a realistic first-person walkthrough.

## 1. Product outcome

The output is an editable, navigable 3D property scene. It should look like a plausible representation of the uploaded property, with colour, surface materials, lighting and optional furnishing. It must preserve the difference between:
- measured geometry;
- geometry inferred from multiple sources;
- AI-suggested appearance or objects;
- unknown or occluded regions.

A photorealistic-looking image is not evidence of accurate dimensions. Geometry accuracy, appearance similarity and navigation correctness are separate quality dimensions.

## 2. Inputs and what they can establish

| Input | Strongest evidence | Important limitations |
|---|---|---|
| Dimensioned floor plan (image/PDF) | Room layout, labels, some dimensions, openings when clearly marked | Usually weak on ceiling height, finishes, exact furniture, unseen geometry |
| Undimensioned floor plan | Relative layout and adjacency clues | Scale is unknown unless a reference dimension is supplied |
| Room photographs | Visible colours, materials, furniture, fixtures and local appearance | Perspective distortion; hidden surfaces and global scale are uncertain |
| Walk-through video | Appearance and overlapping visual coverage; potential camera motion cues | Motion blur, exposure changes, missing views and uncertain camera calibration |
| LiDAR/depth scan | Spatial depth and surfaces within sensor range | Device-dependent noise, reflective/transparent surfaces, occlusion and coverage gaps |
| Photogrammetry image set | Surface geometry and texture where images overlap adequately | Requires sufficient overlap/parallax; weak on textureless, reflective or moving surfaces |
| Mixed plan + photos + scan | Complementary layout, appearance and spatial evidence | Inputs need registration, conflict handling and source tracking |

Do not silently assume a floor plan has a scale or that a photograph reveals the dimensions of an entire room.

## 3. Staged pipeline

### Stage A — Secure intake and project manifest
- Accept a controlled list of formats; begin with common image/PDF inputs and one selected scan format after device support is chosen.
- Enforce file size, pixel count, page count, decompression and mesh complexity limits.
- Store uploads locally by default where feasible.
- Create a manifest with source ID, file hash, MIME type, upload time, user-provided description and consent/data-retention choices.
- Strip location metadata from shared exports unless the user explicitly opts in.
- Treat source files as sensitive property data.

### Stage B — Per-source understanding
Run specialized extraction rather than asking one general language model to invent a complete flat:
- Plan parser: room boundaries, labels, dimensions, doors and windows.
- OCR: dimension strings, room names, scale bars and annotations.
- Photo analyser: visible material/colour/object observations and camera-view metadata.
- Scan processor: point clouds, depth maps or meshes, depending on the chosen input contract.
- Video sampler: keyframes with timestamps and overlap estimates.

Every extracted observation should retain its source ID and image/page/region reference where available.

### Stage C — Registration and coordinate alignment
- Establish a canonical property coordinate frame and units.
- Use dimensioned plan references, scan anchors or user-confirmed correspondences to estimate scale and orientation.
- Align photos to rooms/walls only when there is sufficient evidence.
- Preserve alternative alignments when the system cannot confidently choose.
- Detect conflicting dimensions or impossible room overlaps and ask the user to resolve them.
- Never stretch one source silently to force agreement with another.

### Stage D — Geometry reconstruction
Build semantic geometry first:
1. Floors and room boundaries.
2. Wall segments with thickness and height (measured, user-entered or visibly estimated).
3. Openings, doors and windows with sill/head heights when known.
4. Ceilings and floor-to-floor levels.
5. Stairs and vertical connections only when supported.
6. Fixed fixtures and built-ins.
7. Optional movable furniture.

Generate render meshes and collision proxies from the same accepted semantic objects. Avoid a single flattened mesh as the only representation.

### Stage E — Appearance reconstruction
- Detect visible material classes and colours from photos/scans.
- Map observations to the corresponding semantic surfaces.
- Use physically based rendering (PBR) material parameters where supported: base colour, roughness, metalness and normal/detail maps.
- Use image textures only when mapping is sufficiently reliable and the source image can be used lawfully.
- Keep user-selected overrides separate from AI observations.
- Fill unseen surfaces with neutral, explicitly inferred defaults rather than pretending they were observed.
- Preserve a per-surface link to the evidence or inference that produced its appearance.

### Stage F — Lighting and scene presentation
- Start with a consistent environment light and controllable key/fill lighting.
- Add shadows with quality-dependent resolution and distance.
- Use reflection/environment maps only within a defined performance budget.
- Avoid excessive post-processing that obscures source colour.
- Support Lite, Medium and High quality presets.
- Allow a user to toggle a neutral inspection mode to distinguish material colours from dramatic lighting.

### Stage G — Furnishing and detail
- Do not automatically fill every room with furniture as if it were part of the measured property.
- Distinguish existing fixtures, observed furniture, user-added furniture and AI-suggested staging.
- Use only assets with recorded licences and provenance.
- Furniture must be editable/removable and have a simplified collision proxy for walkthrough.
- Let the user choose an unfurnished structural view.

### Stage H — Validation, preview and approval
Before the model becomes the accepted property scene:
- Validate schema, units, finite values and object limits.
- Validate room/wall topology, openings and floor connectivity.
- Detect gaps, overlaps, disconnected rooms and unsupported vertical transitions.
- Compare known dimensions against reconstructed dimensions and report error.
- Identify unsupported or AI-inferred surfaces and dimensions.
- Show a preview with source/evidence overlays and allow corrections.
- Require user approval before replacing the current accepted scene.
- Keep undo and revision history.

## 4. Evidence and uncertainty model

Each important attribute should be traceable. Suggested conceptual record:

```json
{
  "value": "warm oak appearance",
  "status": "inferred",
  "sourceIds": ["photo-living-01"],
  "method": "visual-material-classification",
  "confidence": null,
  "notes": "Lighting and white balance may affect perceived colour."
}
```

Allowed status values:
- `measured`: directly obtained from a suitable calibrated source or user-confirmed measurement.
- `observed`: visible in a source, but not necessarily metrically calibrated.
- `inferred`: derived from multiple observations or geometric constraints.
- `ai_suggested`: generated to fill a gap or satisfy a user request.
- `unknown`: not supported by available evidence.

Do not display numerical confidence until it is calibrated on a held-out dataset. If no calibrated score exists, use the categorical status and explain the uncertainty.

## 5. AI architecture

The built-in assistant should feel unified, but the processing components should remain replaceable:
- Vision/document models for plans, photos and OCR.
- Scan/photogrammetry algorithms for spatial reconstruction.
- Deterministic geometry builder for walls, openings, floors and semantic scene entities.
- Language model for user intent, clarifying questions and structured edit proposals.
- Deterministic validators for geometry, provenance and scene safety.
- Renderer and navigation system for real-time walkthrough.

The language model must not return executable application code. It should return schema-constrained data or edit operations. A geometry validator must reject malformed or out-of-bounds output before it reaches the renderer.

## 6. Privacy, ownership and cost

- Local-first processing is preferred where quality and hardware permit.
- Before any hosted provider receives floor plans, photos, video or scans, clearly disclose what is sent, to whom and for what purpose, and obtain explicit consent.
- No customer property data is used for model training by default.
- Provide deletion of original uploads, derived files and cached provider artifacts where supported.
- Never commit customer property data, API keys or private scans to Git.
- Track cost per property, processing time and manual correction time.
- Compare local and hosted models using the same benchmark; do not select a model solely by its marketing claims.

## 7. Evaluation benchmark

For each permitted reference property, keep source inputs and independent ground truth:
- At least one dimensioned plan or verified measurements.
- Reference photographs from known rooms/views.
- A scan where available.
- Human-reviewed room, wall and opening annotations.

Report separately:
- Geometry: room boundary error, wall position/thickness, dimension error, opening position/size, vertical-level error.
- Appearance: colour/material agreement on visible surfaces, texture alignment, coverage of observed surfaces.
- Navigation: reachable rooms, wall penetration, doorway traversal, floor support and collision failures.
- AI workflow: valid output rate, clarification rate, correction time, latency and cost.
- Human comprehension: whether users can identify measured versus inferred details.

Keep held-out properties out of prompt examples and training data. Record dataset rights before any commercial use.

## 8. Practical build order

1. Manually author one accurate reference flat with full-colour PBR materials.
2. Implement and test continuous first-person navigation against its semantic geometry.
3. Add a deterministic floor-plan parser for one controlled format and dimensioned benchmark.
4. Add photo-assisted colour/material assignment to already aligned geometry.
5. Add scan import and registration for one selected device/file format.
6. Add conversational correction and AI-assisted staging.
7. Evaluate on held-out properties before making quality or accuracy claims.

Do not begin by training a large bespoke model. The immediate proof is that the scene representation, evidence pipeline, geometry validation, full-colour renderer and first-person navigation work together on a controlled property.

## 9. Out of scope / non-claims

The output is a visualization, not a survey, BIM certification, structural analysis, building-code assessment, construction drawing or legal area measurement. No source combination guarantees complete reconstruction of hidden or unobserved spaces. Realism must not conceal uncertainty.


## Manual 3D scan-to-property registration — 24 December 2026

The real-estate workspace now has a first registration bridge between a locally imported scan and the semantic property draft:

1. Import a self-contained GLB/glTF/OBJ/STL scan locally.
2. Enter a user-known longest bounding-box extent in millimetres. The scan is converted to metres using that calibration.
3. Adjust X/Y/Z translation in metres and Y-axis rotation in degrees to align the scan with the traced property.
4. Inspect the scan and coloured property geometry together in the orbitable viewport.

Registration is applied to a clone. The original imported asset remains unchanged. Without a valid known extent, the scan stays in standalone preview mode. The current alignment is session-only and is not a saved survey registration.

This is manual scale/pose registration, not automatic photogrammetry, point-cloud reconstruction, image-to-3D generation, semantic wall extraction or surveyed measurement. The quality of the overlay depends on the supplied dimension and manual alignment. No hosted service receives the scan.


## Source-bound scan alignment sidecar — 24 December 2026

The Real-estate Studio can export and reopen a small `.json` alignment sidecar containing:
- source scan filename, source dimensions and SHA-256;
- known longest extent in millimetres;
- manual X/Y/Z translation in metres;
- Y-axis rotation in degrees.

Opening the sidecar requires the original scan to be loaded first and verifies its SHA-256 before applying any alignment. The sidecar is capped at 64 KB and does not embed the scan, floor-plan image, property draft, room geometry or evidence manifest. It is alignment metadata only, not a complete property project file.

**Verification:** GitHub Actions run [#51592346339](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51592346339) passed the sidecar unit/browser tests. The sidecar persists only scan alignment metadata; it is not a complete property project.


## Portable property project package — 24 December 2026

The Real-estate Studio now has a local `.holo-property` ZIP package workflow. Version 1 stores:
- project ID/name and the validated generated 3D property draft;
- the evidence manifest and original bytes for each included floor-plan/photo/scan evidence item;
- SHA-256 checks for every evidence file, revalidated on open;
- optional scan calibration/pose metadata, bound to the matching included scan.

The package uses the repository's bounded, uncompressed ZIP reader/writer: 60 MB total, 50 MB per entry, 10 archive entries (one manifest plus at most nine evidence files). Metadata is capped at 10 MB. Import validates archive paths/CRC, schema, geometry, evidence metadata and each asset hash before applying state.

**Known limitation:** this version does not persist an unfinished trace-editor session (calibration points, in-progress room polygons, unbuilt opening annotations or AI suggestions). Save after building a 3D property draft to preserve the generated geometry. A complete trace-session snapshot and richer project history remain future work. It is a local file workflow; no cloud upload occurs.

**Automated verification:** GitHub Actions run [#51638554230](https://github.com/prajwalagar4589-cmd/holo-studio/actions/runs/51638554230) passed the full pipeline, including browser E2E for export/reopen of property geometry, original floor-plan and scan bytes, and restored scan alignment.


## Floor-plan trace-session persistence — 24 December 2026

Property package version 1 now optionally includes a validated trace-session snapshot bound to the same packaged floor-plan evidence set by project membership. It preserves:
- source image name and dimensions;
- calibration mode, known-length input, selected calibration points and scale observations;
- room names, room polygons, selected/entry room and any in-progress room polygon;
- generated plan transform, selected host wall, opening type and in-progress opening endpoints.

On project open, the editor waits for the floor-plan image to load, checks its dimensions against the saved snapshot, then restores the editor state and generated property draft. Invalid snapshots are ignored with an actionable editor status.

Pending AI room proposals, AI warnings, active vertex-drag pointer state, and transient camera/viewport state are not saved. The user must explicitly save the project after changes; autosave/recovery remains future work.


## Pointer bounds guard — 25 December 2026

- Floor-plan pointer conversion now rejects SVG coordinates outside the source image bounds. This matters when the responsive SVG preserves image aspect ratio and letterboxes the viewer: clicks in the surrounding margin are ignored instead of becoming invalid scale/room/opening coordinates.
- The bounds predicate is isolated in `src/domain/property/planImageCoordinates.mjs` and covered for interior points, exact image edges, letterbox margins and malformed dimensions.
- The calibration E2E fixture also uses coordinates safely inside the displayed source image. Full CI is required after this addition.
