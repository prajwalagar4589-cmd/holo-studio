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
