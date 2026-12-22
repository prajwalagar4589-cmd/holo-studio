import test from 'node:test';
import assert from 'node:assert/strict';
import { createGestureMapper } from '../src/gestures.mjs';
test('pinch hysteresis emits one event per transition', () => {
  const map = createGestureMapper();
  const hand = x => ({4:{x:0,y:0},8:{x,y:0}});
  assert.equal(map(hand(.02)), 'pinch-start');
  assert.equal(map(hand(.06)), null);
  assert.equal(map(hand(.09)), 'pinch-end');
  assert.equal(map(null), null);
});


test('tracking loss cancels an active pinch and allows a fresh gesture', () => {
  const map = createGestureMapper();
  const hand = x => ({4:{x:0,y:0},8:{x,y:0}});
  assert.equal(map(hand(.02)), 'pinch-start');
  assert.equal(map(null), null);
  assert.equal(map(hand(.02)), 'pinch-start');
});

test('invalid landmark coordinates cancel the active gesture', () => {
  const map = createGestureMapper();
  const hand = x => ({4:{x:0,y:0},8:{x,y:0}});
  assert.equal(map(hand(.02)), 'pinch-start');
  assert.equal(map({4:{x:0,y:0},8:{x:NaN,y:0}}), null);
  assert.equal(map(hand(.02)), 'pinch-start');
});

test('rejects non-finite or reversed thresholds', () => {
  assert.throws(() => createGestureMapper({close:NaN,open:0.1}), /thresholds/);
  assert.throws(() => createGestureMapper({close:0.1,open:0.05}), /thresholds/);
});
