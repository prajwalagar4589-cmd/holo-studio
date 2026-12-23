import test from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyEvidenceManifest } from '../src/domain/property/evidenceManifest.mjs';

const hashA = 'a'.repeat(64);
const hashB = 'b'.repeat(64);
const evidence = [
  { id: 'plan-01', name: 'floor-plan.png', role: 'floor_plan', mimeType: 'image/png', sizeBytes: 1200, sha256: hashA, notes: 'Dimensioned plan' },
  { id: 'photo-01', name: 'living-room.jpg', role: 'photo', mimeType: 'image/jpeg', sizeBytes: 2400, sha256: hashB },
  { id: 'scan-01', name: 'property.glb', role: 'scan', mimeType: 'model/gltf-binary', sizeBytes: 4800, sha256: 'c'.repeat(64) }
];

test('creates a stable property evidence manifest with roles and provenance', () => {
  const manifest = createPropertyEvidenceManifest(evidence, { createdAt: '2026-12-22T00:00:00.000Z' });
  assert.equal(manifest.schema, 'holo-property-evidence/0.1');
  assert.equal(manifest.assets.length, 3);
  assert.equal(manifest.totalBytes, 8400);
  assert.equal(manifest.assets[0].provenance.status, 'observed');
  assert.equal(manifest.assets[0].provenance.source, 'user_upload');
  assert.deepEqual(manifest.warnings, []);
});

test('does not mutate caller metadata and reports duplicate file content', () => {
  const input = structuredClone(evidence);
  input[1].sha256 = hashA;
  const before = structuredClone(input);
  const manifest = createPropertyEvidenceManifest(input, { createdAt: '2026-12-22T00:00:00.000Z' });
  assert.deepEqual(input, before);
  assert.equal(manifest.warnings.length, 1);
});

test('rejects unsupported role/MIME combinations, unsafe names and malformed hashes', () => {
  assert.throws(() => createPropertyEvidenceManifest([{ ...evidence[0], mimeType: 'text/html' }]), /unsupported role\/MIME/);
  assert.throws(() => createPropertyEvidenceManifest([{ ...evidence[0], name: '../plan.png' }]), /safe basename/);
  assert.throws(() => createPropertyEvidenceManifest([{ ...evidence[0], sha256: 'bad' }]), /SHA-256/);
});

test('enforces per-file, aggregate and count limits and validates timestamp', () => {
  assert.throws(() => createPropertyEvidenceManifest(evidence, { maxFileBytes: 1000 }), /sizeBytes/);
  assert.throws(() => createPropertyEvidenceManifest(evidence, { maxTotalBytes: 5000 }), /total evidence size/);
  assert.throws(() => createPropertyEvidenceManifest(evidence, { maxFiles: 2 }), /1–2/);
  assert.throws(() => createPropertyEvidenceManifest(evidence, { createdAt: 'not-a-date' }), /createdAt/);
});

test('rejects duplicate evidence identifiers', () => {
  assert.throws(() => createPropertyEvidenceManifest([evidence[0], { ...evidence[1], id: evidence[0].id }]), /duplicate evidence ID/);
});
