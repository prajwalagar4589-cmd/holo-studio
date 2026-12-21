import test from 'node:test';
import assert from 'node:assert/strict';
import { pen, validateParts, applyEdit, explodedPosition } from '../src/scene.mjs';
test('sample scene is valid', () => assert.equal(validateParts(pen).length, 4));
test('reject duplicate IDs and invalid dimensions', () => {
  assert.throws(() => validateParts([...pen, pen[0]]));
  assert.throws(() => validateParts([{ ...pen[0], size: [0, 1, 1] }]));
});
test('edits preserve original for undo', () => {
  const next = applyEdit(pen, { type: 'move', id: 'body', position: [1, 2, 3] });
  assert.deepEqual(next[0].position, [1, 2, 3]);
  assert.deepEqual(pen[0].position, [0, 0, 0]);
  assert.throws(() => applyEdit(pen, { type: 'move', id: 'missing', position: [0,0,0] }));
});
test('explosion is a view transform', () => {
  assert.deepEqual(explodedPosition(pen[0], 0, 4, false), pen[0].position);
  assert.notDeepEqual(explodedPosition(pen[0], 0, 4, true), pen[0].position);
});
