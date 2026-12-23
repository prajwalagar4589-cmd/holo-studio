import test from 'node:test';
import assert from 'node:assert/strict';
import { createDoublePressDetector, toggleActivationMode } from '../src/activation.mjs';

test('double press is accepted within the configured interval', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1300), true);
});

test('single press does not activate', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
});

test('presses outside the interval start a new pair', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1500), false);
  assert.equal(detector.press(1800), true);
});

test('rapid electrical bounce is ignored as a second press', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1020), false);
  assert.equal(detector.press(1300), true);
});

test('accepted pairs reset so a third press cannot retrigger', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1200), true);
  assert.equal(detector.press(1400), false);
});

test('activation mode toggles only between standby and active', () => {
  assert.equal(toggleActivationMode('standby'), 'active');
  assert.equal(toggleActivationMode('active'), 'standby');
  assert.throws(() => toggleActivationMode('online'));
});
