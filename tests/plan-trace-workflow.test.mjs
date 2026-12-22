import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPropertyFromTracedPlan, createPlanMeasurement, validateRoomTrace } from '../src/domain/property/planTraceWorkflow.mjs';

const imageSize = { width: 800, height: 600 };
const roomA = { id: 'living', name: 'Living', pixelBoundary: [[100,100],[400,100],[400,350],[100,350]] };
const roomB = { id: 'kitchen', name: 'Kitchen', pixelBoundary: [[400,100],[600,100],[600,350],[400,350]] };

test('validates a closed polygon and removes a repeated closing point', () => {
  const points = validateRoomTrace([[10,10],[100,10],[100,80],[10,80],[10,10]], imageSize);
  assert.equal(points.length, 4);
});

test('rejects self-intersecting, zero-area, duplicate and out-of-image room traces', () => {
  assert.throws(() => validateRoomTrace([[0,0],[100,100],[0,100],[100,0]], imageSize), /self-intersects/);
  assert.throws(() => validateRoomTrace([[0,0],[10,10],[20,20]], imageSize), /zero area/);
  assert.throws(() => validateRoomTrace([[0,0],[10,0],[10,0],[0,10]], imageSize), /duplicate/);
  assert.throws(() => validateRoomTrace([[0,0],[900,0],[900,100]], imageSize), /inside/);
});

test('creates a measured scale observation from two traced points', () => {
  const measurement = createPlanMeasurement([0,0],[500,0],5);
  assert.equal(measurement.pixelDistance, 500);
  assert.equal(measurement.knownLengthMeters, 5);
  assert.throws(() => createPlanMeasurement([0,0],[0,0],5), /distinct/);
  assert.throws(() => createPlanMeasurement([0,0],[10,0],0), /Known length/);
});

test('builds a measured property draft from traced rooms and user dimensions', () => {
  const measurement = createPlanMeasurement([100,100],[600,100],5);
  const result = buildPropertyFromTracedPlan({
    imageSize,
    rooms: [roomA, roomB],
    measurements: [measurement],
    entryRoomId: 'living'
  });
  assert.equal(result.property.units, 'm');
  assert.equal(result.property.provenance.status, 'measured');
  assert.equal(result.scale.pixelsPerMeter, 100);
  assert.equal(result.property.rooms.length, 2);
  assert.equal(result.property.entryRoomId, 'living');
  assert.equal(result.validation.valid, true);
  assert.ok(result.property.walls.some(wall => wall.roomIds.length === 2));
});

test('rejects conflicting scale observations rather than silently stretching a plan', () => {
  assert.throws(() => buildPropertyFromTracedPlan({
    imageSize,
    rooms: [roomA],
    measurements: [
      createPlanMeasurement([0,0],[500,0],5),
      createPlanMeasurement([0,0],[300,0],2)
    ]
  }), /disagree on plan scale/);
});

test('rejects overlapping room polygons but permits adjacent rooms', () => {
  const measurement = createPlanMeasurement([100,100],[600,100],5);
  const adjacent = buildPropertyFromTracedPlan({ imageSize, rooms: [roomA, roomB], measurements: [measurement] });
  assert.equal(adjacent.validation.valid, true);
  const nested = { id: 'study', name: 'Study', pixelBoundary: [[180,150],[300,150],[300,280],[180,280]] };
  assert.throws(() => buildPropertyFromTracedPlan({ imageSize, rooms: [roomA, nested], measurements: [measurement] }), /Room boundaries overlap/);
  assert.throws(() => buildPropertyFromTracedPlan({ imageSize, rooms: [roomA, { ...roomA, id: 'copy' }], measurements: [measurement] }), /Room boundaries overlap/);
});

test('rejects duplicate room IDs and missing calibration evidence', () => {
  assert.throws(() => buildPropertyFromTracedPlan({
    imageSize, rooms: [roomA, roomA], measurements: [createPlanMeasurement([0,0],[100,0],1)]
  }), /unique/);
  assert.throws(() => buildPropertyFromTracedPlan({ imageSize, rooms: [roomA], measurements: [] }), /known dimension/);
});
