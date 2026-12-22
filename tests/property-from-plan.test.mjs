import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlanWorldTransform } from '../src/domain/property/planScaleCalibration.mjs';
import { buildPropertyFromPlanRooms } from '../src/domain/property/buildPropertyFromPlanRooms.mjs';

const transform = createPlanWorldTransform(
  { metersPerPixel: 0.01, evidenceStatus: 'measured_from_user_dimensions' }
);
const input = {
  id: 'sample-flat',
  name: 'Two-room sample flat',
  transform,
  rooms: [
    { id: 'living', name: 'Living room', pixelBoundary: [[0, 0], [400, 0], [400, 300], [0, 300]] },
    { id: 'bedroom', name: 'Bedroom', pixelBoundary: [[400, 0], [800, 0], [800, 300], [400, 300]] }
  ]
};

test('builds metric room polygons and deduplicates exact shared walls', () => {
  const { property, validation } = buildPropertyFromPlanRooms(input);
  assert.equal(validation.valid, true);
  assert.equal(property.rooms.length, 2);
  assert.equal(property.walls.length, 7);
  const shared = property.walls.find((wall) => wall.roomIds.length === 2);
  assert.ok(shared);
  assert.deepEqual(property.rooms[0].boundary.points, [[0, 0], [4, 0], [4, 3], [0, 3]]);
  assert.equal(property.provenance.status, 'measured_from_user_dimensions');
});

test('marks unscaled plans as inferred and warns against treating dimensions as measured', () => {
  const inferredTransform = createPlanWorldTransform({ metersPerPixel: 0.02, evidenceStatus: 'inferred' });
  const { property } = buildPropertyFromPlanRooms({ ...input, transform: inferredTransform });
  assert.equal(property.provenance.status, 'inferred');
  assert.ok(property.provenance.warnings[0].includes('not confirmed'));
});

test('rejects missing calibration, invalid room boundaries and unknown entry room', () => {
  assert.throws(() => buildPropertyFromPlanRooms({ rooms: input.rooms }), /calibrated plan transform/);
  assert.throws(() => buildPropertyFromPlanRooms({
    transform,
    rooms: [{ id: 'bad', pixelBoundary: [[0, 0], [100, 100]] }]
  }), /at least three pixelBoundary points/);
  assert.throws(() => buildPropertyFromPlanRooms({ ...input, entryRoomId: 'missing' }), /entryRoomId/);
});


test('splits long shared edges at T-junctions and merges both adjacent room pairs', () => {
  const tJunctionInput = {
    transform,
    rooms: [
      { id: 'left', pixelBoundary: [[0, 0], [400, 0], [400, 300], [0, 300]] },
      { id: 'right-top', pixelBoundary: [[400, 0], [800, 0], [800, 150], [400, 150]] },
      { id: 'right-bottom', pixelBoundary: [[400, 150], [800, 150], [800, 300], [400, 300]] }
    ]
  };
  const { property, validation } = buildPropertyFromPlanRooms(tJunctionInput);
  const sharedVertical = property.walls.filter((wall) => wall.roomIds.length === 2
    && Math.abs(wall.start[0] - 4) < 1e-8 && Math.abs(wall.end[0] - 4) < 1e-8);
  assert.equal(validation.valid, true);
  assert.equal(property.walls.length, 10);
  assert.equal(sharedVertical.length, 2);
  assert.deepEqual(sharedVertical.map((wall) => wall.roomIds).sort(), [['left', 'right-bottom'], ['left', 'right-top']]);
  const sharedHorizontal = property.walls.filter((wall) => wall.roomIds.length === 2
    && Math.abs(wall.start[1] - 1.5) < 1e-8 && Math.abs(wall.end[1] - 1.5) < 1e-8);
  assert.equal(sharedHorizontal.length, 1);
});
