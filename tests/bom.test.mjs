import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from 'three';
import { buildImportedBom, importedBomTotals, serializeImportedBomCsv } from '../src/bom.mjs';

test('builds mesh quantities and effective geometry counts including instances', () => {
  const root = new Group();
  const assembly = new Group();
  assembly.name = 'Assembly';
  const repeated = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), 2);
  repeated.name = 'Bracket';
  repeated.setMatrixAt(0, new Matrix4().makeTranslation(0, 0, 0));
  repeated.setMatrixAt(1, new Matrix4().makeTranslation(3, 0, 0));
  const cover = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
  cover.name = 'Cover';
  assembly.add(repeated, cover);
  root.add(assembly);

  const rows = buildImportedBom(root);
  assert.equal(rows.length, 2);
  const bracket = rows.find(row => row.component === 'Bracket');
  assert.equal(bracket.quantity, 2);
  assert.equal(bracket.vertices, repeated.geometry.getAttribute('position').count * 2);
  assert.equal(bracket.triangles, repeated.geometry.index.count / 3 * 2);
  assert.equal(rows.find(row => row.component === 'Cover').quantity, 1);
  assert.deepEqual(importedBomTotals(rows), {
    components: 2,
    quantity: 3,
    vertices: 72,
    triangles: 36
  });
});

test('CSV export quotes component names and preserves hidden state and user material', () => {
  const csv = serializeImportedBomCsv([
    { component: 'Bracket, left', path: '0/1', quantity: 2, vertices: 48, triangles: 24, visible: false }
  ], 'Aluminium');
  assert.match(csv, /"Bracket, left"/);
  assert.match(csv, /"Hidden"/);
  assert.match(csv, /"Aluminium"/);
});

test('CSV export neutralizes spreadsheet formula-leading component names', () => {
  const csv = serializeImportedBomCsv([
    { component: '  =HYPERLINK("https://example.invalid")', path: '0', quantity: 1, vertices: 3, triangles: 1, visible: true }
  ]);
  assert.ok(csv.includes(`"'  =HYPERLINK`));
});
