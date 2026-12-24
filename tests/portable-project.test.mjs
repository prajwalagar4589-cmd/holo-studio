import test from 'node:test';
import assert from 'node:assert/strict';
import { pen } from '../src/scene.mjs';
import { convertLegacyPartsToScene } from '../src/domain/scene/convertLegacyParts.mjs';
import { createPortableScenePackage, openPortableScenePackage } from '../src/domain/scene/portableProject.mjs';
import { createStoredZip, readStoredZip } from '../src/projectPackage.mjs';

const scene = convertLegacyPartsToScene(pen);
const source = new Uint8Array([0x67, 0x6c, 0x54, 0x46, 1, 2, 3, 4]);

function fakeFile(name, bytes, type = '') {
  return { name, size: bytes.byteLength, type, arrayBuffer: async () => bytes.slice().buffer };
}

test('portable scene package round-trips a scene without an imported asset', async () => {
  const bytes = await createPortableScenePackage(scene);
  const result = await openPortableScenePackage(bytes);
  assert.deepEqual(result.scene, scene);
  assert.equal(result.asset, null);
  assert.deepEqual(result.assetOverrides, []);
});

test('portable package preserves and hashes an imported source asset', async () => {
  const bytes = await createPortableScenePackage(scene, fakeFile('fixture.glb', source));
  const result = await openPortableScenePackage(bytes);
  assert.deepEqual(result.scene, scene);
  assert.equal(result.asset.name, 'fixture.glb');
  assert.deepEqual([...result.asset.bytes], [...source]);
  assert.match(result.asset.sha256, /^[a-f0-9]{64}$/);
});

test('portable package rejects unsupported assets and tampered archive data', async () => {
  await assert.rejects(() => createPortableScenePackage(scene, fakeFile('fixture.exe', source)), /support GLB/);
  const bytes = await createPortableScenePackage(scene, fakeFile('fixture.glb', source));
  const damaged = bytes.slice();
  damaged[damaged.length - 8] ^= 0xff;
  await assert.rejects(() => openPortableScenePackage(damaged));
});

test('portable package rejects unexpected archive entries', async () => {
  const bytes = await createPortableScenePackage(scene);
  const entries = readStoredZip(bytes);
  const tampered = createStoredZip([
    ...[...entries.entries()].map(([name, data]) => ({ name, data })),
    { name: 'unexpected.txt', data: new Uint8Array([1, 2, 3]) }
  ]);
  await assert.rejects(() => openPortableScenePackage(tampered), /unexpected or missing files/);
});


test('portable package round-trips validated imported-node visibility overrides', async () => {
  const overrides = [{ path: '0/0', visible: false }];
  const bytes = await createPortableScenePackage(scene, fakeFile('fixture.glb', source), overrides);
  const result = await openPortableScenePackage(bytes);
  assert.deepEqual(result.assetOverrides, overrides);
});

test('portable package rejects overrides without an imported source asset', async () => {
  await assert.rejects(() => createPortableScenePackage(scene, null, [{ path: '0', visible: false }]), /require an imported asset/);
});

test('portable package rejects malformed or unsafe imported-node overrides', async () => {
  await assert.rejects(() => createPortableScenePackage(scene, fakeFile('fixture.glb', source), [{ path: '../0', visible: false }]), /path/);
  await assert.rejects(() => createPortableScenePackage(scene, fakeFile('fixture.glb', source), [{ path: '0', scale: [1, 0, 1] }]), /scale/);
});

test('portable package continues to read version 1 manifests without overrides', async () => {
  const encoder = new TextEncoder();
  const legacy = createStoredZip([
    { name: 'manifest.json', data: encoder.encode(JSON.stringify({
      format: 'holo-studio-portable-project',
      version: 1,
      scenePath: 'scene.holo-scene.json',
      asset: null
    })) },
    { name: 'scene.holo-scene.json', data: encoder.encode(JSON.stringify({
      format: 'holo-studio-scene',
      version: 1,
      scene
    })) }
  ]);
  const result = await openPortableScenePackage(legacy);
  assert.deepEqual(result.scene, scene);
  assert.equal(result.asset, null);
  assert.deepEqual(result.assetOverrides, []);
});


test('portable package round-trips component transform overrides alongside visibility', async () => {
  const overrides = [{
    path: '0/0',
    visible: false,
    position: [2.5, 0, -1],
    rotationDeg: [0, 0, 15],
    scale: [1.5, 1, 1]
  }];
  const bytes = await createPortableScenePackage(scene, fakeFile('fixture.glb', source), overrides);
  const result = await openPortableScenePackage(bytes);
  assert.deepEqual(result.assetOverrides, overrides);
});


function sceneWithEvidenceAsset() {
  const next = structuredClone(scene);
  next.assets.push({
    id: 'supplier-spec',
    kind: 'source_document',
    name: 'supplier-spec.pdf',
    uri: 'evidence://supplier-spec',
    mediaType: 'application/pdf'
  });
  const body = next.entities.find((entity) => entity.kind === 'part');
  body.attributes.partNumber = 'PN-1001';
  body.attributeEvidence = {
    ...body.attributeEvidence,
    partNumber: { status: 'measured', sourceRefs: ['supplier-spec'] }
  };
  return next;
}

test('portable project v3 round-trips evidence bytes linked from measured part metadata', async () => {
  const evidenceScene = sceneWithEvidenceAsset();
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
  const bytes = await createPortableScenePackage(evidenceScene, null, [], [{
    assetId: 'supplier-spec',
    file: fakeFile('supplier-spec.pdf', pdfBytes, 'application/pdf')
  }]);
  const result = await openPortableScenePackage(bytes);
  assert.deepEqual(result.scene, evidenceScene);
  assert.equal(result.evidenceFiles.length, 1);
  assert.equal(result.evidenceFiles[0].assetId, 'supplier-spec');
  assert.equal(result.evidenceFiles[0].name, 'supplier-spec.pdf');
  assert.deepEqual([...result.evidenceFiles[0].bytes], [...pdfBytes]);
  assert.match(result.evidenceFiles[0].sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(result.scene.entities.find((entity) => entity.attributes.partNumber === 'PN-1001')
    .attributeEvidence.partNumber.sourceRefs, ['supplier-spec']);
});

test('portable package rejects missing, undeclared or mismatched evidence attachments', async () => {
  const evidenceScene = sceneWithEvidenceAsset();
  await assert.rejects(() => createPortableScenePackage(evidenceScene), /missing bytes for a declared evidence asset/);
  const pdfBytes = new Uint8Array([1, 2, 3, 4]);
  await assert.rejects(() => createPortableScenePackage(evidenceScene, null, [], [{
    assetId: 'unknown-asset',
    file: fakeFile('supplier-spec.pdf', pdfBytes, 'application/pdf')
  }]), /not declared as a portable scene asset/);
  await assert.rejects(() => createPortableScenePackage(evidenceScene, null, [], [{
    assetId: 'supplier-spec',
    file: fakeFile('supplier-spec.exe', pdfBytes, 'application/octet-stream')
  }]), /Evidence files must be PDF/);
});

test('portable package verifies evidence SHA-256 and rejects tampered evidence bytes', async () => {
  const evidenceScene = sceneWithEvidenceAsset();
  const pdfBytes = new Uint8Array([1, 2, 3, 4, 5]);
  const bytes = await createPortableScenePackage(evidenceScene, null, [], [{
    assetId: 'supplier-spec',
    file: fakeFile('supplier-spec.pdf', pdfBytes, 'application/pdf')
  }]);
  const archive = readStoredZip(bytes);
  const damagedEntries = [...archive.entries()].map(([name, data]) => {
    if (name !== 'evidence/1-supplier-spec.pdf') return { name, data };
    const damaged = data.slice();
    damaged[0] ^= 0xff;
    return { name, data: damaged };
  });
  const damaged = createStoredZip(damagedEntries);
  await assert.rejects(() => openPortableScenePackage(damaged), /SHA-256 verification failed/);
});

test('portable package continues to read version 2 manifests without evidence files', async () => {
  const encoder = new TextEncoder();
  const legacy = createStoredZip([
    { name: 'manifest.json', data: encoder.encode(JSON.stringify({
      format: 'holo-studio-portable-project',
      version: 2,
      scenePath: 'scene.holo-scene.json',
      asset: null,
      assetOverrides: []
    })) },
    { name: 'scene.holo-scene.json', data: encoder.encode(JSON.stringify({
      format: 'holo-studio-scene',
      version: 1,
      scene
    })) }
  ]);
  const result = await openPortableScenePackage(legacy);
  assert.deepEqual(result.scene, scene);
  assert.deepEqual(result.evidenceFiles, []);
});
