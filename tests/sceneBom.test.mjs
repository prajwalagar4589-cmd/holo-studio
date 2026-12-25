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

test('includes linked source document names in the matching BOM evidence columns', () => {
  const next = withPartNumbers();
  next.assets.push({
    id: 'supplier-datasheet', kind: 'source_document', uri: 'local-source://supplier-datasheet',
    mediaType: 'application/pdf', name: 'supplier datasheet.pdf', sha256: 'a'.repeat(64)
  });
  const body = next.entities.find(entity => entity.id === 'pen-body');
  body.attributeEvidence.partNumber.sourceRefs = ['supplier-datasheet'];
  body.attributeEvidence.material = { status: 'measured', sourceRefs: ['supplier-datasheet'] };
  const row = buildSceneBom(next).find(item => item.partNumber === 'PEN-BODY-001');
  assert.deepEqual(row.partNumberSources, ['supplier datasheet.pdf']);
  assert.deepEqual(row.materialSources, ['supplier datasheet.pdf']);
  const csv = serializeSceneBomCsv([row]);
  assert.match(csv, /Part number sources/);
  assert.match(csv, /Material sources/);
  assert.match(csv, /supplier datasheet\.pdf/);
});


test('fastener specifications remain visible in BOM and prevent incompatible thread grouping', () => {
  const next = structuredClone(fixture);
  const first = structuredClone(next.entities.find(entity => entity.id === 'pen-body'));
  first.id = 'bolt-m6';
  first.kind = 'fastener';
  first.name = 'Hex bolt';
  first.attributes = { partNumber: 'BOLT-001', material: 'Steel', fastenerSpecification: {
    standard: 'ISO_4014', threadDesignation: 'M6 × 1', nominalDiameterMm: 6, lengthMm: 25, grade: '8.8', finish: 'Zinc'
  }};
  first.attributeEvidence = { fastenerSpecification: { status: 'observed' } };
  const second = structuredClone(first);
  second.id = 'bolt-m8';
  second.attributes.fastenerSpecification = {
    standard: 'ISO_4014', threadDesignation: 'M8 × 1.25', nominalDiameterMm: 8, lengthMm: 25, grade: '8.8', finish: 'Zinc'
  };
  next.entities.push(first, second);
  next.relationships.push(
    { id: 'rel-bolt-m6', kind: 'contains', from: 'pen-assembly', to: 'bolt-m6' },
    { id: 'rel-bolt-m8', kind: 'contains', from: 'pen-assembly', to: 'bolt-m8' }
  );
  const rows = buildSceneBom(next).filter(row => row.partNumber === 'BOLT-001');
  assert.equal(rows.length, 2, 'Different thread specifications must not be grouped into one BOM line');
  assert.deepEqual(rows.map(row => row.threadDesignation), ['M6 × 1', 'M8 × 1.25']);
  assert.equal(rows[0].fastenerStandard, 'ISO_4014');
  assert.equal(rows[0].nominalDiameterMm, 6);
  assert.equal(rows[0].lengthMm, 25);
  assert.deepEqual(rows[0].fastenerSpecSources, []);
  const csv = serializeSceneBomCsv(rows);
  assert.match(csv, /Thread designation/);
  assert.match(csv, /M6 × 1/);
  assert.match(csv, /M8 × 1\.25/);
});


test('exports linked fastener specification source names in the BOM', () => {
  const next = structuredClone(fixture);
  const fastener = structuredClone(next.entities.find(entity => entity.id === 'pen-body'));
  fastener.id = 'source-linked-fastener';
  fastener.kind = 'fastener';
  fastener.name = 'Socket screw';
  fastener.attributes = { partNumber: 'SCREW-001', material: 'Alloy steel', fastenerSpecification: {
    standard: 'ISO_4762', threadDesignation: 'M6 × 1', nominalDiameterMm: 6, lengthMm: 20
  }};
  fastener.attributeEvidence = { fastenerSpecification: { status: 'measured', sourceRefs: ['screw-datasheet'] } };
  next.entities.push(fastener);
  next.relationships.push({ id: 'rel-source-linked-fastener', kind: 'contains', from: 'pen-assembly', to: fastener.id });
  next.assets.push({
    id: 'screw-datasheet', kind: 'source_document', uri: 'local-source://screw-datasheet',
    mediaType: 'application/pdf', name: 'screw-datasheet.pdf', sha256: 'c'.repeat(64)
  });
  const row = buildSceneBom(next).find(item => item.partNumber === 'SCREW-001');
  assert.deepEqual(row.fastenerSpecSources, ['screw-datasheet.pdf']);
  const csv = serializeSceneBomCsv([row]);
  assert.match(csv, /Fastener specification sources/);
  assert.match(csv, /screw-datasheet\.pdf/);
});


test('multiplies per-component and nested assembly quantities in the BOM', () => {
  const next = structuredClone(fixture);
  const root = next.entities.find(entity => entity.id === 'pen-assembly');
  const body = next.entities.find(entity => entity.id === 'pen-body');
  root.attributes.quantity = 2;
  body.attributes.quantity = 4;
  const subassembly = {
    id: 'drive-subassembly', kind: 'assembly', name: 'Drive subassembly',
    parentId: 'pen-assembly',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
    attributes: { quantity: 3 }
  };
  next.entities.push(subassembly);
  next.relationships = next.relationships.filter(item => !(item.kind === 'contains' && item.from === 'pen-assembly' && item.to === 'pen-body'));
  body.parentId = 'drive-subassembly';
  next.relationships.push(
    { id: 'rel-root-subassembly', kind: 'contains', from: 'pen-assembly', to: 'drive-subassembly' },
    { id: 'rel-subassembly-body', kind: 'contains', from: 'drive-subassembly', to: 'pen-body' }
  );
  const rows = buildSceneBom(next);
  const bodyRow = rows.find(row => row.component === 'Barrel');
  const refillRow = rows.find(row => row.component === 'Refill');
  assert.equal(bodyRow.quantity, 24, '4 component instances × 3 subassemblies × 2 top-level assemblies');
  assert.equal(refillRow.quantity, 2, '1 refill × 2 top-level assemblies');
  assert.equal(sceneBomSummary(rows).quantity, 26);
});

test('rejects BOM quantity multiplication and totals outside the safe integer range', () => {
  const next = structuredClone(fixture);
  next.entities.find(entity => entity.id === 'pen-assembly').attributes.quantity = 1000000;
  next.entities.find(entity => entity.id === 'pen-body').attributes.quantity = 1000000;
  const subassembly = {
    id: 'deep-assembly', kind: 'assembly', name: 'Deep assembly', parentId: 'pen-assembly',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
    attributes: { quantity: 1000000 }
  };
  next.entities.push(subassembly);
  next.entities.find(entity => entity.id === 'pen-body').parentId = 'deep-assembly';
  next.relationships = next.relationships.filter(item => !(item.kind === 'contains' && item.from === 'pen-assembly' && item.to === 'pen-body'));
  next.relationships.push(
    { id: 'rel-deep-assembly', kind: 'contains', from: 'pen-assembly', to: 'deep-assembly' },
    { id: 'rel-deep-body', kind: 'contains', from: 'deep-assembly', to: 'pen-body' }
  );
  assert.throws(() => buildSceneBom(next), /safe integer range/);
});


test('groups repeated BOM components using weighted per-part quantities and assembly multipliers', () => {
  const next = withPartNumbers();
  const root = next.entities.find(entity => entity.id === 'pen-assembly');
  root.attributes.quantity = 4;
  const body = next.entities.find(entity => entity.id === 'pen-body');
  body.attributes.quantity = 3;
  const copy = structuredClone(body);
  copy.id = 'pen-body-copy';
  copy.name = 'Barrel';
  copy.attributes.quantity = 2;
  next.entities.push(copy);
  next.relationships.push({ id: 'rel-assembly-body-copy', kind: 'contains', from: 'pen-assembly', to: copy.id });
  const row = buildSceneBom(next).find(item => item.partNumber === 'PEN-BODY-001');
  assert.equal(row.quantity, 20, '(3 + 2) modeled units × 4 assembly instances');
  assert.deepEqual(row.entityIds, ['pen-body', 'pen-body-copy']);
});
