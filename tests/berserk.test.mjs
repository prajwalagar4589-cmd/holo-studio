import test from 'node:test';
import assert from 'node:assert/strict';
import { applyEdit, pen } from '../src/scene.mjs';
import { initHistory, pushHistory, undoHistory, redoHistory, canUndo, canRedo, revisionNumber } from '../src/history.mjs';
import { viewPosition, fitDistance, boundsRadius, boundsCentre, VIEWS } from '../src/camera.mjs';

test('history: push/undo/redo round-trip; new push clears redo', () => {
  const a = ['a'], b = ['b'], c = ['c'], d = ['d'];
  let h = initHistory(a);
  assert.equal(canUndo(h), false);
  h = pushHistory(h, b); h = pushHistory(h, c);
  assert.equal(revisionNumber(h), 3);
  h = undoHistory(h); assert.deepEqual(h.present, b); assert.equal(canRedo(h), true);
  h = undoHistory(h); assert.deepEqual(h.present, a);
  h = redoHistory(h); assert.deepEqual(h.present, b);
  h = pushHistory(h, d); // branch: redo stack cleared
  assert.equal(canRedo(h), false);
  assert.deepEqual(redoHistory(h), h);
});

test('history: undo/redo are no-ops at the ends; past is capped', () => {
  const h0 = initHistory(['x']);
  assert.deepEqual(undoHistory(h0), h0);
  let h = h0;
  for (let i = 0; i < 80; i++) h = pushHistory(h, [`v${i}`], 50);
  assert.ok(h.past.length <= 50, `past capped at ${h.past.length}`);
});

test('camera: presets place the camera on the right side of the centre', () => {
  const c = [10, 20, 30];
  assert.deepEqual(viewPosition('Front', c, 5), [10, 20, 35]);
  assert.deepEqual(viewPosition('Back', c, 5), [10, 20, 25]);
  assert.deepEqual(viewPosition('Left', c, 5), [5, 20, 30]);
  assert.deepEqual(viewPosition('Right', c, 5), [15, 20, 30]);
  assert.ok(viewPosition('Top', c, 5)[1] > 20);
  assert.ok(viewPosition('Bottom', c, 5)[1] < 20);
  for (const v of VIEWS) assert.equal(viewPosition(v, c, 5).length, 3);
  assert.deepEqual(viewPosition('Nonsense', c, 5), viewPosition('Perspective', c, 5));
});

test('camera: fitDistance grows with radius; bounds helpers sane', () => {
  assert.ok(fitDistance(10) > fitDistance(1));
  assert.ok(fitDistance(2, 42) > 0);
  const b = { min: [0, 0, 0], max: [2, 4, 2], size: [2, 4, 2] };
  assert.deepEqual(boundsCentre(b), [1, 2, 1]);
  assert.ok(Math.abs(boundsRadius(b) - 0.5 * Math.hypot(2, 4, 2)) < 1e-12);
});




