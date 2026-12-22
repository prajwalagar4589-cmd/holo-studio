import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWallCollisionSegments, moveWalkthroughPlayer } from '../src/domain/property/walkthroughCollision.mjs';

const property = (opening = {}) => ({
  units: 'm',
  rooms: [],
  walls: [{
    id: 'partition',
    start: [0, -2],
    end: [0, 2],
    thickness: 0.1,
    height: 2.8,
    openings: Object.keys(opening).length ? [{ id: 'door', offset: 1.4, width: 1.2, sillHeight: 0, headHeight: 2.1, ...opening }] : []
  }]
});

test('solid wall blocks a player capsule proxy', () => {
  const result = moveWalkthroughPlayer(property(), [-1, 1], [2, 0]);
  assert.ok(result.position[0] < -0.29);
});

test('explicitly open traversable doorway permits continuous movement', () => {
  const result = moveWalkthroughPlayer(property({ traversable: true, isOpen: true }), [-1, 0], [2, 0]);
  assert.ok(result.position[0] > 0.9);
});

test('closed door remains a solid collision barrier', () => {
  const result = moveWalkthroughPlayer(property({ traversable: true, isOpen: false }), [-1, 0], [2, 0]);
  assert.ok(result.position[0] < -0.29);
});

test('opening that is too short for player height remains blocked', () => {
  const result = moveWalkthroughPlayer(property({ traversable: true, isOpen: true, headHeight: 1.4 }), [-1, 0], [2, 0]);
  assert.ok(result.position[0] < -0.29);
});

test('wall sliding preserves motion parallel to the wall', () => {
  const result = moveWalkthroughPlayer(property(), [-0.5, 0], [0.5, 1]);
  assert.ok(result.position[0] < -0.29);
  assert.ok(result.position[1] > 0.7);
});

test('collision segment builder splits wall around valid doorway', () => {
  const segments = buildWallCollisionSegments(property({ traversable: true, isOpen: true }));
  assert.equal(segments.length, 2);
  assert.ok(segments.every((segment) => segment.id === 'partition'));
});

test('rejects invalid movement vectors and physical parameters', () => {
  assert.throws(() => moveWalkthroughPlayer(property(), [0, NaN], [1, 0]), /position/);
  assert.throws(() => moveWalkthroughPlayer(property(), [0, 0], [1, 0], { radius: 0 }), /positive finite/);
});
