# Traced Floor-Plan to Semantic Property Draft

**Status:** Deterministic conversion from already-traced room polygons to a validated property model; raster plan interpretation is not implemented.

## Input

The builder accepts room IDs/names and pixel-coordinate boundary polygons plus a calibrated pixel-to-world transform. The transform should come from user-known dimensions. Room outlines are mapped into metres and assigned floor/ceiling defaults. Collinear room-boundary edges are split at shared endpoints before deduplication, so exact shared edges and partial/T-junction overlaps can become common wall segments with both room IDs.

## Output

A semantic property draft with rooms, wall segments, units, default material palette, empty furniture/openings and provenance. The result is checked with `validatePropertyGeometry` before being returned. If scale is only inferred, the property carries a warning rather than claiming measured dimensions.

## Important limitations

- This does not extract room polygons from images, detect labels/dimensions, find doors/windows or infer furniture.
- Shared walls are deduplicated only when their endpoints match within the coordinate rounding tolerance. Partial/T-junction overlaps require a more advanced planar arrangement algorithm.
- No opening means the generated walls are solid until a user or later AI stage adds validated door/window evidence.
- Ceiling/wall heights and thicknesses are defaults unless supplied separately; they are not measured from a 2D plan.
- The output is an editable draft, not a construction/survey document.

## Verification

Tests cover two adjacent rooms, metric conversion, shared-wall deduplication, inferred-scale warnings, missing calibration, malformed polygons and invalid entry-room references.
