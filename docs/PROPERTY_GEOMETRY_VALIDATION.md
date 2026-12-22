# Property Geometry Validation

**Status:** Implemented as an isolated deterministic domain module; integration into upload/reconstruction and runtime rendering is pending.  
**Date:** 22 December 2026

## Why this module exists

AI reconstruction must not send malformed room boundaries or impossible wall openings directly into the renderer or collision system. This module is a deterministic gate between proposed semantic property geometry and later scene construction.

It deliberately validates geometry structure, not whether a reconstruction matches the real building. A valid polygon can still be the wrong shape for the source property.

## Input contract

The current module accepts a compact property geometry object:

- `units`: must be `m`. Convert other source units once at the import boundary.
- `rooms[]`: unique IDs, simple [x,z] boundary polygons with at least three finite points, and optional ceiling height in metres.
- `walls[]`: unique IDs, finite start/end [x,z] points, positive thickness and height, optional room references, and optional openings.
- `openings[]`: unique IDs, horizontal offset and width along the host wall, sill height and head height.

The boundary coordinate convention is local X/Z. This is a domain module contract, not yet a finalized project-wide schema decision.

## Checks implemented

- Input shape and bounded room/wall counts.
- Explicit metre units; no silent unit guessing.
- Finite polygon coordinates, non-zero edges and positive area.
- Polygon self-intersection detection, including collinear edge contact.
- Positive wall length, thickness and height with conservative upper bounds.
- Optional wall-to-room references.
- Opening horizontal span must fit inside its host wall.
- Opening vertical span must fit inside the wall height.
- Metrics for room, wall and opening counts.
- Warnings for unusually large room polygons.

## Known limitations

- Does not yet test room-room overlap, room containment, wall-to-boundary alignment, wall intersections, wall joins, opening ID uniqueness across the entire property, stair topology or multi-storey connectivity.
- Does not infer or estimate scale.
- Does not compare geometry to images, scans or floor-plan evidence.
- Does not create render meshes or collision meshes.
- Does not establish photorealistic appearance or first-person navigation.

These are separate next steps; passing this validator must never be presented as proof of dimensional accuracy or a photorealistic reconstruction.

## Verification

Run:

```bash
npm test
npm run build
```

Tests cover valid geometry, self-intersection, zero area, opening bounds, wall dimensions, unresolved room references and explicit units.
