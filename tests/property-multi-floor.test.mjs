import test from 'node:test';
import assert from 'node:assert/strict';
import { createReferenceTwoStoreyHouse } from '../src/domain/property/referenceTwoStoreyHouse.mjs';
import { validatePropertyGeometry } from '../src/domain/property/validatePropertyGeometry.mjs';
import { buildPropertyRenderData } from '../src/domain/property/buildPropertyRenderData.mjs';
import { stepFirstPersonController } from '../src/domain/property/firstPersonController.mjs';
import { stairElevationAt, stairAt, buildStairSteps } from '../src/domain/property/multiFloor.mjs';
import { buildWallCollisionSegments } from '../src/domain/property/walkthroughCollision.mjs';

const idle = { forward: 0, strafe: 0, yawDelta: 0, pitchDelta: 0, deltaSeconds: 1 / 60 };

test('two-storey reference house validates and exposes floors/stairs metrics', () => {
  const house = createReferenceTwoStoreyHouse();
  const validation = validatePropertyGeometry(house);
  assert.equal(validation.valid, true, validation.errors.join('; '));
  assert.equal(validation.metrics.floors, 2);
  assert.equal(validation.metrics.stairs, 1);
});

test('validator rejects a stair referencing an unknown floor', () => {
  const house = createReferenceTwoStoreyHouse();
  house.stairs[0].toFloorId = 'no-such-floor';
  const validation = validatePropertyGeometry(house);
  assert.equal(validation.valid, false);
  assert.match(validation.errors.join(' '), /toFloorId must reference a known floor/);
});

test('stair elevation interpolates in stepped bands along the run', () => {
  const house = createReferenceTwoStoreyHouse();
  const stair = house.stairs[0];
  // Bottom of run -> first tread; middle -> ~half height; top -> full 3 m.
  assert.ok(Math.abs(stairElevationAt(house, stair, [0.65, 0.5]) - 3.0 / 15) < 1e-6);
  const mid = stairElevationAt(house, stair, [0.65, 2.3]);
  assert.ok(mid > 1.3 && mid < 1.7, `mid-flight elevation ${mid}`);
  assert.ok(Math.abs(stairElevationAt(house, stair, [0.65, 4.1]) - 3.0) < 1e-6);
  // Off the flight (sideways or beyond the ends) -> null.
  assert.equal(stairElevationAt(house, stair, [3, 2.3]), null);
  assert.equal(stairElevationAt(house, stair, [0.65, 5]), null);
  assert.ok(stairAt(house, [0.65, 2.3]) !== null);
  assert.equal(stairAt(house, [3, 2.3]), null);
});

test('stair steps render as ascending boxes from ground to first-floor level', () => {
  const house = createReferenceTwoStoreyHouse();
  const steps = buildStairSteps(house, house.stairs[0]);
  assert.equal(steps.length, 15);
  assert.ok(Math.abs(steps[0].topY - 0.2) < 1e-6);
  assert.ok(Math.abs(steps[14].topY - 3.0) < 1e-6);
  for (let i = 1; i < steps.length; i += 1) assert.ok(steps[i].topY > steps[i - 1].topY);
  const data = buildPropertyRenderData(house);
  assert.equal(data.stairSteps.length, 15);
  // Upper-floor room floor sits at 3 m and its walls start at base 3 m.
  const upperFloor = data.floors.find((f) => f.semanticId === 'bedroom-upper');
  assert.equal(upperFloor.points[0][1], 3.0);
  const upperWallPanel = data.panels.find((p) => p.semanticId === 'u-east');
  assert.ok(upperWallPanel.position[1] >= 3.0);
});

test('wall collision is floor-scoped: upper walls do not block the ground floor', () => {
  const house = createReferenceTwoStoreyHouse();
  const ground = buildWallCollisionSegments(house, { floorElevation: 0 }).map((s) => s.id);
  const upper = buildWallCollisionSegments(house, { floorElevation: 3.0 }).map((s) => s.id);
  assert.ok(ground.includes('g-partition'));
  assert.ok(!ground.includes('u-east'), 'upper east wall must not block ground floor');
  assert.ok(upper.includes('u-east'));
  assert.ok(!upper.includes('g-partition'), 'ground partition must not block upper floor');
});

test('walking up the stair flight raises eye height and switches rooms by elevation', () => {
  const house = createReferenceTwoStoreyHouse();
  // Start at the foot of the flight in the living room, facing +z (down the
  // run from start to end). yaw=0 faces -z; yaw=PI faces +z.
  let state = { position: [0.65, 0.45], yaw: Math.PI, pitch: 0, floorElevation: 0 };
  let next = null;
  for (let i = 0; i < 40; i += 1) {
    next = stepFirstPersonController(house, state, { ...idle, forward: 1, deltaSeconds: 0.1 }, {});
    state = { position: next.position, yaw: next.yaw, pitch: next.pitch, floorElevation: next.floorElevation };
    if (next.stairId) break;
  }
  assert.ok(next, 'expected a step result');
  assert.ok(next.stairId === 'main-stair', `expected to be on main-stair, got ${next.stairId} at ${next.position}`);
  assert.ok(next.floorElevation > 0, `expected elevation climb, got ${next.floorElevation}`);
  assert.ok(next.eyeHeight > 1.62);

  // Continue to the top: should arrive at first-floor elevation ~3 m.
  let top = next;
  for (let i = 0; i < 60; i += 1) {
    top = stepFirstPersonController(house, state, { ...idle, forward: 1, deltaSeconds: 0.1 }, {});
    state = { position: top.position, yaw: top.yaw, pitch: top.pitch, floorElevation: top.floorElevation };
  }
  assert.ok(top.floorElevation >= 2.5, `expected near top floor, elevation ${top.floorElevation} at ${top.position}`);
});

test('single-storey properties keep original behaviour (no stairs field needed)', () => {
  const house = createReferenceTwoStoreyHouse();
  delete house.stairs;
  delete house.floors;
  const validation = validatePropertyGeometry(house);
  assert.equal(validation.metrics.stairs, 0);
  assert.equal(validation.metrics.floors, 0);
});
