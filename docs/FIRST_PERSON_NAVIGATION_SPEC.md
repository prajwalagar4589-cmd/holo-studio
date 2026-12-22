# First-Person Navigation and Walkthrough Engineering Design

**Status:** Engineering proposal; not implemented or runtime-tested.  
**Date:** 22 December 2026  
**Product context:** Real-estate is a secondary vertical. The target is a full-colour AI-reconstructed property that can be explored as a continuous first-person environment.

## 1. User experience contract

The user must feel that they are physically walking through a property, not selecting a sequence of room thumbnails or teleporting between room centres.

The first usable version should support:
- Continuous forward/backward and sideways movement.
- Mouse-controlled look direction with pitch limits.
- Walking through valid door openings and open-plan connections.
- Blocking at solid walls, closed doors and configured furniture obstacles.
- Remaining grounded on the correct floor.
- Immediate pause, reset-to-start and exit-to-editor actions.
- A comfort panel for movement speed, look sensitivity, field of view and reduced-motion behaviour.

Keyboard and mouse are the dependable baseline. Touch controls and gesture-driven movement are later input adapters over the same navigation command interface. Gesture tracking must never be required to complete a walkthrough.

## 2. Keep navigation separate from rendering

Define a navigation subsystem that consumes a semantic property scene and emits a camera pose. It must not own or rewrite architectural geometry.

Conceptual modules:
- `WalkthroughController`: input state, acceleration, movement intent and camera orientation.
- `WalkableSurfaceIndex`: floors, ramps, stairs and connected walkable regions.
- `CollisionWorld`: walls, closed doors, furniture obstacles and floor boundaries.
- `PropertyNavigationGraph`: room/space connectivity through openings.
- `ComfortSettings`: speed, sensitivity, FOV and motion-reduction settings.
- `WalkthroughHUD`: help, current room label, pause, reset and exit controls.

The controller should depend on interfaces, not on the imported dashboard's global variables or React component state. The renderer can be Three.js, but the navigation rules should be unit-testable without rendering a browser scene.

## 3. Coordinate and scale rules

- Use one documented world coordinate convention across manufacturing and property scenes. The property schema proposal uses metres and Y-up; confirm this as a shared project decision before implementation.
- Convert source units exactly once at import boundaries.
- Keep source dimensions, converted dimensions and any scale estimate in provenance.
- Never infer scale from a visual guess and then label it measured.
- A property without reliable scale can still be previewed, but the UI must show that navigation speed and human scale are approximate.
- Set default eye height and body radius as configurable human-scale assumptions, not verified properties of the user.

## 4. Controller behaviour

### Input mapping
- W/S: forward/back.
- A/D: strafe left/right.
- Mouse: yaw and pitch while pointer lock is active.
- Escape: release pointer lock and pause/return control to UI.
- Optional arrow-key support for accessibility.
- Touch joystick and gesture commands are separate adapters; they must not fork the collision implementation.

### Movement model
Use velocity-based movement rather than directly teleporting the camera each frame:
1. Read input intent.
2. Normalize diagonal input so diagonal movement is not faster.
3. Convert intent into a desired horizontal velocity relative to camera yaw.
4. Apply acceleration and deceleration limits.
5. Sweep the player's collision capsule through the collision world.
6. Resolve collisions and slide along blocking surfaces where safe.
7. Probe/resolve floor support and vertical movement.
8. Update camera position using elapsed frame time, with a capped simulation delta after tab stalls.

Avoid camera roll and forced head bob. Do not use frame-count-based movement. Provide a pause state when the tab loses focus.

### Initial controller simplification
For the first single-storey reference flat, a vertical capsule or cylinder approximation is sufficient if it is swept against wall and obstacle colliders. Use conservative collision margins around door jambs. Do not allow the camera to pass through a wall because the visible wall mesh is thin or decorative.

A simple raycast-only camera collision check is not sufficient for a body with width: it can snag at corners or allow shoulders to clip through walls. If a robust capsule sweep is not practical in the chosen stack, implement a tested 2D horizontal collision solver against wall segments and circles/rectangles for furniture, with vertical floor support handled separately.

## 5. Semantic geometry to collision geometry

Do not derive all collision from arbitrary render triangles if the scene already has semantic walls and openings.

- Wall segments produce solid collision segments with explicit thickness and height.
- Door openings create gaps in the wall collider only over the opening span and vertical clearance.
- Closed doors create blockers; open doors may be passable.
- Windows remain solid unless explicitly configured as an opening the user can traverse (normally they are not).
- Furniture can expose a simplified collision proxy, independent of high-detail render meshes.
- Decorative trim, rugs and small movable objects should not create frustrating invisible barriers.
- Floor polygons define support regions; holes and stairwells must remain non-walkable.
- Stairs are not supported until their connectivity and step/ramp behaviour are implemented and tested.

Collision geometry must be generated from the accepted semantic scene, not from untrusted AI code.

## 6. Room connectivity and reachability

Build a graph whose nodes are walkable spaces and whose edges are traversable door/open-plan connections.

At scene validation time:
- Verify that each traversable opening intersects the intended wall segment.
- Verify that an opening connects two valid spaces or an explicitly modelled exterior.
- Flag rooms with no connection to the entry/circulation graph.
- Flag openings that are too small for the configured controller radius/height.
- Flag doors that collide with nearby geometry or have no defined state.
- Do not infer a connection merely because two room polygons appear close.

A guided sales tour can use graph nodes as optional waypoints. It must remain distinct from free-walk mode.

## 7. Reference flat acceptance tests

Create a deterministic, manually authored, single-storey reference flat with:
- At least four distinct spaces (living area, kitchen, bedroom and bathroom).
- A known entry point and explicit room connections.
- Different floor finishes and wall colours.
- At least one closed door, one traversable doorway, one window and one furniture obstacle.
- Known dimensions and a documented source of truth.

Automated tests should cover:
1. Starting pose is inside the permitted walkable region.
2. Forward movement advances continuously and is independent of frame rate.
3. Diagonal movement is normalized.
4. A solid wall blocks movement.
5. The controller can pass through a correctly sized doorway.
6. A closed door blocks movement and an open door permits traversal.
7. Furniture collision works when enabled.
8. The camera cannot fall through the floor or enter a stairwell.
9. All intended rooms are reachable from the entry point.
10. Reset returns to the exact configured start pose.
11. Exit-to-editor stops movement and releases pointer lock.
12. Losing browser focus pauses movement.
13. A malformed or disconnected scene fails validation before walkthrough starts.

Tests must use deterministic scene fixtures and not depend on the AI provider.

## 8. Performance and comfort

Measure on the actual target laptop before selecting quality defaults. Track frame time (not only average FPS), collision time, draw calls, triangle count, texture memory and input-to-camera latency.

Initial engineering target for discussion: stable 30 FPS on the founder's current laptop at the Lite preset, with a stretch target of 60 FPS. This is a proposed target, not a measured capability or final product promise.

Provide:
- Low/medium/high visual quality presets.
- Adjustable movement speed and mouse sensitivity.
- Adjustable FOV within a conservative range.
- Reduced-motion mode and no compulsory camera bob.
- Clear pause/exit controls and no forced movement.
- A fallback to guided tour if the device cannot sustain a comfortable free-walk experience.

## 9. Security and safety boundaries

- Uploaded geometry and scene files are data, never executable code.
- Validate numeric bounds, object counts, mesh sizes and file sizes before building colliders.
- Do not automatically execute scripts, macros, embedded HTML or shader code from imported assets.
- Limit archive extraction paths and reject traversal paths.
- Never connect navigation to physical machinery, construction equipment or building controls.
- The walkthrough is a visualization. It is not proof of building-code compliance, safe egress, structural integrity or measured survey accuracy.

## 10. Implementation sequence

1. Freeze the semantic property schema and coordinate convention.
2. Author the deterministic reference flat and validate topology.
3. Implement desktop look and velocity-based movement in an isolated controller module.
4. Add wall/door/furniture collision and floor support.
5. Add graph-based reachability tests.
6. Add the walkthrough HUD, pause, reset and exit.
7. Profile Lite/Medium/High quality on the target laptop.
8. Add touch input; add gesture input only after the same navigation commands are stable.
9. Integrate with AI-generated property scenes only after generated geometry passes the same validation gates.

## 11. Explicit non-claims

This design does not establish that the current dashboard has free first-person movement. Source audit found room-to-room camera positioning, not a continuous controller. This document is a design and test contract, not implementation evidence.
