import test from 'node:test';
import assert from 'node:assert/strict';
import { createReferenceApartment } from '../src/domain/property/referenceApartment.mjs';
import { stepFirstPersonController } from '../src/domain/property/firstPersonController.mjs';

const idle = { forward: 0, strafe: 0, yawDelta: 0, pitchDelta: 0, deltaSeconds: 1 / 60 };

test('first-person controller moves through an explicitly open doorway and updates room identity', () => {
  const property = createReferenceApartment();
  const state = { position: [4.9, 2], yaw: Math.PI / 2, pitch: 0 };
  const next = stepFirstPersonController(property, state, { ...idle, forward: 1, deltaSeconds: 0.1 }, { walkSpeed: 2 });
  assert.ok(next.position[0] > 4.9);
  assert.equal(next.roomId, 'kitchen');
  assert.equal(state.position[0], 4.9);
});

test('first-person controller does not pass through a closed door', () => {
  const property = createReferenceApartment();
  const state = { position: [6, 3.7], yaw: Math.PI, pitch: 0 };
  const next = stepFirstPersonController(property, state, { ...idle, forward: 1, deltaSeconds: 0.1 });
  assert.ok(next.position[1] <= 3.751);
  assert.equal(next.roomId, 'kitchen');
});

test('look controls clamp pitch and eye height follows the current floor', () => {
  const property = createReferenceApartment();
  const state = { position: [2, 2], yaw: 0, pitch: 0 };
  const next = stepFirstPersonController(property, state, { ...idle, pitchDelta: 5 });
  assert.ok(next.pitch < Math.PI / 2);
  assert.equal(next.eyeHeight, 1.62);
  assert.equal(next.roomId, 'living');
});

test('rejects invalid starting positions, time steps and non-finite input', () => {
  const property = createReferenceApartment();
  assert.throws(() => stepFirstPersonController(property, { position: [20, 20], yaw: 0, pitch: 0 }, idle), /outside all walkable rooms/);
  assert.throws(() => stepFirstPersonController(property, { position: [2, 2], yaw: 0, pitch: 0 }, { ...idle, deltaSeconds: 0.2 }), /deltaSeconds/);
  assert.throws(() => stepFirstPersonController(property, { position: [2, 2], yaw: 0, pitch: 0 }, { ...idle, forward: Infinity }), /finite/);
});

test('diagonal input is normalized so it does not exceed straight-line walk speed', () => {
  const property = createReferenceApartment();
  const state = { position: [2, 2], yaw: 0, pitch: 0 };
  const next = stepFirstPersonController(property, state, { ...idle, forward: 1, strafe: 1, deltaSeconds: 0.1 });
  const distance = Math.hypot(next.position[0] - 2, next.position[1] - 2);
  assert.ok(distance <= 0.200001);
});


test('an explicitly opened annotated door becomes traversable between rooms', () => {
  const property = createReferenceApartment();
  const doorWall = property.walls.find((wall) => wall.openings?.some((opening) => opening.id === 'bathroom-door'));
  doorWall.openings.find((opening) => opening.id === 'bathroom-door').isOpen = true;
  const state = { position: [5.7, 3.9], yaw: Math.PI, pitch: 0 };
  const next = stepFirstPersonController(property, state, { ...idle, forward: 1, deltaSeconds: 0.1 });
  assert.ok(next.position[1] > 4);
  assert.equal(next.roomId, 'bathroom');
});
