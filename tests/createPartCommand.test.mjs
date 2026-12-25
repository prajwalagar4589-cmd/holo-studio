import test from 'node:test';
import assert from 'node:assert/strict';
import { pen } from '../src/scene.mjs';
import { convertLegacyPartsToScene } from '../src/domain/scene/convertLegacyParts.mjs';
import { applySceneCommand } from '../src/domain/scene/commands.mjs';

function baseScene() {
  return convertLegacyPartsToScene(pen, 'part-create-test-scene');
}

function createPart(overrides = {}) {
  return {
    type: 'entity.createPart',
    entityId: 'manual-spacer',
    name: 'Manual spacer',
    shape: 'box',
    size: [0.04, 0.02, 0.012],
    position: [0.2, 0.1, 0],
    color: '#4fc3e8',
    material: 'ABS',
    parentId: 'legacy-assembly-root',
    ...overrides
  };
}

test('creates a user-entered primitive part under an assembly as an undoable scene revision', () => {
  const scene = baseScene();
  const originalEntityCount = scene.entities.length;
  const originalMaterialCount = scene.materials.length;
  const next = applySceneCommand(scene, createPart());
  const part = next.entities.find(entity => entity.id === 'manual-spacer');
  assert.equal(part.kind, 'part');
  assert.equal(part.name, 'Manual spacer');
  assert.equal(part.parentId, 'legacy-assembly-root');
  assert.deepEqual(part.attributes.legacySize, [0.04, 0.02, 0.012]);
  assert.equal(part.attributes.shape, 'box');
  assert.equal(part.attributeEvidence.legacySize.status, 'observed');
  assert.equal(next.entities.length, originalEntityCount + 1);
  assert.equal(next.materials.length, originalMaterialCount + 1);
  assert.ok(next.relationships.some(item => item.kind === 'contains' && item.from === 'legacy-assembly-root' && item.to === part.id));
  assert.equal(scene.entities.length, originalEntityCount, 'Command must not mutate the original scene');
});

test('reuses an existing visual material when the color already exists', () => {
  const scene = baseScene();
  const materialCount = scene.materials.length;
  const next = applySceneCommand(scene, createPart({ color: '#246b9c' }));
  assert.equal(next.materials.length, materialCount);
  const part = next.entities.find(entity => entity.id === 'manual-spacer');
  assert.equal(part.materialRefs[0], scene.materials.find(item => item.baseColor === '#246b9c').id);
});

test('supports top-level parts without a parent relationship', () => {
  const next = applySceneCommand(baseScene(), createPart({ parentId: null }));
  const part = next.entities.find(entity => entity.id === 'manual-spacer');
  assert.equal(part.parentId, undefined);
  assert.equal(next.relationships.some(item => item.kind === 'contains' && item.to === part.id), false);
});

test('rejects invalid primitive dimensions, positions, colors and materials', () => {
  const invalidCommands = [
    createPart({ size: [0.04, 0, 0.012] }),
    createPart({ size: [0.04, 0.02, Number.NaN] }),
    createPart({ shape: 'cylinder', size: [0.04, 0.02, 0.012] }),
    createPart({ shape: 'sphere', size: [0.04, 0.02, 0.04] }),
    createPart({ position: [0, Infinity, 0] }),
    createPart({ color: 'blue' }),
    createPart({ material: 'Unobtanium' })
  ];
  for (const command of invalidCommands) {
    assert.throws(() => applySceneCommand(baseScene(), command));
  }
});

test('requires a valid assembly parent and unique entity ID', () => {
  assert.throws(() => applySceneCommand(baseScene(), createPart({ parentId: 'missing-assembly' })), /Unknown parent assembly/);
  assert.throws(() => applySceneCommand(baseScene(), createPart({ parentId: 'legacy-part-0-body' })), /Parent must be an assembly/);
  assert.throws(() => applySceneCommand(baseScene(), createPart({ entityId: 'legacy-part-0-body' })), /duplicate ID/);
});

test('deletes an unlinked component and prunes an unused material', () => {
  const created = applySceneCommand(baseScene(), createPart());
  const materialId = created.entities.find(entity => entity.id === 'manual-spacer').materialRefs[0];
  const next = applySceneCommand(created, { type: 'entity.deletePart', entityId: 'manual-spacer' });
  assert.equal(next.entities.some(entity => entity.id === 'manual-spacer'), false);
  assert.equal(next.relationships.some(item => item.kind === 'contains' && item.to === 'manual-spacer'), false);
  assert.equal(next.materials.some(item => item.id === materialId), false);
  assert.equal(created.entities.some(entity => entity.id === 'manual-spacer'), true, 'Delete must not mutate the previous scene');
});

test('blocks component deletion while linked inspection notes remain', () => {
  const created = applySceneCommand(baseScene(), createPart());
  const annotated = applySceneCommand(created, {
    type: 'annotation.create',
    annotationId: 'manual-spacer-note',
    targetEntityId: 'manual-spacer',
    text: 'Check the spacer fit',
    severity: 'warning',
    createdAt: '2026-12-25T00:00:00.000Z'
  });
  assert.throws(() => applySceneCommand(annotated, { type: 'entity.deletePart', entityId: 'manual-spacer' }), /linked annotations or evidence/);
});
