# Floor-Plan Scale Calibration and Registration

**Status:** Deterministic metric calibration and pixel-to-world transform implemented; image segmentation/OCR and room/wall extraction are not implemented.

## Scale calibration

A plan image does not establish real-world scale unless at least one dimension is known. `calibratePlanScaleFromMeasurements` accepts pixel distances paired with user-supplied lengths in metres, calculates pixels-per-metre and checks that multiple measurements agree within a configurable relative tolerance (3% by default). Conflicting dimensions fail with a review-required error; the system must not stretch the plan silently.

## Coordinate registration

`createPlanWorldTransform` records meters-per-pixel, image origin, world origin, rotation and the image-y-down to world-XZ convention. `mapPlanPointToWorld` and `mapPlanPolygonToWorld` convert pixel coordinates into metric XZ coordinates.

The transform preserves whether scale came from user-provided dimensions. An unscaled image remains unknown/inferred and cannot be presented as measured geometry.

## Limits

This module does not detect walls/rooms, read dimension labels, deskew photographs, correct lens distortion, align multiple images, infer missing walls or build 3D geometry. Those are separate evidence-understanding stages and require confidence/uncertainty reporting.

## Verification

Tests cover single/multiple dimension calibration, inconsistent scale rejection, origin/rotation mapping, polygon mapping, source immutability and invalid inputs.
