import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSceneBom, sceneBomSummary, serializeSceneBomCsv } from '../src/domain/manufacturing/sceneBom.mjs';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/scene-pen.valid.json', import.meta.url), 'utf8'));

function withPartNumbers() {
  const next = structuredClone(fixture);
  const body = next.entities.find((entity) => entity.id === 'pen-body');
  const refill = next.entities.find((entity) => entity.id === 'pen-refill');
  body.attributes.partNumber = 'PEN-BODY-001';
  body.attributes.material = 'ABS';
  body.attributeEvidence = { ...body.attributeEvidence, partNumber: { status: 'measured', sourceRefs: [] }, material: { status: 'observed' } };
  refill.attributes.partNumber = 'PEN-REFILL-001';
  refill.attributes.material = 'PP';
  return next;
}

test('builds hierarchy-aware BOM rows with explicit missing metadata', () => {
  const rows = buildSceneBom(withPartNumbers());
  assert.equal(rows.length, 2);
  const body = rows.find((row) => row.partNumber === 'PEN-BODY-001');
  assert.equal(body.component, 'Barrel');
  assert.equal(body.hierarchyPath, 'Pen assembly / Barrel');
  assert.equal(body.quantity, 1);
  assert.equal(body.partNumberEvidence, 'measured');
  assert.equal(body.material, 'ABS');
  assert.equal(body.materialEvidence, 'observed');
  assert.equal(body.missingMaterial, false);
  assert.deepEqual(sceneBomSummary(rows), {
    lines: 2, quantity: 2, missingPartNumbers: 0, missingMaterials: 0
  });
});

test('groups repeated part numbers only when component and material match', () => {
  const next = withPartNumbers();
  const body = structuredClone(next.entities.find((entity) => entity.id === 'pen-body'));
  body.id = 'pen-body-copy';
  body.name = 'Barrel';
  next.entities.push(body);
  next.relationships.push({ id: 'rel-assembly-body-copy', kind: 'contains', from: 'pen-assembly', to: 'pen-body-copy' });
  const rows = buildSceneBom(next);
  const bodyRow = rows.find((row) => row.partNumber === 'PEN-BODY-001');
  assert.equal(bodyRow.quantity, 2);
  assert.deepEqual(bodyRow.entityIds, ['pen-body', 'pen-body-copy']);
  assert.deepEqual(bodyRow.hierarchyPaths, ['Pen assembly / Barrel']);
  assert.equal(bodyRow.hierarchyPath, 'Pen assembly / Barrel');
});

test('keeps parts without part numbers separate and reports missing identifiers', () => {
  const rows = buildSceneBom(fixture);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row.missingPartNumber));
  assert.deepEqual(sceneBomSummary(rows), {
    lines: 2, quantity: 2, missingPartNumbers: 2, missingMaterials: 2
  });
});

test('CSV export quotes cells and neutralizes spreadsheet formulas', () => {
  const rows = [{
    partNumber: '=HYPERLINK("https://example.invalid")',
    component: 'Bracket, left',
    quantity: 2,
    material: 'Aluminium',
    hierarchyPath: 'Main assembly / Bracket',
    partNumberEvidence: 'unknown',
    materialEvidence: 'observed',
    entityIds: ['part-a', 'part-b']
  }];
  const csv = serializeSceneBomCsv(rows);
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /"Bracket, left"/);
  assert.match(csv, /"part-a; part-b"/);
});

test('rejects malformed part number metadata rather than silently exporting it', () => {
  const next = structuredClone(fixture);
  next.entities.find((entity) => entity.id === 'pen-body').attributes.partNumber = 123;
  assert.throws(() => buildSceneBom(next), /invalid partNumber/);
});


test('rejects malformed physical material metadata instead of using visual color as a substitute', () => {
  const next = structuredClone(fixture);
  next.entities.find((entity) => entity.id === 'pen-body').attributes.material = 42;
  assert.throws(() => buildSceneBom(next), /invalid material attribute/);
});


test('does not combine a repeated part number when physical material differs', () => {
  const next = withPartNumbers();
  const copy = structuredClone(next.entities.find((entity) => entity.id === 'pen-body'));
  copy.id = 'pen-body-aluminium';
  copy.attributes.material = 'Aluminium';
  next.entities.push(copy);
  next.relationships.push({ id: 'rel-assembly-body-aluminium', kind: 'contains', from: 'pen-assembly', to: 'pen-body-aluminium' });
  const matchingRows = buildSceneBom(next).filter((row) => row.partNumber === 'PEN-BODY-001');
  assert.equal(matchingRows.length, 2);
  assert.deepEqual(matchingRows.map((row) => row.material), ['ABS', 'Aluminium']);
});

test('reports mixed evidence when grouped components have different material provenance', () => {
  const next = withPartNumbers();
  const copy = structuredClone(next.entities.find(entity => entity.id === 'pen-body'));
  copy.id = 'pen-body-copy';
  copy.attributeEvidence.material = { status: 'inferred' };
  next.entities.push(copy);
  next.relationships.push({ id: 'rel-assembly-body-copy', kind: 'contains', from: 'pen-assembly', to: 'pen-body-copy' });
  const row = buildSceneBom(next).find(item => item.partNumber === 'PEN-BODY-001');
  assert.equal(row.quantity, 2);
  assert.equal(row.materialEvidence, 'mixed');
});

test('uses per-component quantity overrides and sums them in BOM totals', () => {
  const next = withPartNumbers();
  next.entities.find(entity => entity.id === 'pen-body').attributes.quantity = 3;
  next.entities.find(entity => entity.id === 'pen-refill').attributes.quantity = 2;
  const rows = buildSceneBom(next);
  assert.equal(rows.find(row => row.partNumber === 'PEN-BODY-001').quantity, 3);
  assert.equal(rows.find(row => row.partNumber === 'PEN-REFILL-001').quantity, 2);
  assert.equal(sceneBomSummary(rows).quantity, 5);
});

test('sums per-entity quantities when identical BOM rows are grouped', () => {
  const next = withPartNumbers();
  const body = next.entities.find(entity => entity.id === 'pen-body');
  body.attributes.quantity = 3;
  const copy = structuredClone(body);
  copy.id = 'pen-body-copy';
  copy.attributes.quantity = 4;
  next.entities.push(copy);
  next.relationships.push({ id: 'rel-assembly-body-copy', kind: 'contains', from: 'pen-assembly', to: 'pen-body-copy' });
  const row = buildSceneBom(next).find(item => item.partNumber === 'PEN-BODY-001');
  assert.equal(row.quantity, 7);
  assert.deepEqual(row.entityIds, ['pen-body', 'pen-body-copy']);
});

test('rejects non-positive, fractional and excessive BOM quantities', () => {
  for (const quantity of [0, -1, 1.5, 1000001, '2']) {
    const next = structuredClone(fixture);
    next.entities.find(entity => entity.id === 'pen-body').attributes.quantity = quantity;
    assert.throws(() => buildSceneBom(next), /invalid BOM quantity/);
  }
});

test('multiplies part quantities through nested assembly quantities', () => {
  const next = withPartNumbers();
  next.entities.push({
    id: 'pen-subassembly',
    kind: 'assembly',
    name: 'Pen internals',
    parentId: 'pen-assembly',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
    attributes: { quantity: 3 }
  });
  next.entities.find(entity => entity.id === 'pen-assembly').attributes.quantity = 2;
  next.entities.find(entity => entity.id === 'pen-body').attributes.quantity = 4;
  const body = next.entities.find(entity => entity.id === 'pen-body');
  body.parentId = 'pen-subassembly';
  next.relationships = next.relationships.filter(item => item.to !== 'pen-body');
  next.relationships.push({ id: 'rel-assembly-subassembly', kind: 'contains', from: 'pen-assembly', to: 'pen-subassembly' });
  next.relationships.push({ id: 'rel-subassembly-body', kind: 'contains', from: 'pen-subassembly', to: 'pen-body' });
  const rows = buildSceneBom(next);
  assert.equal(rows.find(row => row.partNumber === 'PEN-BODY-001').quantity, 24);
  assert.equal(rows.find(row => row.partNumber === 'PEN-REFILL-001').quantity, 2);
  assert.equal(sceneBomSummary(rows).quantity, 26);
  assert.match(rows.find(row => row.partNumber === 'PEN-BODY-001').hierarchyPath, /Pen assembly \/ Pen internals \/ Barrel/);
});

test('rejects invalid quantity on an ancestor assembly', () => {
  const next = withPartNumbers();
  next.entities.find(entity => entity.id === 'pen-assembly').attributes.quantity = 0;
  assert.throws(() => buildSceneBom(next), /invalid BOM quantity/);
});

test('rejects nested assembly multipliers that overflow safe integer quantities', () => {
  const next = withPartNumbers();
  next.entities.push({
    id: 'pen-subassembly',
    kind: 'assembly',
    name: 'Pen internals',
    parentId: 'pen-assembly',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
    attributes: { quantity: 1000000 }
  });
  next.entities.find(entity => entity.id === 'pen-assembly').attributes.quantity = 1000000;
  const body = next.entities.find(entity => entity.id === 'pen-body');
  body.parentId = 'pen-subassembly';
  body.attributes.quantity = 1000000;
  next.relationships = next.relationships.filter(item => item.to !== 'pen-body');
  next.relationships.push({ id: 'rel-assembly-subassembly', kind: 'contains', from: 'pen-assembly', to: 'pen-subassembly' });
  next.relationships.push({ id: 'rel-subassembly-body', kind: 'contains', from: 'pen-subassembly', to: 'pen-body' });
  assert.throws(() => buildSceneBom(next), /safe integer range/);
});

test('rejects total BOM quantities that overflow the safe integer range', () => {
  assert.throws(() => sceneBomSummary([
    { quantity: Number.MAX_SAFE_INTEGER, missingPartNumber: false, missingMaterial: false },
    { quantity: 1, missingPartNumber: false, missingMaterial: false }
  ]), /safe integer range/);
});

test('exports linked source document names with BOM evidence provenance', () => {
  const next = withPartNumbers();
  next.assets.push({
    id: 'supplier-datasheet',
    kind: 'source_document',
    uri: 'local-source://supplier-datasheet',
    mediaType: 'application/pdf',
    name: 'supplier-datasheet.pdf'
  });
  const body = next.entities.find(entity => entity.id === 'pen-body');
  body.attributeEvidence.partNumber.sourceRefs = ['supplier-datasheet'];
  const rows = buildSceneBom(next);
  const row = rows.find(item => item.partNumber === 'PEN-BODY-001');
  assert.deepEqual(row.partNumberSources, ['supplier-datasheet.pdf']);
  const csv = serializeSceneBomCsv(rows);
  assert.match(csv, /Part number sources/);
  assert.match(csv, /supplier-datasheet\.pdf/);
});
