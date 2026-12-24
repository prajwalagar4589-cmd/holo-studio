import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmbeddedSourceDocument, decodeEmbeddedSourceDocument, resolveSourceDocumentMediaType, verifyEmbeddedSourceDocument } from '../src/domain/manufacturing/sourceDocument.mjs';

const digest = 'a'.repeat(64);

test('embedded source document preserves bytes and provenance metadata', () => {
  const bytes = new TextEncoder().encode('%PDF-1.7');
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
  const bytes = new TextEncoder().encode('%PDF-1.7');
  const valid = { id: 'doc-1', name: 'drawing.pdf', mediaType: 'application/pdf', bytes, sha256: digest };
  assert.throws(() => createEmbeddedSourceDocument({ ...valid, name: '../drawing.pdf' }), /name is invalid/);
  assert.throws(() => createEmbeddedSourceDocument({ ...valid, mediaType: 'application/x-executable' }), /Unsupported source document type/);
  assert.throws(() => createEmbeddedSourceDocument({ ...valid, sha256: 'bad' }), /SHA-256 is invalid/);
  assert.throws(() => createEmbeddedSourceDocument({ ...valid, bytes: new Uint8Array(2 * 1024 * 1024 + 1) }), /2 MB limit/);
  assert.throws(() => decodeEmbeddedSourceDocument({ kind: 'source_document' }), /not an embedded source document/);
});

test('source document MIME can be inferred and content signatures are checked', () => {
  assert.equal(resolveSourceDocumentMediaType('application/octet-stream', 'drawing.step'), 'model/step');
  assert.equal(resolveSourceDocumentMediaType('', 'datasheet.pdf'), 'application/pdf');
  assert.equal(resolveSourceDocumentMediaType('', 'unknown.bin'), '');
  assert.throws(() => createEmbeddedSourceDocument({
    id: 'fake-pdf', name: 'fake.pdf', mediaType: 'application/pdf',
    bytes: new TextEncoder().encode('not a pdf'), sha256: digest
  }), /PDF signature/);
  assert.throws(() => createEmbeddedSourceDocument({
    id: 'bad-json', name: 'data.json', mediaType: 'application/json',
    bytes: new TextEncoder().encode('{bad'), sha256: digest
  }), /valid JSON/);
});

test('embedded source document verification detects changed bytes', async () => {
  const bytes = new TextEncoder().encode('%PDF-1.7');
  const { createHash } = await import('node:crypto');
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const asset = createEmbeddedSourceDocument({
    id: 'integrity-doc', name: 'integrity.pdf', mediaType: 'application/pdf', bytes, sha256
  });
  assert.deepEqual(await verifyEmbeddedSourceDocument(asset), bytes);
  const tampered = structuredClone(asset);
  tampered.embeddedData.data = 'JVBERi0yLjA=';
  await assert.rejects(() => verifyEmbeddedSourceDocument(tampered), /integrity check failed/);
});
