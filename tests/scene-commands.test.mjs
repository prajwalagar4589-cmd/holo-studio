import test from 'node:test';
import assert from 'node:assert/strict';
import { validateScene } from '../src/domain/scene/validateScene.mjs';
import { applySceneCommand } from '../src/domain/scene/commands.mjs';
import { readFileSync } from 'node:fs';

const scene = JSON.parse(readFileSync(new URL('./fixtures/scene-pen.valid.json', import.meta.url), 'utf8'));

test('translation command returns a validated new scene without mutating source', () => {
  const before = structuredClone(scene);
  const next = applySceneCommand(scene, { type: 'entity.translate', entityId: 'pen-body', delta: [0.25, 0, 0] });
  assert.deepEqual(scene, before);
  assert.deepEqual(next.entities.find((entity) => entity.id === 'pen-body').transform.translation, [0.25, 0, 0]);
  assert.equal(validateScene(next), next);
});

test('rejects unknown entities, malformed deltas and unknown commands', () => {
  assert.throws(() => applySceneCommand(scene, { type: 'entity.translate', entityId: 'missing', delta: [1, 0, 0] }), /Unknown entity/);
  assert.throws(() => applySceneCommand(scene, { type: 'entity.translate', entityId: 'pen-body', delta: [1, 0] }), /three finite numbers/);
  assert.throws(() => applySceneCommand(scene, { type: 'run-script', source: 'bad' }), /Unsupported scene command/);
});


test('rotation and scaling commands preserve valid transforms without mutating source', () => {
  const before = structuredClone(scene);
  const rotated = applySceneCommand(scene, {
    type: 'entity.rotate',
    entityId: 'pen-body',
    rotationDelta: [0, 0, Math.SQRT1_2, Math.SQRT1_2]
  });
  const scaled = applySceneCommand(rotated, {
    type: 'entity.scale',
    entityId: 'pen-body',
    factors: [2, 1, 0.5]
  });
  const entity = scaled.entities.find((item) => item.id === 'pen-body');
  assert.ok(Math.abs(Math.hypot(...entity.transform.rotation) - 1) < 1e-10);
  assert.deepEqual(entity.transform.scale, [2, 1, 0.5]);
  assert.deepEqual(scene, before);
});

test('rejects non-normalized rotations and non-positive scale factors', () => {
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.rotate', entityId: 'pen-body', rotationDelta: [0, 0, 0, 2]
  }), /normalized quaternion/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.scale', entityId: 'pen-body', factors: [1, 0, 1]
  }), /positive finite numbers/);
});

import { Matrix4, Quaternion, Vector3 } from 'three';

function worldMatrixFor(sceneValue, entityId) {
  const byId = new Map(sceneValue.entities.map(entity => [entity.id, entity]));
  const chain = [];
  let entity = byId.get(entityId);
  while (entity) {
    chain.push(entity);
    entity = entity.parentId ? byId.get(entity.parentId) : null;
  }
  const world = new Matrix4();
  for (const item of chain.reverse()) {
    world.multiply(new Matrix4().compose(
      new Vector3(...item.transform.translation),
      new Quaternion(...item.transform.rotation),
      new Vector3(...item.transform.scale)
    ));
  }
  return world;
}

function subassembly(id, parentId, transform = {}) {
  return {
    id, kind: 'assembly', name: id, ...(parentId ? { parentId } : {}),
    transform: {
      translation: transform.translation ?? [0, 0, 0],
      rotation: transform.rotation ?? [0, 0, 0, 1],
      scale: transform.scale ?? [1, 1, 1]
    },
    attributes: {}
  };
}

test('reparenting preserves the complete world transform and returns an immutable revision', () => {
  const source = structuredClone(scene);
  source.entities.find(entity => entity.id === 'pen-assembly').transform = {
    translation: [1, 2, 0],
    rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2],
    scale: [2, 2, 2]
  };
  source.entities.push(subassembly('pen-subassembly', 'pen-assembly', { translation: [1, 0, 0] }));
  const before = worldMatrixFor(source, 'pen-body');
  const next = applySceneCommand(source, { type: 'entity.reparent', entityId: 'pen-body', parentId: 'pen-subassembly' });
  const after = worldMatrixFor(next, 'pen-body');
  assert.equal(next.entities.find(entity => entity.id === 'pen-body').parentId, 'pen-subassembly');
  assert.equal(next.relationships.find(item => item.kind === 'contains' && item.to === 'pen-body').from, 'pen-subassembly');
  assert.ok(before.elements.every((value, index) => Math.abs(value - after.elements[index]) < 1e-8));
  assert.equal(source.entities.find(entity => entity.id === 'pen-body').parentId, 'pen-assembly');
});

test('detaching an entity to the scene root preserves its world transform', () => {
  const before = worldMatrixFor(scene, 'pen-body');
  const next = applySceneCommand(scene, { type: 'entity.reparent', entityId: 'pen-body', parentId: null });
  const moved = next.entities.find(entity => entity.id === 'pen-body');
  assert.equal(Object.hasOwn(moved, 'parentId'), false);
  assert.equal(next.relationships.some(item => item.kind === 'contains' && item.to === 'pen-body'), false);
  assert.ok(before.elements.every((value, index) => Math.abs(value - worldMatrixFor(next, 'pen-body').elements[index]) < 1e-8));
});

test('reparenting rejects missing, non-assembly and cyclic parents', () => {
  assert.throws(() => applySceneCommand(scene, { type: 'entity.reparent', entityId: 'pen-body', parentId: 'missing' }), /Unknown target assembly/);
  assert.throws(() => applySceneCommand(scene, { type: 'entity.reparent', entityId: 'pen-refill', parentId: 'pen-body' }), /must be an assembly/);
  const nested = structuredClone(scene);
  nested.entities.push(subassembly('pen-subassembly', 'pen-assembly'));
  assert.throws(() => applySceneCommand(nested, { type: 'entity.reparent', entityId: 'pen-assembly', parentId: 'pen-subassembly' }), /descendant/);
  assert.throws(() => applySceneCommand(scene, { type: 'entity.reparent', entityId: 'pen-body' }), /parentId is required/);
});

test('reparenting rejects transforms that would require shear', () => {
  const transformed = structuredClone(scene);
  transformed.entities.push(subassembly('rotated-nonuniform-parent', null, {
    rotation: [0, 0, Math.sin(Math.PI / 8), Math.cos(Math.PI / 8)],
    scale: [2, 1, 1]
  }));
  assert.throws(() => applySceneCommand(transformed, {
    type: 'entity.reparent', entityId: 'pen-body', parentId: 'rotated-nonuniform-parent'
  }), /require shear/);
});

test('reparenting a top-level part creates a unique containment relationship', () => {
  const source = structuredClone(scene);
  source.entities.push(subassembly('pen-subassembly', 'pen-assembly'));
  source.relationships.push({ id: 'rel-assembly-subassembly', kind: 'contains', from: 'pen-assembly', to: 'pen-subassembly' });
  const body = source.entities.find(entity => entity.id === 'pen-body');
  delete body.parentId;
  source.relationships = source.relationships.filter(item => item.to !== 'pen-body');
  const next = applySceneCommand(source, {
    type: 'entity.reparent', entityId: 'pen-body', parentId: 'pen-subassembly'
  });
  const relation = next.relationships.find(item => item.kind === 'contains' && item.to === 'pen-body');
  assert.equal(relation.from, 'pen-subassembly');
  assert.ok(relation.id);
  assert.equal(next.relationships.filter(item => item.kind === 'contains' && item.to === 'pen-body').length, 1);
});
