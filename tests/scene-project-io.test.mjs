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
