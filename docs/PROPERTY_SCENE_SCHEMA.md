# Property Scene Schema — Working Proposal

**Prepared:** 22 December 2026  
**Status:** Conceptual contract for review; not yet wired into runtime code.

## 1. Purpose

Represent a property as editable semantic 3D data, not as one flattened mesh or a collection of renderer objects. The property scene must be usable by the same underlying scene platform as manufacturing assemblies while preserving building-specific entities.

The schema must support:
- measured and inferred geometry;
- full-colour materials independent of structural dimensions;
- multiple floors and connected rooms;
- doors, windows, stairs, furniture and fixtures;
- first-person navigation and waypoints;
- source provenance and uncertainty;
- revision history and reversible AI edits.

This document is a proposal. Do not treat it as a frozen API until Claude reviews it and a sample implementation is tested.

## 2. Coordinate and unit conventions

- Store a project-level unit declaration. Recommended canonical length unit: metres.
- Store an explicit right-handed coordinate-system declaration. Proposed convention: X east/right on plan, Y up, Z north/depth; do not rely on implicit renderer defaults.
- Store the plan orientation and any mapping between image pixels and world coordinates.
- Store transforms as position, quaternion rotation and scale. Use quaternions or a documented equivalent; do not mix Euler conventions across services.
- Every dimension must include its unit or inherit an explicit project unit. Reject unknown units rather than silently assuming metres.
- Preserve original source coordinates and transformation history when geometry is registered or aligned.

## 3. Common scene envelope

A property scene should share a generic envelope with manufacturing scenes:

```json
{
  "schemaVersion": "0.1.0",
  "project": {
    "id": "project-id",
    "name": "Sample flat",
    "domain": "real_estate",
    "units": "m",
    "coordinateSystem": "right_handed_x_east_y_up_z_north"
  },
  "sources": [],
  "materials": [],
  "entities": [],
  "navigation": {
    "start": "waypoint-entry",
    "waypoints": [],
    "walkableRegions": []
  },
  "revision": {
    "id": "revision-id",
    "parentId": null,
    "createdAt": "ISO-8601 timestamp",
    "operation": "initial_import"
  }
}
```

The example is illustrative. Runtime must validate IDs, types, references, finite values, units and schema version before accepting it.

## 4. Source assets and provenance

Every uploaded source receives a stable ID and immutable record. Example:

```json
{
  "id": "source-plan-01",
  "kind": "floor_plan_image",
  "file": {
    "name": "floor-plan.png",
    "mimeType": "image/png",
    "sha256": "content-hash",
    "storageRef": "local-project-assets/source-plan-01"
  },
  "userDeclared": {
    "scaleKnown": true,
    "knownDimension": {"value": 8.4, "unit": "m", "axis": "x"}
  },
  "processing": {
    "orientationCorrectionDegrees": 0,
    "perspectiveCorrection": "not_required"
  }
}
```

Do not put raw customer file contents or private location data into logs. The storage reference must be an internal project reference, not an arbitrary executable path.

Each important geometry/material attribute should be able to refer to evidence:
- source asset ID;
- source region or scan segment where available;
- method/model/version that derived it;
- status: `measured`, `imported`, `inferred`, `ai_suggested`, or `unknown`;
- optional confidence value only when calibrated and meaningful;
- user confirmation or correction event.

Provenance should be attribute-level where a single entity combines multiple sources. For example, a wall's position may be inferred from a floor plan while its paint colour is AI-suggested from a reference photograph.

## 5. Entity types

Minimum property-specific entity types:

| Type | Required conceptual fields |
| --- | --- |
| `floor` | elevation, floor thickness if known, boundary, child room IDs |
| `room` | polygon boundary, floor ID, room label, ceiling height if known |
| `wall` | path/segments, thickness, height, base elevation, material ID |
| `opening` | host wall ID, type, width, height, sill height, along-wall offset |
| `door` | opening reference, swing/slide type if known, state |
| `window` | opening reference, glazing/material references, sill height |
| `stair` | lower/upper floor IDs, walkable geometry, rise/run or source geometry |
| `surface` | semantic role (floor/ceiling/countertop/etc.), polygon/mesh, material ID |
| `fixture` | fixed item, transform, geometry and material references |
| `furniture` | movable item, transform, dimensions, asset reference and suggestion status |
| `waypoint` | camera start/tour location, orientation and optional room reference |
| `annotation` | text, anchor entity/position and provenance |

All entities also need stable ID, type, name, parent/child references, transform where applicable, geometry reference, material references, provenance and visibility/editability flags.

Do not force all rooms to be axis-aligned rectangles. Polygon boundaries and wall segments are the target representation. Curved geometry may be represented by controlled curve segments or mesh references. The first implementation may deliberately support a smaller subset and must reject unsupported shapes clearly.

## 6. Geometry/material separation

Structural geometry and appearance must be independent:
- wall location, length, thickness and height are geometry;
- wall paint, tile, wood, glass and fabric are material/appearance;
- furniture is a separate movable entity, not baked into the room mesh;
- a material swap must not change dimensions or navigation collision;
- an AI appearance suggestion must not modify measured geometry.

Use PBR-style material fields where supported: base colour, roughness, metalness, opacity/transmission, texture references and normal/detail maps. Keep material asset licensing and source provenance.

## 7. Navigation representation

The scene should provide explicit navigation data rather than deriving all movement rules from rendered meshes:
- start waypoint and optional tour waypoints;
- walkable regions tied to floors;
- collision geometry or collision proxies for walls, doors and furniture;
- doorway/opening traversal connections;
- stair links between floor elevations;
- inaccessible/blocked regions with a reason.

The navigation controller may use simplified collision shapes even when the render mesh is detailed. Collision geometry must remain aligned with structural entities.

## 8. Validation rules

Reject or quarantine a proposed scene when:
- schema version is unsupported;
- IDs are missing or duplicated;
- entity references point to missing entities;
- numeric values are NaN/infinite or units are unknown;
- dimensions or transforms are invalid;
- polygons self-intersect or have invalid boundaries;
- openings are not attached to a valid wall or extend beyond it;
- room/floor references are inconsistent;
- stair connections reference missing floors;
- material or geometry asset references are missing;
- navigation links point through solid geometry without a declared opening.

Warnings rather than automatic corrections should be used for uncertain adjacency, unusual room dimensions, missing ceiling height, incomplete scan coverage and possible alignment conflicts. Any repair proposal must be shown as a preview and recorded.

## 9. Example room entity

```json
{
  "id": "room-living",
  "type": "room",
  "name": "Living room",
  "floorId": "floor-0",
  "boundary": {
    "kind": "polygon",
    "points": [[0,0], [5.2,0], [5.2,4.1], [0,4.1]],
    "plane": "xz"
  },
  "ceilingHeight": {
    "value": 2.9,
    "unit": "m",
    "provenance": {"status": "unknown"}
  },
  "provenance": {
    "boundary": {"status": "measured", "sourceId": "source-plan-01"},
    "ceilingHeight": {"status": "unknown"}
  }
}
```

The example is intentionally explicit about unknown ceiling height. Do not copy its sample values as facts about a real property.

## 10. Versioning and migration

- Use semantic schema versions.
- Never silently reinterpret old fields or units.
- Migrations must be deterministic, tested and preserve source provenance and user edits.
- Keep original imported data alongside the normalized representation.
- Record migration version and warnings in project history.
- Renderer-specific runtime objects must never be serialized as the canonical project.

## 11. Relationship to manufacturing

The generic scene core should provide stable entity IDs, hierarchy, transforms, geometry/material references, provenance, revision history and validation. Manufacturing can specialize entity types as assemblies, components, joints, fasteners, annotations and measured dimensions. Real estate specializes floors, rooms, walls, openings, surfaces and navigation.

This shared core prevents Holo Studio from becoming two disconnected applications. The property-specific schema should be a domain extension, not a separate renderer or AI data format.
