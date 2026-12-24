import test from 'node:test';
import assert from 'node:assert/strict';
import { createSurfaceDistanceMeasurement } from '../src/domain/measurement/surfaceDistance.mjs';

test('calibrates a picked world-space distance through viewport fit scaling', () => {
  const result = createSurfaceDistanceMeasurement({
    startWorld: [0, 0, 0],
    endWorld: [1, 0, 0],
    fitScale: 0.5,
    dimensions: [2, 4, 1],
    knownLongestExtentMm: 80
  });
  assert.equal(result.worldDistance, 1);
  assert.equal(result.sourceDistance, 2);
  assert.equal(result.mmPerSourceUnit, 20);
  assert.equal(result.distanceMm, 40);
  assert.deepEqual(result.startWorld, [0, 0, 0]);
  assert.deepEqual(result.endWorld, [1, 0, 0]);
});

test('uses 3D Euclidean distance, including depth', () => {
  const result = createSurfaceDistanceMeasurement({
    startWorld: [1, 2, 3],
    endWorld: [4, 6, 3],
    fitScale: 1,
    dimensions: [5, 5, 2],
    knownLongestExtentMm: 100
  });
  assert.equal(result.worldDistance, 5);
  assert.equal(result.distanceMm, 100);
});

test('rejects identical picks and invalid calibration', () => {
  const base = { startWorld: [0, 0, 0], endWorld: [0, 0, 0], fitScale: 1, dimensions: [1, 1, 1], knownLongestExtentMm: 10 };
  assert.throws(() => createSurfaceDistanceMeasurement(base), /distinct points/);
  assert.throws(() => createSurfaceDistanceMeasurement({ ...base, endWorld: [1, 0, 0], fitScale: 0 }), /fit scale/);
  assert.throws(() => createSurfaceDistanceMeasurement({ ...base, endWorld: [1, 0, 0], dimensions: [1, 0, 1] }), /source dimensions/);
  assert.throws(() => createSurfaceDistanceMeasurement({ ...base, endWorld: [1, 0, 0], knownLongestExtentMm: 0 }), /Known longest extent/);
  assert.throws(() => createSurfaceDistanceMeasurement({ ...base, endWorld: [1, 0, 0], startWorld: [0, 0] }), /startWorld/);
});
