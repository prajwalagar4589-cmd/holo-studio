import test from 'node:test';
import assert from 'node:assert/strict';
import { imageDraftPartsToSceneUnits } from '../src/imageDraftAdapter.mjs';

const parts = [{ id: 'housing', size: [40, 20, 12], position: [10, -20, 0], color: '#336699' }];

test('converts calibrated millimetre geometry into scene metres', () => {
  const result = imageDraftPartsToSceneUnits({ unitSystem: 'mm', parts });
  assert.deepEqual(result[0].size, [0.04, 0.02, 0.012]);
  assert.deepEqual(result[0].position, [0.01, -0.02, 0]);
  assert.deepEqual(parts[0].size, [40, 20, 12], 'Adapter must not mutate the model response');
});

test('keeps uncalibrated relative geometry unchanged', () => {
  assert.deepEqual(imageDraftPartsToSceneUnits({ unitSystem: 'unspecified', parts }), parts);
});

test('rejects missing image draft geometry', () => {
  assert.throws(() => imageDraftPartsToSceneUnits({ unitSystem: 'mm', parts: [] }), /at least one validated part/);
});
