import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceBetween, deltaBetween } from '../src/measure.mjs';

test('distanceBetween: 3-4-5 triangle and zero distance', () => {
  assert.equal(distanceBetween([0, 0, 0], [3, 4, 0]), 5);
  assert.equal(distanceBetween([1, 2, 3], [1, 2, 3]), 0);
  assert.ok(Math.abs(distanceBetween([0, 0, 0], [1, 1, 1]) - Math.sqrt(3)) < 1e-12);
});

test('deltaBetween returns signed per-axis deltas', () => {
  assert.deepEqual(deltaBetween([1, 5, -2], [4, 2, 2]), [3, -3, 4]);
});

test('measure rejects malformed points', () => {
  assert.throws(() => distanceBetween([0, 0], [0, 0, 0]));
  assert.throws(() => distanceBetween([0, 0, NaN], [0, 0, 0]));
  assert.throws(() => distanceBetween('nope', [0, 0, 0]));
});


