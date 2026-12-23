import test from 'node:test';
import assert from 'node:assert/strict';
import { createGestureMapper, createGestureSession, classifyHand, createLandmarkSmoother, indexTipNDC } from '../src/gestures.mjs';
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

// Synthetic 21-landmark hand: wrist at origin, finger tips along +y by `lengths`.
function hand({ lengths = [2, 2, 2, 2], thumbTip = null, indexTip = null } = {}) {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  pts[0] = { x: .5, y: .9, z: 0 };
  pts[9] = { x: .5, y: .5, z: 0 }; // scale = 0.4
  const tips = [8, 12, 16, 20], pips = [6, 10, 14, 18];
  lengths.forEach((len, i) => {
    const x = .42 + i * .06;
    pts[pips[i]] = { x, y: .62, z: 0 };
    pts[tips[i]] = { x, y: .62 - len * .12, z: 0 };
  });
  pts[4] = thumbTip ?? { x: .18, y: .72, z: 0 };
  if (indexTip) pts[8] = indexTip;
  return pts;
}
const pinchHand = () => hand({ thumbTip: { x: .48, y: .3, z: 0 }, indexTip: { x: .5, y: .31, z: 0 } });

test('classifies point, open, pinch and missing hands', () => {
  assert.equal(classifyHand(hand({ lengths: [2, .4, .4, .4] })), 'point');
  assert.equal(classifyHand(hand({ lengths: [2, 2, 2, 2] })), 'open');
  assert.equal(classifyHand(pinchHand()), 'pinch');
  assert.equal(classifyHand(null), 'none');
  assert.equal(classifyHand(hand({ lengths: [.4, .4, .4, .4] })), 'other');
});
test('index tip converts to NDC with y flipped', () => {
  assert.deepEqual(indexTipNDC(hand({ indexTip: { x: .75, y: .25, z: 0 } })), [.5, .5]);
  assert.deepEqual(indexTipNDC(hand({ indexTip: { x: 0, y: 1, z: 0 } })), [-1, -1]);
  assert.equal(indexTipNDC(null), null);
});
test('smoothing dampens jumps and resets on tracking loss', () => {
  const smooth = createLandmarkSmoother(.5);
  const a = hand(), b = hand({ indexTip: { x: 1, y: 0, z: 0 } });
  smooth(a);
  assert.ok(Math.abs(smooth(b)[8].x - a[8].x) < Math.abs(b[8].x - a[8].x));
  assert.equal(smooth(null), null);
  assert.deepEqual(smooth(b)[8], b[8]);
});
test('session: dwell selects, pinch previews, loss cancels, open debounces', () => {
  let t = 0;
  const feed = createGestureSession({ now: () => t, dwellMs: 400, openDebounceMs: 300 });
  const point = hand({ lengths: [2, .4, .4, .4] });
  assert.equal(feed(point).type, 'point');
  t = 399; assert.equal(feed(point).type, 'point');
  t = 400; assert.equal(feed(point).type, 'select-candidate');
  assert.equal(feed(pinchHand()).type, 'pinch-start');
  assert.equal(feed(pinchHand()).type, 'pinch-move');
  assert.equal(feed(null).type, 'tracking-lost');
  assert.equal(feed(hand({ lengths: [2, 2, 2, 2] })).type, 'open-hand');
  assert.equal(feed(hand({ lengths: [2, 2, 2, 2] })), null); // debounced
  t += 300; assert.equal(feed(hand({ lengths: [2, 2, 2, 2] })).type, 'open-hand');
});
