import test from 'node:test';
import assert from 'node:assert/strict';
import { createStoredZip, crc32, readStoredZip } from '../src/projectPackage.mjs';

const encoder = new TextEncoder();

test('round-trips project manifest and binary asset entries', () => {
  const manifest = encoder.encode('{"format":"holo-studio"}');
  const asset = new Uint8Array([0, 1, 2, 3, 127, 128, 254, 255]);
  const archive = createStoredZip([
    { name: 'project.holo.json', data: manifest },
    { name: 'assets/source.bin', data: asset }
  ]);
  const entries = readStoredZip(archive);
  assert.deepEqual([...entries.get('project.holo.json')], [...manifest]);
  assert.deepEqual([...entries.get('assets/source.bin')], [...asset]);
  assert.equal(crc32(asset), crc32(entries.get('assets/source.bin')));
});

test('rejects payload corruption with a CRC check', () => {
  const archive = createStoredZip([
    { name: 'project.holo.json', data: encoder.encode('{}') },
    { name: 'assets/source.bin', data: new Uint8Array([1, 2, 3, 4]) }
  ]);
  const corrupt = archive.slice();
  const secondLocalOffset = 30 + 'project.holo.json'.length + 2;
  const secondDataOffset = secondLocalOffset + 30 + 'assets/source.bin'.length;
  corrupt[secondDataOffset + 1] ^= 0xff;
  assert.throws(() => readStoredZip(corrupt), /checksum/);
});

test('rejects unsafe paths, duplicates and unsupported compression', () => {
  assert.throws(() => createStoredZip([{ name: '../secret', data: new Uint8Array([1]) }]), /Unsafe/);
  assert.throws(() => createStoredZip([
    { name: 'same.bin', data: new Uint8Array([1]) },
    { name: 'same.bin', data: new Uint8Array([2]) }
  ]), /Duplicate/);
  const archive = createStoredZip([{ name: 'project.holo.json', data: encoder.encode('{}') }]);
  const centralOffset = new DataView(archive.buffer).getUint32(archive.length - 22 + 16, true);
  new DataView(archive.buffer).setUint16(centralOffset + 10, 8, true);
  assert.throws(() => readStoredZip(archive), /Unsupported/);
});

test('rejects too many entries and non-UTF8 or traversal paths', () => {
  assert.throws(() => createStoredZip(Array.from({ length: 11 }, (_, i) => ({ name: `file-${i}.bin`, data: new Uint8Array() }))), /between 1 and 10/);
  assert.throws(() => createStoredZip([{ name: 'assets/../escape.bin', data: new Uint8Array() }]), /Unsafe/);
  assert.throws(() => createStoredZip([{ name: 'assets/模型.glb', data: new Uint8Array() }]), /Unsafe/);
});
