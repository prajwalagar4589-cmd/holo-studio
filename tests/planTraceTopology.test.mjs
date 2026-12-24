import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRoomTrace, buildPropertyFromTracedPlan } from '../src/domain/property/planTraceWorkflow.mjs';

const imageSize = { width: 400, height: 300 };
const measurement = [{ pixelStart: [0, 0], pixelEnd: [100, 0], pixelDistance: 100, knownLengthMeters: 5 }];
const room = (id, pixelBoundary) => ({ id, name: id, pixelBoundary });

function build(rooms) {
  return buildPropertyFromTracedPlan({
    imageSize,
    measurements: measurement,
    rooms,
    entryRoomId: rooms[0].id,
    name: 'Topology test'
  });
}

test('room tracing rejects a bow-tie polygon before it can enter a property draft', () => {
  assert.throws(
    () => validateRoomTrace([[10, 10], [100, 100], [10, 100], [100, 10]], imageSize),
    /self-intersects/
  );
});

test('room tracing rejects consecutive duplicate vertices', () => {
  assert.throws(
    () => validateRoomTrace([[10, 10], [100, 10], [100, 10], [10, 100]], imageSize),
    /duplicate/
  );
});

test('property draft rejects partially overlapping room polygons', () => {
  const first = room('living', [[10, 10], [110, 10], [110, 110], [10, 110]]);
  const second = room('kitchen', [[60, 60], [160, 60], [160, 160], [60, 160]]);
  assert.throws(() => build([first, second]), /Room boundaries overlap: living and kitchen/);
});

test('property draft rejects a room fully contained inside another room', () => {
  const outer = room('living', [[10, 10], [210, 10], [210, 210], [10, 210]]);
  const inner = room('bathroom', [[60, 60], [100, 60], [100, 100], [60, 100]]);
  assert.throws(() => build([outer, inner]), /Room boundaries overlap: living and bathroom/);
});

test('property draft permits adjacent rooms sharing a wall', () => {
  const living = room('living', [[10, 10], [110, 10], [110, 110], [10, 110]]);
  const kitchen = room('kitchen', [[110, 10], [210, 10], [210, 110], [110, 110]]);
  const result = build([living, kitchen]);
  assert.equal(result.property.rooms.length, 2);
  assert.equal(result.property.walls.filter(wall => wall.roomIds.length === 2).length, 1);
  assert.equal(result.validation.valid, true);
});
