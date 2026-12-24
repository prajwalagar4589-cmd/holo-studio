import test from 'node:test';
import assert from 'node:assert/strict';
import { calibrateScanRegistration } from '../src/domain/property/scanRegistration.mjs';

test('calibrates source coordinates to metres using the known longest extent', () => {
  const result = calibrateScanRegistration([2, 1, 0.5], 4000, [1.5, 0, -2], 90);
  assert.equal(result.scaleMetersPerSourceUnit, 2);
  assert.deepEqual(result.position, [1.5, 0, -2]);
  assert.ok(Math.abs(result.rotationYRadians - Math.PI / 2) < 1e-12);
  assert.equal(result.knownLongestExtentMm, 4000);
});

test('rejects invalid source dimensions, scale, offsets and rotation', () => {
  assert.throws(() => calibrateScanRegistration([0, 0, 0], 1000), /source dimensions/);
  assert.throws(() => calibrateScanRegistration([1, Number.NaN, 1], 1000), /source dimensions/);
  assert.throws(() => calibrateScanRegistration([1, 1, 1], 0), /Known longest/);
  assert.throws(() => calibrateScanRegistration([1, 1, 1], 1000, [0, Infinity, 0]), /position/);
  assert.throws(() => calibrateScanRegistration([1, 1, 1], 1000, [0, 0, 0], Number.NaN), /rotation/);
});

test('keeps registration data immutable and applies only explicit offsets', () => {
  const dimensions = [3, 2, 1];
  const position = [0, 0, 0];
  const result = calibrateScanRegistration(dimensions, 3000, position, 0);
  result.position[0] = 5;
  assert.deepEqual(dimensions, [3, 2, 1]);
  assert.deepEqual(position, [0, 0, 0]);
});
