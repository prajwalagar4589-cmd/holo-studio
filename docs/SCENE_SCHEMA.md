# Holo Studio Canonical Scene Schema — Draft v0.1

**Date:** 22 December 2026  
**Status:** Conceptual contract for review; not yet implemented as a JSON Schema file.  
**Units:** SI by default. Length is metres unless an entity explicitly declares another unit at an import boundary.  
**Coordinate convention proposal:** right-handed, Y-up, metres; confirm before implementing import/export adapters.

## 1. Why a shared scene model

The pen assembly and a real-estate property are different domains, but they need shared foundations: stable IDs, transforms, units, geometry references, materials, hierarchy, metadata, revisions and provenance.

The scene model must remain independent of Three.js and React. Render meshes and collision shapes are derived representations, not the source of truth.

## 2. Top-level document

Illustrative shape:

```json
{
  "schemaVersion": "0.1.0",
  "sceneId": "scene-uuid",
  "name": "Example project",
  "units": { "length": "m", "angle": "rad" },
  "coordinateSystem": { "handedness": "right", "up": "Y", "forward": "-Z" },
  "entities": [],
  "relationships": [],
  "assets": [],
  "revisions": [],
  "metadata": {}
}
```

This is an example contract, not a production validator. IDs in examples are placeholders; real IDs must be generated and checked for uniqueness.

## 3. Shared entity fields

Every entity should have:
- `id`: immutable unique identifier within the project.
- `kind`: discriminated entity type.
- `name`: user-facing label.
- `transform`: translation, rotation and scale in the canonical coordinate frame.
- `geometryRef`: optional reference to a geometry asset or parametric definition.
- `materialRefs`: zero or more material references.
- `parentId`: optional hierarchy parent; cycles are invalid.
- `visibility`: presentation state, not a physical property.
- `provenance`: source and authoring evidence.
- `attributes`: typed domain attributes.
- `createdAt` / `updatedAt`: revision metadata.

Do not store renderer-specific objects, GPU buffers, React state or camera objects in the domain schema.

## 4. Manufacturing entity kinds

Initial kinds:
- `assembly`: group of components and subassemblies.
- `part`: physical/conceptual component.
- `fastener`: optional semantic subtype.
- `joint`: relationship/constraint between parts.
- `annotation`: note, dimension callout or inspection marker.
- `reference`: imported drawing or source asset.

Relationships:
- `contains`: assembly-to-part hierarchy.
- `mates_with`: connection or intended relationship; must carry constraint semantics if implemented.
- `references`: provenance or drawing reference.

A visual overlap does not prove a valid mechanical mate. Fit, tolerance, stress and manufacturability require specialist validation.

## 5. Property entity kinds

Initial kinds:
- `property`: project root and global metadata.
- `level`: floor/storey with elevation.
- `room`: semantic space with polygon boundary and intended room type.
- `wall`: wall segment/surface with thickness, height and material.
- `opening`: door, window, archway or other opening hosted by a wall.
- `door`: door leaf/state and frame metadata.
- `window`: glazing/frame metadata.
- `floor_surface`, `ceiling_surface`: bounded surfaces.
- `stair`, `ramp`: vertical circulation.
- `fixture`: fixed built-in element.
- `furniture`: movable or staged object.
- `light`: visual lighting element.
- `camera_waypoint`: optional guided-tour waypoint.

Room adjacency must be explicit or deterministically derived from shared boundaries/openings. A room's visual proximity is not enough to establish a traversable connection.

## 6. Geometry references

Geometry should support two broad forms:
1. Parametric semantic geometry: dimensions, polygons, profiles, wall segments, openings and primitive parameters.
2. Asset geometry: mesh files such as glTF/GLB, with declared unit scale, axis convention, bounds, hash and source licence.

A semantic entity may reference both a detailed render mesh and a simplified collision proxy. Never use a decorative render mesh as the only authority for navigation or measurement.

## 7. Materials and colour

Material record proposal:
- stable material ID;
- PBR base colour in a defined colour space;
- roughness and metalness bounded to [0,1];
- optional normal/occlusion/emissive texture references;
- texture UV/coordinate mapping metadata;
- source and provenance;
- whether the material is observed, inferred, user-selected or staged.

Colour observations from photographs are affected by lighting, white balance and camera processing. Preserve the source and do not present inferred colour as verified paint specification.

## 8. Provenance and uncertainty

Each important attribute should carry evidence independently. Example:

```json
{
  "value": 2.75,
  "unit": "m",
  "status": "inferred",
  "sourceRefs": ["upload-photo-03", "plan-page-1"],
  "method": "cross-source-alignment",
  "notes": "Not independently measured."
}
```

Allowed statuses:
- `measured`: directly measured with a suitable method or user-confirmed dimension.
- `observed`: visible in source evidence, not necessarily calibrated.
- `inferred`: derived from multiple observations or constraints.
- `ai_suggested`: generated to fill a gap or respond to a user request.
- `unknown`: no adequate evidence.

Do not store uncalibrated numeric confidence and imply statistical reliability. Categorical status and a plain-language explanation are safer until calibration exists.

## 9. Scene operations

Prefer typed operations over whole-scene model rewrites:
- `entity.create`
- `entity.updateTransform`
- `entity.updateAttributes`
- `entity.delete` (with dependency checks)
- `relationship.create` / `relationship.delete`
- `material.assign`
- `assembly.explode` / `assembly.reassemble` (derived view transform unless user commits a physical edit)
- `property.opening.update`
- `property.surface.assignMaterial`

Every operation references a base scene revision and explicit entity IDs. Validation returns errors and warnings. Accepted operations form an undoable revision.

## 10. Validation invariants

- Schema version is recognized.
- IDs are unique and references resolve.
- Numeric values are finite and within configured bounds.
- Units and coordinate frames are explicit.
- Transform scale is non-zero; rotations are valid and normalized/canonicalized.
- Hierarchy has no cycles.
- Geometry assets match declared hashes and size/complexity limits.
- Property walls/openings/rooms have valid topology and dimensions.
- Manufacturing joints reference existing parts and valid constraint types.
- Provenance references resolve to known source assets.
- AI-suggested values are never silently upgraded to measured.
- Collision proxies are derived only from accepted validated entities.

## 11. Versioning and migrations

- Every scene stores `schemaVersion`.
- Additive optional fields may be backward-compatible only when old readers can safely ignore them.
- Breaking changes require a new minor/major schema version and a migration function.
- Preserve original source files and revision history when migrating.
- Never silently change dimensions, units or coordinate frames.
- Keep valid/invalid fixture files for each supported schema version.
- A migration must be tested for semantic equivalence and reversible export where feasible.

## 12. Open design decisions

- Confirm Y-up and -Z-forward as the shared convention.
- Choose stable ID format and revision model.
- Decide whether transforms use Euler angles or quaternions in persisted data (quaternions are preferred for robust composition).
- Decide geometry asset storage and content hashing.
- Specify polygon winding and tolerance rules for property rooms.
- Specify joint/constraint vocabulary for manufacturing.
- Produce a formal JSON Schema and runtime validators after these decisions are reviewed.


## 13. Initial machine-readable draft and validator

The conceptual contract now has a draft JSON Schema at [schemas/scene-0.1.0.schema.json](../schemas/scene-0.1.0.schema.json), a valid pen fixture at [tests/fixtures/scene-pen.valid.json](../tests/fixtures/scene-pen.valid.json), an intentionally invalid fixture at [tests/fixtures/scene-invalid.invalid.json](../tests/fixtures/scene-invalid.invalid.json), and a runtime validator at [src/domain/scene/validateScene.mjs](../src/domain/scene/validateScene.mjs).

The validator checks schema version, IDs, units, coordinate metadata, finite values, transforms/quaternions, materials/assets, relationship references, parent references and hierarchy cycles, and provenance references. It is a first validation layer, not yet a complete domain validator for manufacturing joints, property topology, collision geometry or file contents. The JSON Schema and runtime validator must remain aligned as the contract evolves.

Node tests are in [tests/scene-schema.test.mjs](../tests/scene-schema.test.mjs). The fixtures' JSON syntax was checked during authoring; automated CI execution is still pending. Do not call the schema production-stable until tests pass and Claude/founder review the coordinate and ID conventions.


## 14. CI verification update

GitHub Actions Verify run #85 passed on commit bdd236e5c5afed64fac6b9622ec7d2a6bed7d7d6. It ran npm ci, npm test (including scene schema and assembly transform tests), npm run build, JSON syntax validation and Python service unit tests. This verifies the code at that commit. It does not establish geometry correctness beyond the tests or mark the schema production-stable.


## 15. Legacy prototype migration bridge

[src/domain/scene/convertLegacyParts.mjs](../src/domain/scene/convertLegacyParts.mjs) converts the current pen array into the canonical scene draft. It preserves the legacy source array, creates an assembly root and part entities, maps colour values to material records and marks the legacy dimensions as illustrative. Tests are in [tests/scene-migration.test.mjs](../tests/scene-migration.test.mjs). This adapter is only for the current pen prototype, not a general-purpose importer.


## 16. React prototype bridge

The React pen workspace now derives the canonical scene through [convertLegacyPartsToScene](../src/domain/scene/convertLegacyParts.mjs) and displays the schema version/entity count with validation status. This is deliberately a bridge: the legacy part array remains the application state source and the canonical scene is not yet persisted or used to construct the renderer. GitHub Actions run #159 passed for this integration commit. Additional material/asset and revision-reference tests were added afterward and require their own CI confirmation.


## 17. Canonical scene becomes the pen workspace state

The React pen workspace now stores canonical scene documents in its undo history. Part meshes are rendered from canonical part entities and referenced material records. Moving a part uses [applySceneCommand](../src/domain/scene/commands.mjs), which returns a validated new scene without mutating the previous revision. Explode/assemble uses [computeExplodedTransforms](../src/domain/assembly/explodeTransforms.mjs) as a non-destructive presentation transform. The local draft service's legacy part response is converted at the boundary by [convertLegacyPartsToScene](../src/domain/scene/convertLegacyParts.mjs).

This is limited to the pen prototype and its current simple cylinder geometry. It does not yet provide persistence, general CAD import, full geometry/topology validation, or a property scene renderer. The refactor commit's CI run is pending.
