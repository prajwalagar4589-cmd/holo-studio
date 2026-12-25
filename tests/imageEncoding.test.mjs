import test from 'node:test';
import assert from 'node:assert/strict';
import { bytesToBase64 } from '../src/imageEncoding.mjs';

test('encodes image bytes in bounded chunks', () => {
  assert.equal(bytesToBase64(new Uint8Array([72, 101, 108, 108, 111])), 'SGVsbG8=');
  assert.equal(bytesToBase64(new Uint8Array(40000).fill(65)).length, 53336);
});

test('rejects non-byte inputs', () => {
  assert.throws(() => bytesToBase64([1, 2, 3]), /Uint8Array/);
});
