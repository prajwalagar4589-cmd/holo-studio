import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applySceneCommand } from '../src/domain/scene/commands.mjs';
import { buildBomRevisionDiff, serializeBomRevisionDiffCsv } from '../src/domain/manufacturing/bomRevisionDiff.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/scene-pen.valid.json', import.meta.url), 'utf8'));

test('compares BOM revisions by stable component identity and reports precise changes', () => {
  const updated = applySceneCommand(fixture, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: 'PEN-BODY-REV-B',
    material: 'ABS',
    partNumberEvidenceStatus: 'observed',
    materialEvidenceStatus: 'observed'
  });
  const diff = buildBomRevisionDiff(fixture, updated);
  assert.equal(diff.length, 1);
  assert.equal(diff[0].changeType, 'modified');
  assert.equal(diff[0].entityId, 'pen-body');
  assert.deepEqual(diff[0].changedFields, ['Part number', 'Physical material', 'Part number evidence', 'Material evidence']);
  assert.equal(diff[0].before.partNumber, '');
  assert.equal(diff[0].after.partNumber, 'PEN-BODY-REV-B');
  assert.equal(buildBomRevisionDiff(fixture, fixture).length, 0);
  assert.equal(buildBomRevisionDiff(fixture, fixture, { includeUnchanged: true }).length, 2);
});

test('reports added and removed components without marking grouped siblings modified', () => {
  const current = structuredClone(fixture);
  const duplicate = structuredClone(current.entities.find(entity => entity.id === 'pen-body'));
  duplicate.id = 'pen-body-copy';
  duplicate.name = 'Barrel';
  current.entities.push(duplicate);
  current.relationships.push({ id: 'rel-pen-body-copy', kind: 'contains', from: 'pen-assembly', to: duplicate.id });
  current.entities = current.entities.filter(entity => entity.id !== 'pen-refill');
  current.relationships = current.relationships.filter(relationship => relationship.from !== 'pen-refill' && relationship.to !== 'pen-refill');
  const diff = buildBomRevisionDiff(fixture, current);
  assert.deepEqual(diff.map(item => [item.changeType, item.entityId]), [
    ['added', 'pen-body-copy'],
    ['removed', 'pen-refill']
  ]);
});

test('detects typed fastener specification changes and includes them in CSV', () => {
  const previous = structuredClone(fixture);
  const fastener = structuredClone(previous.entities.find(entity => entity.id === 'pen-body'));
  fastener.id = 'bolt-m6';
  fastener.kind = 'fastener';
  fastener.name = 'Socket screw';
  fastener.attributes = { partNumber: 'SCREW-001', material: 'Alloy steel' };
  fastener.attributeEvidence = {};
  previous.entities.push(fastener);
  previous.relationships.push({ id: 'rel-bolt-m6', kind: 'contains', from: 'pen-assembly', to: fastener.id });
  const current = applySceneCommand(previous, {
    type: 'entity.updateFastenerSpecification',
    entityId: 'bolt-m6',
    specification: { standard: 'ISO_4762', threadDesignation: 'M6 × 1', nominalDiameterMm: 6, lengthMm: 20, grade: '8.8' },
    evidenceStatus: 'observed'
  });
  const diff = buildBomRevisionDiff(previous, current);
  const changed = diff.find(item => item.entityId === 'bolt-m6');
  assert.equal(changed.changeType, 'modified');
  assert.ok(changed.changedFields.includes('Fastener specification'));
  assert.equal(changed.after.fastenerSpecification.threadDesignation, 'M6 × 1');
  const csv = serializeBomRevisionDiffCsv(diff);
  assert.match(csv, /Fastener specification before/);
  assert.match(csv, /M6 × 1/);
});

test('revision diff CSV neutralizes formula-like component metadata', () => {
  const current = applySceneCommand(fixture, {
    type: 'entity.updatePartMetadata',
    entityId: 'pen-body',
    partNumber: '=HYPERLINK("bad")',
    material: 'ABS',
    partNumberEvidenceStatus: 'observed',
    materialEvidenceStatus: 'observed'
  });
  const csv = serializeBomRevisionDiffCsv(buildBomRevisionDiff(fixture, current));
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /Changed fields/);
});

test('revision diff CSV rejects non-array input', () => {
  assert.throws(() => serializeBomRevisionDiffCsv(null), /changes must be an array/);
});


test('BOM revision diff detects per-part and ancestor assembly multiplier changes', () => {
  const updatedPart = applySceneCommand(fixture, {
    type: 'entity.updatePartMetadata', entityId: 'pen-body',
    partNumber: null, material: null, quantity: 3
  });
  const partChange = buildBomRevisionDiff(fixture, updatedPart).find(item => item.entityId === 'pen-body');
  assert.equal(partChange.after.quantity, 3);
  assert.ok(partChange.changedFields.includes('Effective quantity'));
  const partCsv = serializeBomRevisionDiffCsv([partChange]);
  assert.match(partCsv, /Effective quantity before/);
  assert.match(partCsv, /"1","3"/);
  const updatedAssembly = applySceneCommand(updatedPart, {
    type: 'entity.updateAssemblyQuantity', entityId: 'pen-assembly', quantity: 2
  });
  const assemblyChanges = buildBomRevisionDiff(updatedPart, updatedAssembly);
  assert.deepEqual(assemblyChanges.map(item => item.entityId), ['pen-body', 'pen-refill']);
  assert.ok(assemblyChanges.every(item => item.changedFields.includes('Effective quantity')));
  assert.deepEqual(assemblyChanges.map(item => item.after.quantity), [6, 2]);
});
