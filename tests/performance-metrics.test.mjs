import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameMetrics } from '../src/performance/frameMetrics.mjs';

test('first timestamp establishes baseline without inventing a frame', () => {
  const meter = createFrameMetrics();
  assert.equal(meter.record(100).samples, 0);
  assert.equal(meter.record(116.667).samples, 1);
});

test('reports mean FPS and frame-time percentiles', () => {
  const meter = createFrameMetrics();
  [0, 10, 20, 40, 60].forEach((time) => meter.record(time));
  const result = meter.snapshot();
  assert.equal(result.samples, 4);
  assert.equal(result.meanFrameTimeMs, 15);
  assert.equal(result.p50FrameTimeMs, 10);
  assert.equal(result.p95FrameTimeMs, 20);
  assert.ok(Math.abs(result.fps - 1000 / 15) < 1e-9);
});

test('keeps only the configured rolling sample count', () => {
  const meter = createFrameMetrics({ sampleLimit: 3 });
  [0, 10, 20, 30, 40, 50].forEach((time) => meter.record(time));
  assert.equal(meter.snapshot().samples, 3);
  assert.equal(meter.snapshot().meanFrameTimeMs, 10);
});

test('rejects invalid and non-monotonic timestamps', () => {
  const meter = createFrameMetrics();
  assert.throws(() => meter.record(NaN), /finite/);
  meter.record(10);
  assert.throws(() => meter.record(10), /strictly increasing/);
});

test('reset clears samples and timestamp baseline', () => {
  const meter = createFrameMetrics();
  meter.record(10);
  meter.record(30);
  meter.reset();
  assert.equal(meter.snapshot().samples, 0);
  assert.equal(meter.record(5).samples, 0);
});
