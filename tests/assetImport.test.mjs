import test from 'node:test';
import assert from 'node:assert/strict';
import { preflightAsset, ASSET_IMPORT_LIMITS } from '../src/assetImport.mjs';

const glb = () => {
  const bytes = new Uint8Array(12);
  bytes.set([0x67, 0x6c, 0x54, 0x46]);
  new DataView(bytes.buffer).setUint32(4, 2, true);
  new DataView(bytes.buffer).setUint32(8, 12, true);
  return bytes;
};

test('accepts a minimal GLB v2 header and records explicit unknown units', () => {
  const result = preflightAsset({ name: 'part.glb', size: 12, bytes: glb() });
  assert.equal(result.format, 'glb');
  assert.equal(result.units, 'unspecified');
  assert.equal(result.geometryStatus, 'not-yet-parsed');
});

test('accepts self-contained glTF 2.0 JSON', () => {
  const text = JSON.stringify({ asset: { version: '2.0' }, buffers: [{ uri: 'data:application/octet-stream;base64,AA==' }] });
  assert.equal(preflightAsset({ name: 'part.gltf', size: text.length, text }).format, 'gltf');
});

test('rejects external glTF buffer and image URLs', () => {
  const text = JSON.stringify({ asset: { version: '2.0' }, buffers: [{ uri: 'https://example.com/model.bin' }] });
  assert.throws(() => preflightAsset({ name: 'part.gltf', size: text.length, text }), /External glTF resources are blocked/);
});

test('rejects malformed and unsupported glTF versions', () => {
  assert.throws(() => preflightAsset({ name: 'part.gltf', size: 1, text: '{' }), /valid JSON/);
  const text = JSON.stringify({ asset: { version: '1.0' } });
  assert.throws(() => preflightAsset({ name: 'part.gltf', size: text.length, text }), /glTF 2.0/);
});

test('rejects bad GLB magic, version and declared length', () => {
  assert.throws(() => preflightAsset({ name: 'part.glb', size: 12, bytes: new Uint8Array(12) }), /header/);
  const wrongVersion = glb(); new DataView(wrongVersion.buffer).setUint32(4, 1, true);
  assert.throws(() => preflightAsset({ name: 'part.glb', size: 12, bytes: wrongVersion }), /version 2/);
  const wrongLength = glb(); new DataView(wrongLength.buffer).setUint32(8, 99, true);
  assert.throws(() => preflightAsset({ name: 'part.glb', size: 12, bytes: wrongLength }), /length/);
});

test('rejects path-like names and unsupported extensions', () => {
  assert.throws(() => preflightAsset({ name: '../secret.obj', size: 10, text: 'v 0 0 0' }), /simple local filename/);
  assert.throws(() => preflightAsset({ name: 'model.step', size: 10 }), /Unsupported asset format/);
});

test('enforces non-empty size limit and MIME consistency', () => {
  assert.throws(() => preflightAsset({ name: 'a.obj', size: 0, text: 'v 0 0 0' }), /between 1 byte/);
  assert.throws(() => preflightAsset({ name: 'a.obj', size: ASSET_IMPORT_LIMITS.maxBytes + 1, text: 'v 0 0 0' }), /between 1 byte/);
  assert.throws(() => preflightAsset({ name: 'a.obj', size: 8, mimeType: 'image/png', text: 'v 0 0 0' }), /MIME type/);
});

test('recognizes OBJ geometry records and rejects unrelated text', () => {
  assert.equal(preflightAsset({ name: 'part.obj', size: 16, text: 'v 0 0 0\nf 1 1 1' }).format, 'obj');
  assert.throws(() => preflightAsset({ name: 'part.obj', size: 8, text: 'hello world' }), /recognizable geometry/);
});

test('recognizes ASCII STL header and requires content', () => {
  assert.equal(preflightAsset({ name: 'part.stl', size: 15, text: 'solid sample\n' }).format, 'stl');
  assert.throws(() => preflightAsset({ name: 'part.stl', size: 8, text: 'not stl' }), /header/);
  assert.throws(() => preflightAsset({ name: 'part.obj', size: 8 }), /content is required/);
});

test('accepts generic MIME types commonly assigned to local glTF and STL files', () => {
  const gltf = JSON.stringify({ asset: { version: '2.0' } });
  assert.equal(preflightAsset({ name: 'part.gltf', size: gltf.length, mimeType: 'application/octet-stream', text: gltf }).format, 'gltf');
  assert.equal(preflightAsset({ name: 'part.stl', size: 13, mimeType: 'text/plain', text: 'solid sample\n' }).format, 'stl');
});

test('accepts the application/x-tgif MIME type Chromium assigns to OBJ files', () => {
  assert.equal(preflightAsset({
    name: 'fixture.obj',
    size: 20,
    mimeType: 'application/x-tgif',
    text: 'o Housing\\nv 0 0 0\\nv 1 0 0\\nv 0 1 0\\nf 1 2 3'
  }).format, 'obj');
});
