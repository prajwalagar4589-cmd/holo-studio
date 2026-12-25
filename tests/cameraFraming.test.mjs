import test from 'node:test';
import assert from 'node:assert/strict';
import { getCameraFramingStatus } from '../src/cameraFraming.mjs';

function hand({ x = 0.5, y = 0.5, span = 0.2 } = {}) {
  return Array.from({ length: 21 }, (_, index) => ({
    x: x + (index % 3 - 1) * span / 2,
    y: y + (Math.floor(index / 3) % 3 - 1) * span / 2,
    z: 0
  }));
}

test('reports no visible hands without treating standby as an error', () => {
  assert.equal(getCameraFramingStatus([null, null]).state, 'none');
});

test('accepts one or two hands safely framed in view', () => {
  assert.equal(getCameraFramingStatus([hand()]).state, 'good');
  const result = getCameraFramingStatus([hand({ x: 0.35 }), hand({ x: 0.68 })]);
  assert.equal(result.state, 'good');
  assert.equal(result.handCount, 2);
});

test('warns when hands approach or cross the camera frame edge', () => {
  assert.equal(getCameraFramingStatus([hand({ x: 0.08 })]).state, 'edge');
  assert.equal(getCameraFramingStatus([hand({ x: 0.5, y: 0.96 })]).state, 'edge');
});

test('warns when detected hands occupy too little of the frame', () => {
  assert.equal(getCameraFramingStatus([hand({ span: 0.025 })]).state, 'small');
});

test('ignores malformed hand arrays and rejects invalid configuration', () => {
  assert.equal(getCameraFramingStatus([[{ x: NaN, y: 0 }]]).state, 'none');
  assert.throws(() => getCameraFramingStatus([], { margin: 0.5 }), /Invalid/);
});
