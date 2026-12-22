# Prototype constraint checks

**Status:** Implemented as a deterministic screening module for the current primitive assembly prototype. UI integration and imported-mesh support are not included in this slice.

## Purpose

Provide an early warning before a user exports a concept to a fabrication workflow. The first checks are deliberately narrow:

1. Does the current assembly's axis-aligned bounding box fit inside a user-entered build envelope?
2. Does the smallest estimated external diameter of each current primitive meet a user-entered minimum-feature threshold?

The checks consume the scene's millimetre calibration from the manufacturing inspector. They do not change the scene and return structured results suitable for a future inspector panel.

## API

- `assemblyBoundsMm(parts, mmPerUnit)` returns minimum/maximum coordinates and X/Y/Z extents in millimetres. Bounds account for each part's position and independent X/Y/Z scale.
- `checkPrototypeConstraints(parts, mmPerUnit, envelopeMm, minFeatureMm?)` returns `pass`, `warning` or `fail`, calibrated bounds, per-axis fit/margins, optional per-part minimum-feature estimates and explicit limitations.

The envelope is supplied as `{ x, y, z }` in millimetres. It is checked in the current scene orientation; no rotation or packing optimization is attempted. A minimum-feature miss is a warning, while an envelope overrun is a failure.

## Geometry assumptions

The current React pen parts are rendered as cylinder/frustum proxies. Their bounds use the largest of the top/bottom diameters in X/Z and the height in Y. The minimum-feature estimate uses the smaller end diameter and the smaller of the X/Z scale factors, conservatively for the current proxy.

These assumptions are not valid for arbitrary imported CAD meshes, hollow parts, thin walls, ribs, slots, holes or complex topology. The result must never be described as a slicer result, a manufacturability certificate or proof that a part can be printed.

## Known exclusions

- Arbitrary GLB/OBJ/STL mesh bounds and topology analysis.
- Automatic part rotation, build-plate nesting and packing.
- Wall-thickness maps, hole/channel checks, overhangs, support requirements and bridging.
- Process-specific limits for FDM, SLA, SLS, machining or material grades.
- Dimensional tolerances, shrinkage, warping, strength, fit or safety analysis.

## Verification

`tests/prototypeChecks.test.mjs` covers calibrated bounds, scale, exact-fit and over-limit envelopes, minimum-feature warnings, invalid inputs and source immutability. Run with `npm test` in the full repository. These are unit tests against the current primitive proxy only; no slicer or physical printer test is implied.
