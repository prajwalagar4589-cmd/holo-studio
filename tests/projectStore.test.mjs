import test from 'node:test';
import assert from 'node:assert/strict';
import { pen, applyEdit } from '../src/scene.mjs';
import { createProjectDocument, parseProjectDocument, serializeProjectDocument } from '../src/projectStore.mjs';

const workspace = {
  selected: 'body',
  exploded: true,
  refMm: 140,
  variants: [{ id: 1, name: 'Lightweight', part: 'body', scale: [1, 0.9, 1], material: 'ABS', dims: [39.2, 252, 39.2], mass: 4.2 }],
  measures: [{ id: 1, a: [0, 0, 0], b: [0, 1, 0], mm: 50 }],
  buildEnvelope: { x: '220', y: '220', z: '250' }
};

test('project round-trip preserves scene and workspace state', () => {
  const source = createProjectDocument({ parts: pen, workspace });
  const loaded = parseProjectDocument(serializeProjectDocument({ parts: pen, workspace }));
  assert.deepEqual(loaded.scene, source.scene);
  assert.deepEqual(loaded.workspace, source.workspace);
  assert.equal(loaded.format, 'holo-studio-project');
  assert.equal(loaded.schemaVersion, 1);
});

test('project preserves edited scene revisions', () => {
  const changed = applyEdit(pen, { type: 'move', id: 'body', position: [1, 2, 3] });
  const loaded = parseProjectDocument(createProjectDocument({ parts: changed, workspace: { ...workspace, selected: 'body' } }));
  assert.deepEqual(loaded.scene.parts, changed);
});

test('rejects unknown format and schema versions', () => {
  const doc = createProjectDocument({ parts: pen, workspace });
  assert.throws(() => parseProjectDocument({ ...doc, format: 'other' }), /Unsupported/);
  assert.throws(() => parseProjectDocument({ ...doc, schemaVersion: 99 }), /Unsupported/);
});

test('rejects malformed JSON and oversized input', () => {
  assert.throws(() => parseProjectDocument('{'), /valid JSON/);
  assert.throws(() => parseProjectDocument('x'.repeat(10_000_001)), /10 MB/);
});

test('rejects duplicate part IDs, invalid calibration and dangling selection', () => {
  const doc = createProjectDocument({ parts: pen, workspace });
  assert.throws(() => parseProjectDocument({ ...doc, scene: { parts: [pen[0], pen[0]] } }), /duplicate ID/);
  assert.throws(() => parseProjectDocument({ ...doc, workspace: { ...workspace, refMm: 0 } }), /Calibration/);
  assert.throws(() => parseProjectDocument({ ...doc, workspace: { ...workspace, selected: 'missing' } }), /does not exist/);
});

test('rejects unsafe variant and measurement references', () => {
  const doc = createProjectDocument({ parts: pen, workspace });
  assert.throws(() => parseProjectDocument({ ...doc, workspace: { ...workspace, variants: [{ ...workspace.variants[0], part: 'missing' }] } }), /unknown part/);
  assert.throws(() => parseProjectDocument({ ...doc, workspace: { ...workspace, measures: [{ ...workspace.measures[0], mm: -1 }] } }), /measurement length/);
});

test('rejects invalid build envelope values', () => {
  assert.throws(() => createProjectDocument({ parts: pen, workspace: { ...workspace, buildEnvelope: { x: '-1', y: '', z: '' } } }), /build envelope X/);
});

test('project round-trip preserves a validated embedded local asset', () => {
  const asset = { name: 'bracket.glb', dataUrl: 'data:model/gltf-binary;base64,Z2xURg==', referenceMm: '120', material: 'Aluminium', sourceSha256: 'a'.repeat(64), nodeOverrides: [{ path: '0/1', visible: false, position: [1, 2, 3], rotationDeg: [0, 0, 90], scale: [2, 2, 2] }] };
  const loaded = parseProjectDocument(serializeProjectDocument({ parts: pen, workspace, asset }));
  assert.deepEqual(loaded.asset, asset);
});

test('rejects malformed or oversized embedded assets', () => {
  assert.throws(() => createProjectDocument({ parts: pen, workspace, asset: { name: '../bad.glb', dataUrl: 'https://example.com/model.glb' } }), /embedded asset/);
  assert.throws(() => parseProjectDocument({ ...createProjectDocument({ parts: pen, workspace }), asset: { name: 'bad.glb', dataUrl: 'data:application/octet-stream;base64,' + 'A'.repeat(8_500_001) } }), /embedded asset/);
});

test('loads legacy project documents without an asset as asset-free projects', () => {
  const doc = createProjectDocument({ parts: pen, workspace });
  delete doc.asset;
  assert.equal(parseProjectDocument(doc).asset, null);
});

test('rejects invalid imported asset calibration and material', () => {
  const base = { name: 'bracket.glb', dataUrl: 'data:model/gltf-binary;base64,Z2xURg==' };
  assert.throws(() => createProjectDocument({ parts: pen, workspace, asset: { ...base, referenceMm: '-1' } }), /embedded asset/);
  assert.throws(() => createProjectDocument({ parts: pen, workspace, asset: { ...base, material: 'Unobtainium' } }), /embedded asset/);
});

test('refuses to save a project larger than the parser reopen limit', () => {
  const measures = Array.from({ length: 10000 }, (_, index) => ({
    ...workspace.measures[0],
    id: index + 1,
    note: 'x'.repeat(1100)
  }));
  assert.throws(
    () => serializeProjectDocument({ parts: pen, workspace: { ...workspace, measures } }),
    /exceeds the 10 MB reopen limit/
  );
});

test('refuses UTF-8 project bytes above the reopen limit even when JS character count is smaller', () => {
  const unicodeNote = '😀'.repeat(2_600_000);
  const measures = [{ ...workspace.measures[0], note: unicodeNote }];
  assert.throws(
    () => serializeProjectDocument({ parts: pen, workspace: { ...workspace, measures } }),
    /exceeds the 10 MB reopen limit/
  );
});

test('rejects invalid imported-node overrides in embedded assets', () => {
  const base = { name: 'bracket.glb', dataUrl: 'data:model/gltf-binary;base64,Z2xURg==' };
  assert.throws(() => createProjectDocument({ parts: pen, workspace, asset: { ...base, nodeOverrides: [{ path: '../escape', visible: false }] } }), /path/);
  assert.throws(() => createProjectDocument({ parts: pen, workspace, asset: { ...base, nodeOverrides: [{ path: '0', scale: [1, 0, 1] }] } }), /scale/);
});

test('rejects malformed source SHA-256 provenance hashes', () => {
  const base = { name: 'bracket.glb', dataUrl: 'data:model/gltf-binary;base64,Z2xURg==' };
  assert.throws(() => createProjectDocument({ parts: pen, workspace, asset: { ...base, sourceSha256: 'not-a-hash' } }), /SHA-256/);
});

test('accepts a validated external asset sidecar manifest', () => {
  const document = createProjectDocument({
    parts: pen,
    workspace,
    asset: {
      name: 'large-assembly.glb',
      externalPath: 'assets/source.glb',
      sourceSha256: 'b'.repeat(64),
      referenceMm: '100',
      material: 'ABS',
      nodeOverrides: []
    }
  });
  assert.equal(document.asset.externalPath, 'assets/source.glb');
  assert.equal(document.asset.dataUrl, undefined);
  assert.equal(parseProjectDocument(JSON.stringify(document)).asset.sourceSha256, 'b'.repeat(64));
});

test('rejects unsafe or ambiguous external asset package paths', () => {
  const base = { name: 'large-assembly.glb' };
  assert.throws(() => createProjectDocument({ parts: pen, workspace, asset: { ...base, externalPath: '../secret.glb' } }), /external asset package path/);
  assert.throws(() => createProjectDocument({ parts: pen, workspace, asset: { ...base, externalPath: 'assets/source.glb', dataUrl: 'data:model/gltf-binary;base64,Z2xURg==' } }), /exactly one/);
});
