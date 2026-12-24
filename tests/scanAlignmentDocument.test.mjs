import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPropertyScanAlignmentDocument,
  parsePropertyScanAlignmentDocument
} from '../src/domain/property/scanAlignmentDocument.mjs';

const source = {
  sourceName: 'house-scan.glb',
  sourceSha256: 'a'.repeat(64),
  sourceDimensions: [10, 5, 3],
  knownLongestExtentMm: 10000,
  position: [1.5, 0.25, -2],
  rotationYDeg: 30
};

test('scan alignment sidecar round-trips with a source hash binding', () => {
  const document = createPropertyScanAlignmentDocument(source);
  const parsed = parsePropertyScanAlignmentDocument(JSON.stringify(document), source.sourceSha256);
  assert.deepEqual(parsed, document);
  assert.equal(parsed.format, 'holo-studio-property-scan-alignment');
  assert.equal(parsed.alignment.knownLongestExtentMm, 10000);
});

test('scan alignment sidecar rejects a different source scan', () => {
  const document = createPropertyScanAlignmentDocument(source);
  assert.throws(() => parsePropertyScanAlignmentDocument(JSON.stringify(document), 'b'.repeat(64)), /different scan/);
});

test('scan alignment sidecar rejects malformed, unsupported and oversized documents', () => {
  assert.throws(() => parsePropertyScanAlignmentDocument('{', source.sourceSha256), /valid JSON/);
  assert.throws(() => parsePropertyScanAlignmentDocument(' '.repeat(65537), source.sourceSha256), /64 KB/);
  const document = createPropertyScanAlignmentDocument(source);
  document.version = 99;
  assert.throws(() => parsePropertyScanAlignmentDocument(JSON.stringify(document), source.sourceSha256), /format or version/);
});

test('scan alignment sidecar rejects unsafe filenames and invalid calibration', () => {
  assert.throws(() => createPropertyScanAlignmentDocument({ ...source, sourceName: '../scan.glb' }), /simple filename/);
  assert.throws(() => createPropertyScanAlignmentDocument({ ...source, knownLongestExtentMm: 0 }), /Known longest/);
});
