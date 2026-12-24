import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmbeddedSourceDocument, decodeEmbeddedSourceDocument } from '../src/domain/manufacturing/sourceDocument.mjs';

const digest = 'a'.repeat(64);

test('embedded source document preserves bytes and provenance metadata', () => {
  const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]);
  const asset = createEmbeddedSourceDocument({
    id: 'datasheet-1',
    name: 'supplier datasheet.pdf',
    mediaType: 'application/pdf',
    bytes,
    sha256: digest
  });
  assert.equal(asset.kind, 'source_document');
  assert.equal(asset.name, 'supplier datasheet.pdf');
  assert.equal(asset.sha256, digest);
  assert.deepEqual(decodeEmbeddedSourceDocument(asset), bytes);
});

test('embedded source document rejects unsafe or oversized inputs', () => {
  const bytes = new Uint8Array([1, 2, 3]);
  const valid = { id: 'doc-1', name: 'drawing.pdf', mediaType: 'application/pdf', bytes, sha256: digest };
  assert.throws(() => createEmbeddedSourceDocument({ ...valid, name: '../drawing.pdf' }), /name is invalid/);
  assert.throws(() => createEmbeddedSourceDocument({ ...valid, mediaType: 'application/x-executable' }), /Unsupported source document type/);
  assert.throws(() => createEmbeddedSourceDocument({ ...valid, sha256: 'bad' }), /SHA-256 is invalid/);
  assert.throws(() => createEmbeddedSourceDocument({ ...valid, bytes: new Uint8Array(2 * 1024 * 1024 + 1) }), /2 MB limit/);
  assert.throws(() => decodeEmbeddedSourceDocument({ kind: 'source_document' }), /not an embedded source document/);
});
