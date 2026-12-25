import test from 'node:test';
import assert from 'node:assert/strict';
import { pen } from '../src/scene.mjs';
import { assemblyBoundsMm, checkPrototypeConstraints } from '../src/prototypeChecks.mjs';

test('assembly bounds include part positions and primitive scale in calibrated millimetres', () => {
  const parts = [{ ...pen[0], position: [1, 2, -1], scale: [2, 1, 0.5] }];
  const bounds = assemblyBoundsMm(parts, 10);
  bounds.dimensions.forEach((value, i) => assert.ok(Math.abs(value - [5.6, 28, 1.4][i]) < 1e-9));
  bounds.min.forEach((value, i) => assert.ok(Math.abs(value - [7.2, 6, -10.7][i]) < 1e-9));
  bounds.max.forEach((value, i) => assert.ok(Math.abs(value - [12.8, 34, -9.3][i]) < 1e-9));
});

test('build envelope passes at exact limits and reports per-axis margins', () => {
  const bounds = assemblyBoundsMm(pen, 50);
  const result = checkPrototypeConstraints(pen, 50, { x: bounds.axes.x, y: bounds.axes.y, z: bounds.axes.z });
  assert.equal(result.status, 'pass');
  assert.ok(result.checks[0].axes.every(axis => axis.fits && axis.marginMm === 0));
});

test('build envelope fails when any axis exceeds the machine limit', () => {
  const result = checkPrototypeConstraints(pen, 50, { x: 10, y: 200, z: 200 });
  assert.equal(result.status, 'fail');
  assert.equal(result.checks[0].axes.find(axis => axis.axis === 'x').fits, false);
});

test('minimum feature screening identifies narrow primitive proxies', () => {
  const result = checkPrototypeConstraints(pen, 100, { x: 1000, y: 1000, z: 1000 }, 10);
  assert.equal(result.status, 'warning');
  assert.equal(result.minimumFeature.features.find(feature => feature.partId === 'refill').passes, false);
});

test('minimum feature check accounts for anisotropic scale conservatively', () => {
  const parts = [{ ...pen[0], scale: [0.5, 1, 0.25] }];
  const result = checkPrototypeConstraints(parts, 100, { x: 1000, y: 1000, z: 1000 }, 8);
  assert.ok(Math.abs(result.minimumFeature.features[0].estimatedMinimumMm - 7) < 1e-9);
  assert.equal(result.status, 'warning');
});

test('invalid calibration, envelope and feature thresholds are rejected', () => {
  assert.throws(() => assemblyBoundsMm(pen, 0), /Calibration/);
  assert.throws(() => checkPrototypeConstraints(pen, 1, { x: 10, y: 10, z: 0 }), /Build envelope z/);
  assert.throws(() => checkPrototypeConstraints(pen, 1, { x: 10, y: 10, z: 10 }, -1), /Minimum feature/);
});

test('checks do not mutate the source assembly', () => {
  const before = structuredClone(pen);
  checkPrototypeConstraints(pen, 10, { x: 100, y: 100, z: 100 }, 1);
  assert.deepEqual(pen, before);
});
