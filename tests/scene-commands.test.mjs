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


function sceneWithSubassembly() {
  const next = structuredClone(scene);
  next.entities.push({
    id: 'pen-subassembly',
    kind: 'assembly',
    name: 'Grip module',
    parentId: 'pen-assembly',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
    attributes: {}
  });
  next.relationships.push({
    id: 'rel-assembly-subassembly',
    kind: 'contains',
    from: 'pen-assembly',
    to: 'pen-subassembly'
  });
  return validateScene(next);
}

test('reparent command moves a part and keeps contains relationship in sync', () => {
  const source = sceneWithSubassembly();
  const before = structuredClone(source);
  const next = applySceneCommand(source, {
    type: 'entity.reparent',
    entityId: 'pen-body',
    parentId: 'pen-subassembly'
  });
  const body = next.entities.find((entity) => entity.id === 'pen-body');
  const relation = next.relationships.find((item) => item.kind === 'contains' && item.to === 'pen-body');
  assert.equal(body.parentId, 'pen-subassembly');
  assert.equal(relation.from, 'pen-subassembly');
  assert.deepEqual(source, before);
  assert.equal(validateScene(next), next);
});

test('reparent command can detach an entity to top level and removes stale containment', () => {
  const next = applySceneCommand(scene, {
    type: 'entity.reparent',
    entityId: 'pen-body',
    parentId: null
  });
  assert.equal(next.entities.find((entity) => entity.id === 'pen-body').parentId, undefined);
  assert.equal(next.relationships.some((item) => item.kind === 'contains' && item.to === 'pen-body'), false);
});

test('reparent command rejects missing/non-assembly parents and malformed IDs', () => {
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.reparent', entityId: 'pen-body', parentId: 'missing'
  }), /Unknown parent assembly/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.reparent', entityId: 'pen-body', parentId: 'pen-refill'
  }), /Parent must be an assembly/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.reparent', entityId: 'pen-body', parentId: 42
  }), /parentId must be an assembly ID or null/);
});

test('reparent command rejects cyclic assembly hierarchies', () => {
  const nested = sceneWithSubassembly();
  assert.throws(() => applySceneCommand(nested, {
    type: 'entity.reparent',
    entityId: 'pen-assembly',
    parentId: 'pen-subassembly'
  }), /parent hierarchy contains a cycle/);
});


test('assembly.create creates a nested subassembly with a synchronized contains relationship', () => {
  const next = applySceneCommand(scene, {
    type: 'assembly.create',
    entityId: 'pen-grip-module',
    name: 'Grip module',
    parentId: 'pen-assembly'
  });
  const assembly = next.entities.find((entity) => entity.id === 'pen-grip-module');
  const relation = next.relationships.find((item) => item.kind === 'contains' && item.to === 'pen-grip-module');
  assert.equal(assembly.kind, 'assembly');
  assert.equal(assembly.parentId, 'pen-assembly');
  assert.equal(assembly.transform.rotation[3], 1);
  assert.equal(relation.from, 'pen-assembly');
  assert.equal(validateScene(next), next);
  assert.equal(scene.entities.some((entity) => entity.id === 'pen-grip-module'), false);
});

test('assembly.create supports top-level assemblies and rejects invalid names or parents', () => {
  const topLevel = applySceneCommand(scene, {
    type: 'assembly.create', entityId: 'top-level-module', name: 'Module', parentId: null
  });
  assert.equal(topLevel.entities.find((entity) => entity.id === 'top-level-module').parentId, undefined);
  assert.equal(topLevel.relationships.some((item) => item.to === 'top-level-module'), false);
  assert.throws(() => applySceneCommand(scene, {
    type: 'assembly.create', entityId: 'bad-name', name: '  ', parentId: null
  }), /name must be a non-empty string/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'assembly.create', entityId: 'bad-parent', name: 'Module', parentId: 'pen-body'
  }), /Parent must be an assembly/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'assembly.create', entityId: 'pen-body', name: 'Duplicate', parentId: null
  }), /duplicate ID/);
});


test('assembly.delete removes an empty assembly and its containment relationship', () => {
  const withEmpty = applySceneCommand(scene, {
    type: 'assembly.create', entityId: 'empty-module', name: 'Empty module', parentId: 'pen-assembly'
  });
  const next = applySceneCommand(withEmpty, { type: 'assembly.delete', entityId: 'empty-module' });
  assert.equal(next.entities.some((entity) => entity.id === 'empty-module'), false);
  assert.equal(next.relationships.some((item) => item.from === 'empty-module' || item.to === 'empty-module'), false);
  assert.equal(validateScene(next), next);
});

test('assembly.delete rejects non-empty, non-assembly and unknown targets', () => {
  assert.throws(() => applySceneCommand(scene, {
    type: 'assembly.delete', entityId: 'pen-assembly'
  }), /non-empty assembly/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'assembly.delete', entityId: 'pen-body'
  }), /Only assembly entities/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'assembly.delete', entityId: 'missing'
  }), /Unknown entity/);
});

test('assembly.delete preserves assemblies with non-containment relationships', () => {
  const withEmpty = applySceneCommand(scene, {
    type: 'assembly.create', entityId: 'linked-module', name: 'Linked module', parentId: null
  });
  withEmpty.relationships.push({
    id: 'rel-module-body-reference',
    kind: 'references',
    from: 'linked-module',
    to: 'pen-body'
  });
  validateScene(withEmpty);
  assert.throws(() => applySceneCommand(withEmpty, {
    type: 'assembly.delete', entityId: 'linked-module'
  }), /non-containment relationships/);
});


test('entity.updatePartMetadata writes part number, physical material and user evidence immutably', () => {
  const source = structuredClone(scene);
  const before = structuredClone(source);
  const next = applySceneCommand(source, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: 'PN-1001',
    material: 'ABS',
    evidenceStatus: 'observed'
  });
  const body = next.entities.find((entity) => entity.id === 'pen-body');
  assert.equal(body.attributes.partNumber, 'PN-1001');
  assert.equal(body.attributes.material, 'ABS');
  assert.equal(body.attributeEvidence.partNumber.status, 'observed');
  assert.equal(body.attributeEvidence.material.status, 'observed');
  assert.deepEqual(source, before);
  assert.equal(validateScene(next), next);
});

test('entity.updatePartMetadata clears optional part number and physical material metadata', () => {
  const withMetadata = applySceneCommand(scene, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: 'PN-1001',
    material: 'ABS'
  });
  const cleared = applySceneCommand(withMetadata, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: null,
    material: null
  });
  const body = cleared.entities.find((entity) => entity.id === 'pen-body');
  assert.equal(body.attributes.partNumber, undefined);
  assert.equal(body.attributes.material, undefined);
  assert.equal(body.attributeEvidence?.partNumber, undefined);
  assert.equal(body.attributeEvidence?.material, undefined);
});

test('entity.updatePartMetadata rejects invalid targets, values and evidence states', () => {
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-assembly', partNumber: 'A', material: null
  }), /only on part or fastener/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body', partNumber: 123, material: null
  }), /partNumber must be a string or null/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body', partNumber: 'A', material: 12
  }), /material must be a string or null/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body', partNumber: 'A', material: null, evidenceStatus: 'fabricated'
  }), /Unsupported metadata evidence status/);
});


test('measured BOM metadata requires a valid evidence source asset', () => {
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: 'PN-1001',
    material: 'ABS',
    evidenceStatus: 'measured'
  }), /requires at least one evidence source asset/);
  const withEvidence = structuredClone(scene);
  withEvidence.assets.push({
    id: 'supplier-spec',
    kind: 'source_document',
    uri: 'local://supplier-spec.pdf',
    mediaType: 'application/pdf'
  });
  const next = applySceneCommand(withEvidence, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: 'PN-1001',
    material: 'ABS',
    evidenceStatus: 'measured',
    sourceRefs: ['supplier-spec']
  });
  assert.deepEqual(next.entities.find((entity) => entity.id === 'pen-body').attributeEvidence.partNumber.sourceRefs, ['supplier-spec']);
});
