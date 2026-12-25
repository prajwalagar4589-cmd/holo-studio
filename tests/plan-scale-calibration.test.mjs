import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calibratePlanScaleFromMeasurements,
  createPlanWorldTransform,
  mapPlanPointToWorld,
  mapWorldPointToPlan,
  mapPlanPolygonToWorld,
  measurePlanPixelDistance
} from '../src/domain/property/planScaleCalibration.mjs';

test('calibrates metric scale from user-known dimensions', () => {
  const scale = calibratePlanScaleFromMeasurements([
    { pixelDistance: 500, knownLengthMeters: 5 },
    { pixelDistance: 300, knownLengthMeters: 3 }
  ]);
  assert.equal(scale.pixelsPerMeter, 100);
  assert.equal(scale.metersPerPixel, 0.01);
  assert.equal(scale.evidenceStatus, 'measured');
  assert.equal(scale.scaleSource, 'user_known_dimensions');
});

test('rejects conflicting dimensions instead of silently stretching the plan', () => {
  assert.throws(() => calibratePlanScaleFromMeasurements([
    { pixelDistance: 500, knownLengthMeters: 5 },
    { pixelDistance: 400, knownLengthMeters: 3 }
  ]), /disagree on plan scale/);
});

test('maps image pixels into world XZ with origin and rotation', () => {
  const scale = { metersPerPixel: 0.01, evidenceStatus: 'measured' };
  const transform = createPlanWorldTransform(scale, {
    imageOrigin: [100, 100],
    worldOrigin: [10, 20],
    rotationRadians: Math.PI / 2
  });
  const point = mapPlanPointToWorld([200, 100], transform);
  assert.ok(Math.abs(point[0] - 10) < 1e-10);
  assert.ok(Math.abs(point[1] - 21) < 1e-10);
});

test('maps room polygons without mutating source points', () => {
  const polygon = [[0, 0], [400, 0], [400, 300], [0, 300]];
  const before = structuredClone(polygon);
  const transform = createPlanWorldTransform({ metersPerPixel: 0.01 });
  const mapped = mapPlanPolygonToWorld(polygon, transform);
  assert.deepEqual(mapped, [[0, 0], [4, 0], [4, 3], [0, 3]]);
  assert.deepEqual(polygon, before);
});

test('rejects missing scale, malformed points and duplicate measurement points', () => {
  assert.throws(() => calibratePlanScaleFromMeasurements([]), /known-dimension/);
  assert.throws(() => createPlanWorldTransform({ metersPerPixel: 0 }), /positive and finite/);
  assert.throws(() => mapPlanPointToWorld([1, 2], { metersPerPixel: 1, rotationRadians: 0, worldOrigin: [0, 0] }), /imageOrigin/);
  assert.throws(() => measurePlanPixelDistance([1, 1], [1, 1]), /distinct/);
});

test('maps world wall points back onto the source plan for annotation overlays', () => {
  const transform = createPlanWorldTransform({ metersPerPixel: 0.02 }, {
    imageOrigin: [120, 80], worldOrigin: [4, 7], rotationRadians: Math.PI / 3
  });
  const original = [350, 240];
  const world = mapPlanPointToWorld(original, transform);
  const restored = mapWorldPointToPlan(world, transform);
  assert.ok(Math.abs(restored[0] - original[0]) < 1e-9);
  assert.ok(Math.abs(restored[1] - original[1]) < 1e-9);
});
