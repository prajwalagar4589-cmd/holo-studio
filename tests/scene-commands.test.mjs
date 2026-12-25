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
  }), /parentId must be/);
});

test('reparent command rejects cyclic assembly hierarchies', () => {
  const nested = sceneWithSubassembly();
  assert.throws(() => applySceneCommand(nested, {
    type: 'entity.reparent',
    entityId: 'pen-assembly',
    parentId: 'pen-subassembly'
  }), /descendant/);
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

test('reparenting preserves world position, orientation and scale across transformed assemblies', () => {
  const source = sceneWithSubassembly();
  source.entities.find(entity => entity.id === 'pen-assembly').transform = {
    translation: [1, 2, 0],
    rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2],
    scale: [2, 2, 2]
  };
  source.entities.find(entity => entity.id === 'pen-subassembly').transform.translation = [1, 0, 0];
  const before = worldMatrixFor(source, 'pen-body');
  const next = applySceneCommand(source, {
    type: 'entity.reparent', entityId: 'pen-body', parentId: 'pen-subassembly'
  });
  const after = worldMatrixFor(next, 'pen-body');
  assert.ok(before.elements.every((value, index) => Math.abs(value - after.elements[index]) < 1e-8));
});

test('detaching from a transformed parent preserves the world matrix', () => {
  const source = structuredClone(scene);
  source.entities.find(entity => entity.id === 'pen-assembly').transform = {
    translation: [3, -2, 1],
    rotation: [0, 0, Math.SQRT1_2, Math.SQRT1_2],
    scale: [1.5, 1.5, 1.5]
  };
  const before = worldMatrixFor(source, 'pen-body');
  const next = applySceneCommand(source, { type: 'entity.reparent', entityId: 'pen-body', parentId: null });
  const after = worldMatrixFor(next, 'pen-body');
  assert.ok(before.elements.every((value, index) => Math.abs(value - after.elements[index]) < 1e-8));
});

test('reparenting rejects a target transform that would require shear', () => {
  const source = structuredClone(scene);
  source.entities.push({
    id: 'rotated-nonuniform-parent', kind: 'assembly', name: 'Rotated nonuniform parent',
    transform: {
      translation: [0, 0, 0],
      rotation: [0, 0, Math.sin(Math.PI / 8), Math.cos(Math.PI / 8)],
      scale: [2, 1, 1]
    },
    attributes: {}
  });
  assert.throws(() => applySceneCommand(source, {
    type: 'entity.reparent', entityId: 'pen-body', parentId: 'rotated-nonuniform-parent'
  }), /require shear/);
});

test('reparenting a top-level part creates exactly one containment relationship', () => {
  const source = structuredClone(scene);
  delete source.entities.find(entity => entity.id === 'pen-body').parentId;
  source.relationships = source.relationships.filter(item => item.to !== 'pen-body');
  const next = applySceneCommand(source, {
    type: 'entity.reparent', entityId: 'pen-body', parentId: 'pen-assembly'
  });
  const links = next.relationships.filter(item => item.kind === 'contains' && item.to === 'pen-body');
  assert.equal(links.length, 1);
  assert.equal(links[0].from, 'pen-assembly');
});


test('entity.updatePartMetadata stores independent part-number and material evidence immutably', () => {
  const source = structuredClone(scene);
  const before = structuredClone(source);
  const next = applySceneCommand(source, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: 'PN-1001',
    material: 'ABS',
    partNumberEvidenceStatus: 'observed',
    materialEvidenceStatus: 'inferred'
  });
  const body = next.entities.find(entity => entity.id === 'pen-body');
  assert.equal(body.attributes.partNumber, 'PN-1001');
  assert.equal(body.attributes.material, 'ABS');
  assert.equal(body.attributeEvidence.partNumber.status, 'observed');
  assert.equal(body.attributeEvidence.material.status, 'inferred');
  assert.deepEqual(source, before);
  assert.equal(validateScene(next), next);
});

test('entity.updatePartMetadata clears optional fields and their evidence', () => {
  const withMetadata = applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body',
    partNumber: 'PN-1001', material: 'ABS'
  });
  const cleared = applySceneCommand(withMetadata, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body',
    partNumber: null, material: null
  });
  const body = cleared.entities.find(entity => entity.id === 'pen-body');
  assert.equal(body.attributes.partNumber, undefined);
  assert.equal(body.attributes.material, undefined);
  assert.equal(body.attributeEvidence?.partNumber, undefined);
  assert.equal(body.attributeEvidence?.material, undefined);
});

test('entity.updatePartMetadata rejects invalid targets, values and evidence', () => {
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-assembly', partNumber: 'A', material: null
  }), /can only be edited on part or fastener/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body', partNumber: 123, material: null
  }), /partNumber must be a string or null/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body', partNumber: 'A', material: 12
  }), /material must be a string or null/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body', partNumber: 'A', material: null,
    partNumberEvidenceStatus: 'fabricated'
  }), /Unsupported Part number evidence status/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body', partNumber: 'A', material: null,
    partNumberSourceRefs: ['unknown-asset']
  }), /unknown source asset/);
});

test('measured metadata requires a valid linked source for each measured field', () => {
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body',
    partNumber: 'PN-1001', material: 'ABS',
    partNumberEvidenceStatus: 'measured'
  }), /Measured Part number requires/);
  const withEvidence = structuredClone(scene);
  withEvidence.assets.push({
    id: 'supplier-spec', kind: 'source_document',
    uri: 'local://supplier-spec.pdf', mediaType: 'application/pdf'
  });
  const next = applySceneCommand(withEvidence, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body',
    partNumber: 'PN-1001', material: 'ABS',
    partNumberEvidenceStatus: 'measured',
    partNumberSourceRefs: ['supplier-spec'],
    materialEvidenceStatus: 'observed'
  });
  const body = next.entities.find(entity => entity.id === 'pen-body');
  assert.deepEqual(body.attributeEvidence.partNumber.sourceRefs, ['supplier-spec']);
  assert.equal(body.attributeEvidence.material.status, 'observed');
});


test('entity.updatePartMetadata supports fastener entities as first-class BOM components', () => {
  const source = structuredClone(scene);
  const fastener = structuredClone(source.entities.find(entity => entity.id === 'pen-body'));
  fastener.id = 'pen-fastener';
  fastener.kind = 'fastener';
  fastener.name = 'Barrel retaining clip';
  fastener.attributes = { primitive: 'torus' };
  source.entities.push(fastener);
  source.relationships.push({
    id: 'rel-assembly-fastener',
    kind: 'contains',
    from: 'pen-assembly',
    to: 'pen-fastener'
  });
  const next = applySceneCommand(source, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-fastener',
    partNumber: 'CLIP-001',
    material: 'Spring steel',
    partNumberEvidenceStatus: 'observed',
    materialEvidenceStatus: 'inferred'
  });
  const saved = next.entities.find(entity => entity.id === 'pen-fastener');
  assert.equal(saved.attributes.partNumber, 'CLIP-001');
  assert.equal(saved.attributes.material, 'Spring steel');
  assert.equal(saved.attributeEvidence.partNumber.status, 'observed');
  assert.equal(saved.attributeEvidence.material.status, 'inferred');
  assert.equal(validateScene(next), next);
});


test('asset.attachSourceDocument embeds a validated source document immutably', () => {
  const source = structuredClone(scene);
  const asset = {
    id: 'supplier-drawing',
    kind: 'source_document',
    uri: 'local-source://supplier-drawing',
    mediaType: 'application/pdf',
    sha256: 'a'.repeat(64),
    name: 'supplier drawing.pdf',
    embeddedData: { encoding: 'base64', data: 'JVBERi0xLjQ=' }
  };
  const next = applySceneCommand(source, { type: 'asset.attachSourceDocument', asset });
  assert.equal(next.assets.at(-1).id, 'supplier-drawing');
  assert.deepEqual(source.assets, scene.assets);
  assert.equal(validateScene(next), next);
  assert.throws(() => applySceneCommand(next, { type: 'asset.attachSourceDocument', asset }), /already exists/);
  assert.throws(() => applySceneCommand(source, {
    type: 'asset.attachSourceDocument',
    asset: { ...asset, embeddedData: { encoding: 'base64', data: 'not base64!' } }
  }), /embeddedData is invalid/);
});

test('scene validation rejects null embedded payloads without throwing a runtime type error', () => {
  const invalid = structuredClone(scene);
  invalid.assets.push({
    id: 'null-embedded', kind: 'source_document', uri: 'local-source://null-embedded',
    mediaType: 'application/pdf', embeddedData: null
  });
  assert.throws(() => validateScene(invalid), /embeddedData is invalid/);
});

test('asset.detachSourceDocument prevents dangling evidence references and supports undoable removal', () => {
  const source = structuredClone(scene);
  const asset = {
    id: 'supplier-sheet', kind: 'source_document', uri: 'local-source://supplier-sheet',
    mediaType: 'application/pdf', sha256: 'b'.repeat(64), name: 'supplier sheet.pdf'
  };
  source.assets.push(asset);
  const linked = applySceneCommand(source, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body',
    partNumber: 'PN-1002', material: 'ABS',
    partNumberEvidenceStatus: 'measured', partNumberSourceRefs: [asset.id]
  });
  assert.throws(() => applySceneCommand(linked, {
    type: 'asset.detachSourceDocument', assetId: asset.id
  }), /Cannot remove a source document while it is linked/);
  const unlinked = applySceneCommand(linked, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body',
    partNumber: 'PN-1002', material: 'ABS',
    partNumberEvidenceStatus: 'observed', partNumberSourceRefs: []
  });
  const removed = applySceneCommand(unlinked, {
    type: 'asset.detachSourceDocument', assetId: asset.id
  });
  assert.equal(removed.assets.some(item => item.id === asset.id), false);
  assert.equal(source.assets.some(item => item.id === asset.id), true);
  assert.throws(() => applySceneCommand(removed, {
    type: 'asset.detachSourceDocument', assetId: asset.id
  }), /Unknown source document asset/);
});

test('scene validation enforces per-document and total embedded source byte limits', () => {
  const makeAsset = (id, data) => ({
    id, kind: 'source_document', uri: `local-source://${id}`, mediaType: 'application/pdf',
    embeddedData: { encoding: 'base64', data }
  });
  const oversizedDocument = structuredClone(scene);
  oversizedDocument.assets.push(makeAsset('too-large', 'A'.repeat(2796204)));
  assert.throws(() => validateScene(oversizedDocument), /2 MB per-document limit/);

  const overTotal = structuredClone(scene);
  const twoMbBase64 = Buffer.alloc(2 * 1024 * 1024).toString('base64');
  overTotal.assets.push(makeAsset('source-a', twoMbBase64), makeAsset('source-b', twoMbBase64), makeAsset('source-c', 'AQ=='));
  assert.throws(() => validateScene(overTotal), /4 MB total scene limit/);
});

test('inspection annotations are target-linked, editable, resolvable and undoable', () => {
  const created = applySceneCommand(scene, {
    type: 'annotation.create',
    annotationId: 'annotation-clearance',
    targetEntityId: 'pen-body',
    text: 'Check clearance around refill',
    severity: 'warning',
    createdAt: '2026-12-25T12:00:00.000Z'
  });
  const note = created.entities.find(item => item.id === 'annotation-clearance');
  assert.equal(note.attributes.text, 'Check clearance around refill');
  assert.equal(note.attributes.severity, 'warning');
  assert.equal(note.attributes.status, 'open');
  assert.ok(created.relationships.some(item => item.kind === 'references' && item.from === note.id && item.to === 'pen-body'));
  const resolved = applySceneCommand(created, {
    type: 'annotation.update', annotationId: note.id, status: 'resolved', severity: 'critical'
  });
  const updated = resolved.entities.find(item => item.id === note.id);
  assert.equal(updated.attributes.status, 'resolved');
  assert.equal(updated.attributes.severity, 'critical');
  const removed = applySceneCommand(resolved, { type: 'annotation.delete', annotationId: note.id });
  assert.equal(removed.entities.some(item => item.id === note.id), false);
  assert.equal(removed.relationships.some(item => item.from === note.id || item.to === note.id), false);
  assert.equal(created.entities.some(item => item.id === note.id), true);
});

test('inspection annotations reject invalid targets, text, severity and status', () => {
  const base = { annotationId: 'annotation-invalid', targetEntityId: 'pen-body', text: 'A note', severity: 'info', createdAt: '2026-12-25T12:00:00.000Z' };
  assert.throws(() => applySceneCommand(scene, { type: 'annotation.create', ...base, targetEntityId: 'pen-assembly' }), /must target a part or fastener/);
  assert.throws(() => applySceneCommand(scene, { type: 'annotation.create', ...base, text: '   ' }), /1 to 1000 characters/);
  assert.throws(() => applySceneCommand(scene, { type: 'annotation.create', ...base, severity: 'approved' }), /Unsupported annotation severity/);
  const created = applySceneCommand(scene, { type: 'annotation.create', ...base });
  assert.throws(() => applySceneCommand(created, { type: 'annotation.update', annotationId: base.annotationId, status: 'closed' }), /open or resolved/);
});

test('scene validation requires every annotation to have one valid component target', () => {
  const valid = applySceneCommand(scene, {
    type: 'annotation.create',
    annotationId: 'annotation-validation',
    targetEntityId: 'pen-body',
    text: 'Inspect edge finish',
    severity: 'info',
    createdAt: '2026-12-25T12:00:00.000Z'
  });
  const noLink = structuredClone(valid);
  noLink.relationships = noLink.relationships.filter(item => item.from !== 'annotation-validation');
  assert.throws(() => validateScene(noLink), /must reference exactly one target component/);
  const badTarget = structuredClone(valid);
  badTarget.relationships.find(item => item.from === 'annotation-validation').to = 'pen-assembly';
  assert.throws(() => validateScene(badTarget), /must reference a part or fastener/);
  const badText = structuredClone(valid);
  badText.entities.find(item => item.id === 'annotation-validation').attributes.text = '';
  assert.throws(() => validateScene(badText), /annotation text is invalid/);
});

test('scene validation keeps inspection annotations outside physical containment', () => {
  const valid = applySceneCommand(scene, {
    type: 'annotation.create',
    annotationId: 'annotation-not-in-tree',
    targetEntityId: 'pen-body',
    text: 'Check surface finish',
    severity: 'info',
    createdAt: '2026-12-25T12:00:00.000Z'
  });
  const nested = structuredClone(valid);
  nested.entities.find(item => item.id === 'annotation-not-in-tree').parentId = 'pen-assembly';
  assert.throws(() => validateScene(nested), /cannot be part of the physical assembly hierarchy/);
  const contained = structuredClone(valid);
  contained.relationships.push({
    id: 'rel-invalid-annotation-containment',
    kind: 'contains',
    from: 'pen-assembly',
    to: 'annotation-not-in-tree'
  });
  assert.throws(() => validateScene(contained), /cannot contain an inspection annotation/);
});


function sceneWithFastener() {
  const next = structuredClone(scene);
  const fastener = structuredClone(next.entities.find(entity => entity.id === 'pen-body'));
  fastener.id = 'retaining-bolt';
  fastener.kind = 'fastener';
  fastener.name = 'Retaining bolt';
  fastener.attributes = { primitive: 'cylinder' };
  delete fastener.attributeEvidence;
  next.entities.push(fastener);
  next.relationships.push({ id: 'rel-retaining-bolt', kind: 'contains', from: 'pen-assembly', to: fastener.id });
  return next;
}

test('typed fastener specifications save with linked source provenance', () => {
  const source = sceneWithFastener();
  source.assets.push({
    id: 'bolt-datasheet', kind: 'source_document', uri: 'local-source://bolt-datasheet',
    mediaType: 'application/pdf', name: 'bolt-datasheet.pdf', sha256: 'a'.repeat(64)
  });
  const next = applySceneCommand(source, {
    type: 'entity.updateFastenerSpecification',
    entityId: 'retaining-bolt',
    specification: {
      standard: 'ISO_4762',
      threadDesignation: 'M6 × 1',
      nominalDiameterMm: 6,
      lengthMm: 25,
      grade: '8.8',
      finish: 'Zinc plated'
    },
    evidenceStatus: 'measured',
    sourceRefs: ['bolt-datasheet']
  });
  const bolt = next.entities.find(entity => entity.id === 'retaining-bolt');
  assert.deepEqual(bolt.attributes.fastenerSpecification, {
    standard: 'ISO_4762',
    threadDesignation: 'M6 × 1',
    nominalDiameterMm: 6,
    lengthMm: 25,
    grade: '8.8',
    finish: 'Zinc plated'
  });
  assert.equal(bolt.attributeEvidence.fastenerSpecification.status, 'measured');
  assert.deepEqual(bolt.attributeEvidence.fastenerSpecification.sourceRefs, ['bolt-datasheet']);
  assert.equal(validateScene(next), next);
  assert.equal(source.entities.find(entity => entity.id === 'retaining-bolt').attributes.fastenerSpecification, undefined);
});

test('typed fastener specification rejects invalid targets, standards, dimensions and evidence', () => {
  const source = sceneWithFastener();
  const spec = { standard: 'ISO_4762', threadDesignation: 'M6 × 1', nominalDiameterMm: 6, lengthMm: 25 };
  assert.throws(() => applySceneCommand(source, {
    type: 'entity.updateFastenerSpecification', entityId: 'pen-body', specification: spec
  }), /only be edited on fastener/);
  assert.throws(() => applySceneCommand(source, {
    type: 'entity.updateFastenerSpecification', entityId: 'retaining-bolt', specification: { ...spec, standard: 'MADE_UP' }
  }), /Unsupported fastener standard/);
  assert.throws(() => applySceneCommand(source, {
    type: 'entity.updateFastenerSpecification', entityId: 'retaining-bolt', specification: { ...spec, nominalDiameterMm: 0 }
  }), /positive finite number/);
  assert.throws(() => applySceneCommand(source, {
    type: 'entity.updateFastenerSpecification', entityId: 'retaining-bolt', specification: spec, evidenceStatus: 'measured'
  }), /requires at least one linked source document/);
  assert.throws(() => applySceneCommand(source, {
    type: 'entity.updateFastenerSpecification', entityId: 'retaining-bolt', specification: spec, sourceRefs: ['missing-doc']
  }), /unknown source document/);
});

test('clearing the typed fastener specification removes its evidence record', () => {
  const source = sceneWithFastener();
  const saved = applySceneCommand(source, {
    type: 'entity.updateFastenerSpecification', entityId: 'retaining-bolt',
    specification: { threadDesignation: 'M6 × 1' }
  });
  const cleared = applySceneCommand(saved, {
    type: 'entity.updateFastenerSpecification', entityId: 'retaining-bolt',
    specification: {}
  });
  const bolt = cleared.entities.find(entity => entity.id === 'retaining-bolt');
  assert.equal(bolt.attributes.fastenerSpecification, undefined);
  assert.equal(bolt.attributeEvidence?.fastenerSpecification, undefined);
});


test('scene validation rejects measured fastener specification evidence without a linked source', () => {
  const source = sceneWithFastener();
  const next = applySceneCommand(source, {
    type: 'entity.updateFastenerSpecification',
    entityId: 'retaining-bolt',
    specification: { threadDesignation: 'M6 × 1' },
    evidenceStatus: 'observed'
  });
  const invalid = structuredClone(next);
  invalid.entities.find(entity => entity.id === 'retaining-bolt').attributeEvidence.fastenerSpecification = { status: 'measured' };
  assert.throws(() => validateScene(invalid), /measured evidence requires a linked source document/);
});


test('part quantity is an undoable validated metadata field and can be cleared', () => {
  const updated = applySceneCommand(scene, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: null,
    material: null,
    quantity: 12
  });
  assert.equal(updated.entities.find(entity => entity.id === 'pen-body').attributes.quantity, 12);
  const cleared = applySceneCommand(updated, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: null,
    material: null,
    quantity: null
  });
  assert.equal(cleared.entities.find(entity => entity.id === 'pen-body').attributes.quantity, undefined);
  for (const quantity of [0, -1, 1.5, 1000001, Number.NaN]) {
    assert.throws(() => applySceneCommand(scene, {
      type: 'entity.updatePartMetadata', entityId: 'pen-body',
      partNumber: null, material: null, quantity
    }), /whole number between 1 and 1000000/);
  }
});

test('assembly quantity is an undoable validated multiplier', () => {
  const updated = applySceneCommand(scene, {
    type: 'entity.updateAssemblyQuantity', entityId: 'pen-assembly', quantity: 4
  });
  assert.equal(updated.entities.find(entity => entity.id === 'pen-assembly').attributes.quantity, 4);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updateAssemblyQuantity', entityId: 'pen-body', quantity: 2
  }), /only be edited on assembly/);
  assert.throws(() => applySceneCommand(scene, {
    type: 'entity.updateAssemblyQuantity', entityId: 'pen-assembly', quantity: 1.2
  }), /whole number between 1 and 1000000/);
  const cleared = applySceneCommand(updated, {
    type: 'entity.updateAssemblyQuantity', entityId: 'pen-assembly', quantity: null
  });
  assert.equal(cleared.entities.find(entity => entity.id === 'pen-assembly').attributes.quantity, undefined);
});

test('scene validation rejects invalid or misplaced quantity metadata', () => {
  const invalidPart = structuredClone(scene);
  invalidPart.entities.find(entity => entity.id === 'pen-body').attributes.quantity = 1.5;
  assert.throws(() => validateScene(invalidPart), /quantity must be a whole number/);
  const invalidAssembly = structuredClone(scene);
  invalidAssembly.entities.find(entity => entity.id === 'pen-assembly').attributes.quantity = 0;
  assert.throws(() => validateScene(invalidAssembly), /quantity must be a whole number/);
  const invalidOther = structuredClone(scene);
  invalidOther.entities.find(entity => entity.id === 'pen-assembly').attributes.quantity = undefined;
  invalidOther.entities.find(entity => entity.id === 'pen-body').attributes.quantity = undefined;
  invalidOther.entities.find(entity => entity.id === 'pen-refill').attributes.quantity = undefined;
  invalidOther.entities.find(entity => entity.id === 'pen-body').attributes.quantity = 2;
  invalidOther.entities.find(entity => entity.id === 'pen-body').kind = 'annotation';
  assert.throws(() => validateScene(invalidOther), /quantity is only valid on assemblies, parts and fasteners/);
});


test('inspection annotation edits preserve component target and creation timestamp', () => {
  const created = applySceneCommand(scene, {
    type: 'annotation.create',
    annotationId: 'annotation-edit-preserve',
    targetEntityId: 'pen-body',
    text: 'Initial clearance check',
    severity: 'info',
    createdAt: '2026-12-25T12:00:00.000Z'
  });
  const edited = applySceneCommand(created, {
    type: 'annotation.update',
    annotationId: 'annotation-edit-preserve',
    text: 'Revised shaft clearance check',
    severity: 'critical'
  });
  const note = edited.entities.find(entity => entity.id === 'annotation-edit-preserve');
  assert.equal(note.attributes.text, 'Revised shaft clearance check');
  assert.equal(note.attributes.severity, 'critical');
  assert.equal(note.attributes.status, 'open');
  assert.equal(note.attributes.createdAt, '2026-12-25T12:00:00.000Z');
  assert.ok(edited.relationships.some(item => item.kind === 'references' && item.from === note.id && item.to === 'pen-body'));
  assert.equal(created.entities.find(entity => entity.id === note.id).attributes.text, 'Initial clearance check');
});
