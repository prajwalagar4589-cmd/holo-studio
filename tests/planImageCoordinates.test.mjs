import test from 'node:test';
import assert from 'node:assert/strict';
import { isPlanImagePointWithinBounds } from '../src/domain/property/planImageCoordinates.mjs';

const imageSize = { width: 800, height: 600 };

test('accepts interior points and points exactly on the image boundary', () => {
  assert.equal(isPlanImagePointWithinBounds([400, 300], imageSize), true);
  assert.equal(isPlanImagePointWithinBounds([0, 0], imageSize), true);
  assert.equal(isPlanImagePointWithinBounds([800, 600], imageSize), true);
});

test('rejects points in SVG letterbox margins outside the source image', () => {
  assert.equal(isPlanImagePointWithinBounds([-1, 300], imageSize), false);
  assert.equal(isPlanImagePointWithinBounds([801, 300], imageSize), false);
  assert.equal(isPlanImagePointWithinBounds([400, -1], imageSize), false);
  assert.equal(isPlanImagePointWithinBounds([400, 601], imageSize), false);
});

test('rejects malformed points and invalid image dimensions', () => {
  assert.equal(isPlanImagePointWithinBounds([NaN, 1], imageSize), false);
  assert.equal(isPlanImagePointWithinBounds([1], imageSize), false);
  assert.equal(isPlanImagePointWithinBounds([1, 1], { width: 0, height: 600 }), false);
});
