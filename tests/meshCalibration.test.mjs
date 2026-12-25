import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTriangleMesh } from '../src/meshAnalysis.mjs';
import { calibrateMeshAnalysis } from '../src/meshCalibration.mjs';

const positions = [
  0,0,0, 1,0,0, 1,1,0, 0,1,0,
  0,0,1, 1,0,1, 1,1,1, 0,1,1
];
const indices = [
  0,2,1, 0,3,2, 4,5,6, 4,6,7,
  0,1,5, 0,5,4, 3,7,6, 3,6,2,
  0,4,7, 0,7,3, 1,2,6, 1,6,5
];

test('calibrates closed-mesh bounds, surface area, volume and optional mass', () => {
  const raw = analyzeTriangleMesh({ positions, indices }, { mmPerUnit: 1 });
  const result = calibrateMeshAnalysis(raw, [1, 1, 1], 10, 2.7);
  assert.deepEqual(result.dimensionsMm, [10, 10, 10]);
  assert.equal(result.mmPerUnit, 10);
  assert.ok(Math.abs(result.surfaceAreaMm2 - 600) < 1e-9);
  assert.ok(Math.abs(result.volumeMm3 - 1000) < 1e-9);
  assert.ok(Math.abs(result.massGrams - 2.7) < 1e-9);
  assert.equal(result.calibration, 'user-known-bounding-extent');
});

test('uses the longest source bound for anisotropic source dimensions', () => {
  const raw = analyzeTriangleMesh({ positions, indices }, { mmPerUnit: 1 });
  const result = calibrateMeshAnalysis(raw, [2, 4, 1], 200);
  assert.equal(result.mmPerUnit, 50);
  assert.deepEqual(result.dimensionsMm, [50, 50, 50]);
  assert.ok(Math.abs(result.volumeMm3 - 125000) < 1e-9);
  assert.equal(result.massGrams, null);
});

test('preserves unavailable volume and mass for open meshes', () => {
  const raw = analyzeTriangleMesh({ positions: [0,0,0, 1,0,0, 0,1,0] }, { mmPerUnit: 1 });
  const result = calibrateMeshAnalysis(raw, [1, 1, 0], 100, 1.05);
  assert.equal(result.volumeMm3, null);
  assert.equal(result.massGrams, null);
  assert.ok(Math.abs(result.surfaceAreaMm2 - 5000) < 1e-9);
});

test('rejects missing, invalid and excessive calibration inputs', () => {
  const raw = analyzeTriangleMesh({ positions, indices }, { mmPerUnit: 1 });
  for (const value of [0, -1, Infinity, NaN, 100001]) {
    assert.throws(() => calibrateMeshAnalysis(raw, [1,1,1], value), /Known longest bounding-box extent/);
  }
  assert.throws(() => calibrateMeshAnalysis(raw, [0,0,0], 10), /Source dimensions/);
  assert.throws(() => calibrateMeshAnalysis(raw, [1,1,1], 10, -1), /density/);
});


test('calibrates a degenerate zero-area mesh without inventing volume', () => {
  const raw = analyzeTriangleMesh({ positions: [0,0,0, 2,0,0, 1,0,0] }, { mmPerUnit: 1 });
  const result = calibrateMeshAnalysis(raw, [2, 0, 0], 20, 1.05);
  assert.equal(result.surfaceAreaMm2, 0);
  assert.equal(result.volumeMm3, null);
  assert.equal(result.massGrams, null);
});
