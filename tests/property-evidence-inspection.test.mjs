import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { inspectPropertyEvidenceFile } from '../src/domain/property/inspectEvidenceFile.mjs';

if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });

function fakeFile(name, type, bytes) {
  const data = Uint8Array.from(bytes);
  return { name, type, size: data.length, async arrayBuffer() { return data.slice().buffer; } };
}

test('sniffs common image and PDF evidence and hashes the exact bytes', async () => {
  const png = fakeFile('plan.png', 'image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const result = await inspectPropertyEvidenceFile(png, { id: 'plan-1', role: 'floor_plan' });
  assert.equal(result.mimeType, 'image/png');
  assert.equal(result.sizeBytes, 8);
  assert.equal(result.sha256.length, 64);

  const pdf = fakeFile('plan.pdf', 'application/pdf', [...Buffer.from('%PDF-1.7')]);
  assert.equal((await inspectPropertyEvidenceFile(pdf, { id: 'plan-2', role: 'floor_plan' })).mimeType, 'application/pdf');
});

test('sniffs GLB, glTF JSON, OBJ and STL scan formats', async () => {
  const glbBytes = new Uint8Array(12);
  glbBytes.set([0x67, 0x6c, 0x54, 0x46]);
  new DataView(glbBytes.buffer).setUint32(4, 2, true);
  new DataView(glbBytes.buffer).setUint32(8, 12, true);
  assert.equal((await inspectPropertyEvidenceFile(fakeFile('scan.glb', 'model/gltf-binary', glbBytes), { id: 'scan-glb', role: 'scan' })).mimeType, 'model/gltf-binary');

  const gltf = Buffer.from(JSON.stringify({ asset: { version: '2.0' } }));
  assert.equal((await inspectPropertyEvidenceFile(fakeFile('scan.gltf', 'model/gltf+json', gltf), { id: 'scan-gltf', role: 'scan' })).mimeType, 'model/gltf+json');

  const obj = Buffer.from('v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n');
  assert.equal((await inspectPropertyEvidenceFile(fakeFile('scan.obj', 'text/plain', obj), { id: 'scan-obj', role: 'scan' })).mimeType, 'model/obj');

  const stl = Buffer.from('solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nendloop\nendfacet\nendsolid test');
  assert.equal((await inspectPropertyEvidenceFile(fakeFile('scan.stl', 'text/plain', stl), { id: 'scan-stl', role: 'scan' })).mimeType, 'model/stl');
});

test('rejects MIME spoofing, unsupported bytes, invalid IDs and oversized files', async () => {
  const fakePng = fakeFile('plan.png', 'image/png', Buffer.from('not an image'));
  await assert.rejects(() => inspectPropertyEvidenceFile(fakePng, { id: 'plan-1', role: 'floor_plan' }), /does not match/);

  const mismatch = fakeFile('plan.png', 'image/jpeg', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  await assert.rejects(() => inspectPropertyEvidenceFile(mismatch, { id: 'plan-2', role: 'floor_plan' }), /does not match/);

  await assert.rejects(() => inspectPropertyEvidenceFile(fakeFile('bad.bin', '', [1, 2, 3]), { id: 'bad', role: 'scan' }), /supported property evidence/);
  await assert.rejects(() => inspectPropertyEvidenceFile(fakeFile('plan.png', 'image/png', [1, 2]), { id: '../bad', role: 'floor_plan' }), /identifier/);
  await assert.rejects(() => inspectPropertyEvidenceFile(fakeFile('plan.png', 'image/png', [1, 2]), { id: 'plan', role: 'floor_plan', maxFileBytes: 1 }), /size/);
});
