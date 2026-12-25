import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceApartment, createReferenceApartment } from '../src/domain/property/referenceApartment.mjs';
import { validatePropertyGeometry } from '../src/domain/property/validatePropertyGeometry.mjs';
import { buildPropertyNavigationGraph } from '../src/domain/property/navigationGraph.mjs';
import { buildWallCollisionSegments } from '../src/domain/property/walkthroughCollision.mjs';

test('reference apartment is valid and contains four rooms with full-colour material definitions', () => {
  const result = validatePropertyGeometry(referenceApartment);
  assert.equal(result.valid, true, result.errors.join('; '));
  assert.equal(result.metrics.rooms, 4);
  assert.ok(referenceApartment.materials.length >= 5);
  assert.ok(referenceApartment.furniture.every((item) => item.evidence === 'ai_suggested'));
});

test('reference apartment graph keeps closed bathroom door disconnected', () => {
  const graph = buildPropertyNavigationGraph(referenceApartment);
  assert.deepEqual(graph.reachableFrom('living').sort(), ['bedroom', 'kitchen', 'living']);
  assert.ok(graph.isolatedRooms.includes('bathroom'));
});

test('reference apartment collision geometry keeps windows and closed doors solid', () => {
  const segments = buildWallCollisionSegments(referenceApartment);
  assert.ok(segments.some((segment) => segment.id === 'outer-south'));
  assert.ok(segments.some((segment) => segment.id === 'kitchen-bathroom-partition'));
});

test('reference fixture factory returns independent editable data', () => {
  const copy = createReferenceApartment();
  copy.rooms[0].name = 'Edited living room';
  assert.equal(referenceApartment.rooms[0].name, 'Living room');
});
