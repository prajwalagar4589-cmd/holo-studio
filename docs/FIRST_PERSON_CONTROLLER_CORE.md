# First-Person Controller Core

**Status:** Implemented as a deterministic single-storey input/controller layer; not yet connected to the rendered camera or keyboard/pointer-lock UI.

## Contract

`stepFirstPersonController(property, state, input, options)` accepts a semantic property, immutable controller state and a frame input. Position is `[x,z]` in metres; yaw and pitch are radians. Input axes are clamped, diagonal movement is normalized, yaw/pitch deltas are applied, and delta time is limited to 0–100 ms to avoid large frame-stall jumps.

The controller delegates horizontal wall/opening collision to `walkthroughCollision.mjs`. It then enforces room-polygon walkable-area membership, allowing transitions where a semantic opening has already permitted movement. If the combined movement leaves all rooms, it tries axis-separated movement for basic sliding; otherwise it keeps the prior position. The returned room ID follows the resulting position.

Eye height is derived from the active room's floor elevation (default 0 m) and ceiling height. The current implementation uses a configurable camera height and prevents the eye point from exceeding the ceiling clearance.

## Explicit limitations

- Single-storey only; no stair, ramp, lift or multi-floor transitions.
- Room membership is a centre-point test, not a full capsule-vs-polygon sweep. Wall collision remains the primary solid-boundary protection.
- No renderer, pointer lock, keyboard event binding, camera smoothing, furniture collision or animation.
- Does not replace a production physics engine or architectural validation.
- The reference apartment is synthetic test data, not a surveyed property.

## Verification

`npm test` includes tests for an open doorway transition, a closed-door block, pitch limits, eye height, invalid positions/time/input and diagonal speed normalization. These are pure unit tests; browser usability and rendered collision remain unverified.
