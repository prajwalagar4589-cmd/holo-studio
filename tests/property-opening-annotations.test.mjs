import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlanWorldTransform } from '../src/domain/property/planScaleCalibration.mjs';
import { buildPropertyFromPlanRooms } from '../src/domain/property/buildPropertyFromPlanRooms.mjs';
import { applyPlanOpeningAnnotations } from '../src/domain/property/applyPlanOpeningAnnotations.mjs';

const transform = createPlanWorldTransform({ metersPerPixel: 0.01, evidenceStatus: 'measured' });
const source = buildPropertyFromPlanRooms({
  transform,
  rooms: [
    { id: 'living', pixelBoundary: [[0, 0], [400, 0], [400, 300], [0, 300]] },
    { id: 'bedroom', pixelBoundary: [[400, 0], [800, 0], [800, 300], [400, 300]] }
  ]
}).property;
const sharedWall = source.walls.find((wall) => wall.roomIds.length === 2);
const exteriorWall = source.walls.find((wall) => wall.roomIds.length === 1);

test('maps a traced interior door onto its host wall and connects rooms', () => {
  const before = structuredClone(source);
  const result = applyPlanOpeningAnnotations(source, [{
    id: 'living-bedroom-door',
    wallId: sharedWall.id,
    type: 'door',
    pixelStart: [400, 100],
    pixelEnd: [400, 200],
    isOpen: true
  }], transform);
  const door = result.property.walls.find((wall) => wall.id === sharedWall.id).openings[0];
  assert.equal(result.validation.valid, true);
  assert.equal(door.type, 'door');
  assert.equal(door.offset, 1);
  assert.equal(door.width, 1);
  assert.equal(door.traversable, true);
  assert.equal(door.isOpen, true);
  assert.deepEqual(door.connectsRoomIds, ['living', 'bedroom']);
  assert.deepEqual(source, before);
});

test('maps a window as non-traversable and preserves observed evidence', () => {
  const result = applyPlanOpeningAnnotations(source, [{
    id: 'south-window',
    wallId: exteriorWall.id,
    type: 'window',
    pixelStart: [100, 0],
    pixelEnd: [200, 0]
  }], transform);
  const window = result.property.walls.find((wall) => wall.id === exteriorWall.id).openings[0];
  assert.equal(window.type, 'window');
  assert.equal(window.traversable, false);
  assert.equal(window.sillHeight, 0.9);
  assert.equal(window.headHeight, 2.2);
  assert.equal(window.evidence.status, 'observed');
});

test('rejects unknown walls, off-wall annotations, exterior doors and overlapping openings', () => {
  assert.throws(() => applyPlanOpeningAnnotations(source, [{
    id: 'unknown', wallId: 'missing-wall', type: 'window', pixelStart: [0, 0], pixelEnd: [10, 0]
  }], transform), /Unknown host wall/);

  assert.throws(() => applyPlanOpeningAnnotations(source, [{
    id: 'off-wall', wallId: sharedWall.id, type: 'door', pixelStart: [200, 100], pixelEnd: [200, 200]
  }], transform), /does not lie within/);

  assert.throws(() => applyPlanOpeningAnnotations(source, [{
    id: 'exterior-door', wallId: exteriorWall.id, type: 'door', pixelStart: [100, 0], pixelEnd: [200, 0]
  }], transform), /exactly two rooms/);

  assert.throws(() => applyPlanOpeningAnnotations(source, [
    { id: 'door-a', wallId: sharedWall.id, type: 'door', pixelStart: [400, 50], pixelEnd: [400, 150] },
    { id: 'door-b', wallId: sharedWall.id, type: 'door', pixelStart: [400, 100], pixelEnd: [400, 200] }
  ], transform), /overlaps another opening/);
});

test('rejects invalid evidence states and opening IDs', () => {
  assert.throws(() => applyPlanOpeningAnnotations(source, [{
    id: 'bad-evidence', wallId: exteriorWall.id, type: 'window',
    pixelStart: [100, 0], pixelEnd: [200, 0], evidenceStatus: 'verified-by-magic'
  }], transform), /invalid evidence status/);
  assert.throws(() => applyPlanOpeningAnnotations(source, [{
    id: '', wallId: exteriorWall.id, type: 'window', pixelStart: [100, 0], pixelEnd: [200, 0]
  }], transform), /unique non-empty ID/);
});
