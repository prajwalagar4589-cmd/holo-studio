# Scene Edit Operations

**Status:** Implemented and unit-tested for translation, quaternion rotation and positive scale; rendered in the R&D viewport.

## Supported operations

- `entity.translate`: add a finite world-space [x,y,z] displacement.
- `entity.rotate`: compose a normalized quaternion delta with the entity's existing orientation and renormalize the result.
- `entity.scale`: multiply the existing per-axis scale by three positive finite factors. Zero and negative factors are rejected to avoid degenerate or mirrored transforms in this initial editor.

Each command validates the input scene, works on a deep clone and validates the resulting scene before returning it. The caller can preserve the previous scene in history for undo. The viewport applies the canonical quaternion and scale to the rendered object.

The AI proposal boundary allows the same three operations but still requires a reviewed preview and explicit acceptance. Unknown operations/fields fail closed.

## Limits

The current commands do not change geometry topology, dimensions, constraints, joints or manufacturing tolerances. Scale is a visual/model transform, not a parametric CAD dimension edit. Engineering validity must be checked in an appropriate downstream tool.
