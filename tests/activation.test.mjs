import test from 'node:test';
import assert from 'node:assert/strict';
import { createDoublePressDetector } from '../src/activation.mjs';

test('accepts a deliberate double press inside the timing window', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1250), true);
});

test('a single press does not activate', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
});

test('a slow second press begins a new pair', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1500), false);
  assert.equal(detector.press(1750), true);
});

test('rapid switch bounce cannot count as a second press', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1010), false);
  assert.equal(detector.press(1250), true);
});

test('a completed pair resets and cannot retrigger on a third press', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1250), true);
  assert.equal(detector.press(1400), false);
});

test('rejects invalid timing configuration and timestamps', () => {
  assert.throws(() => createDoublePressDetector({ minIntervalMs: 500, maxIntervalMs: 400 }));
  assert.throws(() => createDoublePressDetector().press(NaN));
});

test('bounce after an accepted pair cannot prime a later single press', () => {
  const detector = createDoublePressDetector();
  assert.equal(detector.press(1000), false);
  assert.equal(detector.press(1250), true);
  assert.equal(detector.press(1260), false);
  assert.equal(detector.press(1600), false);
});
