import test from 'node:test';
import assert from 'node:assert/strict';
import { pen } from '../src/scene.mjs';
import { convertLegacyPartsToScene } from '../src/domain/scene/convertLegacyParts.mjs';
import { parseSceneDocument, serializeSceneDocument } from '../src/domain/scene/projectIO.mjs';

const scene = convertLegacyPartsToScene(pen);

test('canonical scene document round-trips without changing the scene', () => {
  const encoded = serializeSceneDocument(scene);
  assert.deepEqual(parseSceneDocument(encoded), scene);
});

test('rejects malformed JSON and unsupported document versions', () => {
  assert.throws(() => parseSceneDocument('{'));
  assert.throws(() => parseSceneDocument(JSON.stringify({ format: 'holo-studio-scene', version: 2, scene })));
});

test('rejects invalid scene payloads and oversized documents', () => {
  assert.throws(() => parseSceneDocument(JSON.stringify({ format: 'holo-studio-scene', version: 1, scene: { ...scene, entities: [] } })));
  assert.throws(() => parseSceneDocument(' '.repeat(10 * 1024 * 1024 + 1)));
});

test('canonical conversion preserves AI material and scale metadata', () => {
  const converted = convertLegacyPartsToScene([
    { id: 'spring', size: [1, 4, 1], position: [0, 0, 0], color: '#aabbcc', material: 'Brass', scale: [1, 2, 1] }
  ], 'conversion-metadata-test');
  const part = converted.entities.find(entity => entity.kind === 'part');
  assert.equal(part.attributes.material, 'Brass');
  assert.deepEqual(part.transform.scale, [1, 2, 1]);
});
