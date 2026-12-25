import test from 'node:test';
import assert from 'node:assert/strict';
import { pen } from '../src/scene.mjs';
import { convertLegacyPartsToScene } from '../src/domain/scene/convertLegacyParts.mjs';

test('converts legacy pen parts into a valid canonical assembly scene', () => {
  const scene = convertLegacyPartsToScene(pen);
  assert.equal(scene.schemaVersion, '0.1.0');
  assert.equal(scene.entities.length, pen.length + 1);
  assert.equal(scene.relationships.length, pen.length);
  assert.equal(scene.materials.length, new Set(pen.map((part) => part.color)).size);
  assert.equal(scene.entities[1].parentId, 'legacy-assembly-root');
  assert.equal(scene.entities[1].attributeEvidence.legacySize.status, 'ai_suggested');
});

test('does not mutate the legacy source array', () => {
  const before = structuredClone(pen);
  convertLegacyPartsToScene(pen);
  assert.deepEqual(pen, before);
});

test('rejects invalid legacy parts before conversion', () => {
  const bad = structuredClone(pen);
  bad[0].position[1] = Infinity;
  assert.throws(() => convertLegacyPartsToScene(bad), /Invalid vector/);
});

test('rejects invalid scene identifiers', () => {
  assert.throws(() => convertLegacyPartsToScene(pen, 'bad scene id'), /sceneId/);
});
