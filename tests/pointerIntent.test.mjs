import test from 'node:test';
import assert from 'node:assert/strict';
import { isClickMovement } from '../src/pointerIntent.mjs';

test('short pointer movement is treated as a click', () => {
  assert.equal(isClickMovement([10, 10], [13, 13], 5), true);
  assert.equal(isClickMovement([10, 10], [15, 10], 5), true);
});

test('pointer movement beyond the click threshold is treated as a drag', () => {
  assert.equal(isClickMovement([10, 10], [16, 10], 5), false);
  assert.equal(isClickMovement([10, 10], [10, 30], 5), false);
});

test('invalid coordinates and thresholds are rejected', () => {
  assert.throws(() => isClickMovement([0, 0], [1, Infinity]), /finite/);
  assert.throws(() => isClickMovement([0, 0], [1, 1], -1), /non-negative/);
});
