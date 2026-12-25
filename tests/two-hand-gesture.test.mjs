import test from 'node:test';
import assert from 'node:assert/strict';
import { createTwoHandScaleSession } from '../src/gestures.mjs';

function makeHand(centerX, pinch = true) {
  const hand = Array.from({ length: 21 }, () => ({ x: centerX, y: 0.5, z: 0 }));
  hand[0] = { x: centerX, y: 0.5, z: 0 };
  hand[9] = { x: centerX, y: 0.4, z: 0 };
  hand[4] = { x: centerX + (pinch ? 0.01 : 0.2), y: 0.5, z: 0 };
  hand[8] = { x: centerX, y: 0.5, z: 0 };
  return hand;
}

test('two-hand pinch starts scale and moving apart increases factor', () => {
  const session = createTwoHandScaleSession();
  assert.equal(session([makeHand(0.3), makeHand(0.7)]).type, 'scale-start');
  const event = session([makeHand(0.2), makeHand(0.8)]);
  assert.equal(event.type, 'scale-change');
  assert.ok(Math.abs(event.factor - 1.5) < 1e-9);
});

test('moving two pinched hands together decreases scale and release ends gesture', () => {
  const session = createTwoHandScaleSession();
  session([makeHand(0.2), makeHand(0.8)]);
  const change = session([makeHand(0.35), makeHand(0.65)]);
  assert.ok(change.factor < 1);
  const end = session([makeHand(0.35, false), makeHand(0.65)]);
  assert.equal(end.type, 'scale-end');
  assert.equal(end.factor, change.factor);
});

test('one hand alone cannot start two-hand scale', () => {
  const session = createTwoHandScaleSession();
  assert.equal(session([makeHand(0.3), null]), null);
  assert.equal(session([makeHand(0.3)]), null);
});

test('two-hand scale factor is clamped and reset clears active state', () => {
  const session = createTwoHandScaleSession();
  session([makeHand(0.45), makeHand(0.55)]);
  const large = session([makeHand(0.05), makeHand(0.95)]);
  assert.equal(large.factor, 4);
  session.reset();
  assert.equal(session([makeHand(0.3), makeHand(0.7)]).type, 'scale-start');
});

test('single-hand gestures remain suppressed until both hands release after scaling', () => {
  const session = createTwoHandScaleSession();
  session([makeHand(0.2), makeHand(0.8)]);
  assert.equal(session([makeHand(0.2, false), makeHand(0.8)]).type, 'scale-end');
  assert.equal(session([makeHand(0.2, false), makeHand(0.8)]).type, 'scale-wait-release');
  assert.equal(session([makeHand(0.2, false), makeHand(0.8, false)]).type, 'scale-ready');
  assert.equal(session([makeHand(0.2), null]), null);
});

test('invalid landmark coordinates cannot start or corrupt a scale gesture', () => {
  const session = createTwoHandScaleSession();
  const invalid = makeHand(0.3);
  invalid[4].x = Number.NaN;
  assert.equal(session([invalid, makeHand(0.7)]), null);
  session([makeHand(0.3), makeHand(0.7)]);
  const badMove = makeHand(0.2);
  badMove[0].x = Number.NaN;
  const end = session([badMove, makeHand(0.8)]);
  assert.equal(end.type, 'scale-end');
  assert.equal(end.factor, 1);
});


test('two-hand scale rejects invalid configuration before creating a session', () => {
  assert.throws(() => createTwoHandScaleSession({ pinchRatioThreshold: 0 }), /Pinch ratio threshold/);
  assert.throws(() => createTwoHandScaleSession({ pinchRatioThreshold: 1.1 }), /Pinch ratio threshold/);
  assert.throws(() => createTwoHandScaleSession({ pinchRatioThreshold: Number.NaN }), /Pinch ratio threshold/);
  assert.throws(() => createTwoHandScaleSession({ minHandDistance: 0 }), /Minimum hand distance/);
  assert.throws(() => createTwoHandScaleSession({ minHandDistance: Number.POSITIVE_INFINITY }), /Minimum hand distance/);
  assert.throws(() => createTwoHandScaleSession({ minScaleFactor: 0 }), /Scale factor bounds/);
  assert.throws(() => createTwoHandScaleSession({ minScaleFactor: 2, maxScaleFactor: 1 }), /Scale factor bounds/);
  assert.throws(() => createTwoHandScaleSession({ maxScaleFactor: Number.NaN }), /Scale factor bounds/);
});

test('two-hand scale accepts valid custom bounds and applies them', () => {
  const session = createTwoHandScaleSession({ minScaleFactor: 0.5, maxScaleFactor: 2 });
  session([makeHand(0.45), makeHand(0.55)]);
  const expanded = session([makeHand(0.05), makeHand(0.95)]);
  assert.equal(expanded.factor, 2);
  const contracted = session([makeHand(0.48), makeHand(0.52)]);
  assert.equal(contracted.factor, 0.5);
});
