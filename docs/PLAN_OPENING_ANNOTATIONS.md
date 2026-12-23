# Plan Opening Annotations

**Status:** Deterministic mapping of user/AI-traced door and window spans onto validated semantic walls; automatic raster opening detection is not implemented.

## Input and mapping

Each annotation supplies a stable ID, host wall ID, type (`door` or `window`) and two endpoints in floor-plan pixel coordinates. The registered plan transform maps those endpoints into world XZ. The function projects them onto the host wall, checks their perpendicular deviation and in-wall bounds, then derives metric offset and width.

Door annotations must connect exactly two rooms. They are marked traversable but start closed unless the annotation explicitly marks them open. Window annotations remain non-traversable and receive conservative sill/head defaults unless supplied. All openings carry an evidence status (observed by default).

The function clones the source property, rejects duplicate IDs and overlapping spans, and validates the resulting geometry before returning it.

## Limits

- This does not detect doors/windows from image pixels or symbols.
- The caller must choose the host wall and trace the opening endpoints.
- Door animation, handles, frames and user-operated door toggles are not implemented.
- Window geometry is represented as an opening/glazing descriptor; detailed frame construction remains renderer work.
- Default vertical heights are assumptions, not measurements, unless supplied with evidence.

## Verification

Tests cover door-to-room connectivity, window non-traversability, metric offset/width, provenance, source immutability, unknown host walls, off-wall spans, exterior doors, overlapping openings and invalid evidence states.
