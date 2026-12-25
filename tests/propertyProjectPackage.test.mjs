import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createPropertyProjectPackage, parsePropertyProjectPackage } from '../src/domain/property/propertyProjectPackage.mjs';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const bytes = new TextEncoder().encode('%PDF-1.7\nportable-plan\n');
const evidence = [{
  id: 'plan-1',
  name: 'floor-plan.pdf',
  role: 'floor_plan',
  mimeType: 'application/pdf',
  sizeBytes: bytes.byteLength,
  sha256: 'f'.repeat(64)
}];

async function correctEvidence() {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  evidence[0].sha256 = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
  return structuredClone(evidence);
}

test('property project package round-trips metadata and original evidence bytes', async () => {
  const items = await correctEvidence();
  const archive = await createPropertyProjectPackage({
    project: { id: 'house-01', name: 'Demo House' },
    propertyDraft: null,
    evidence: items,
    assets: [{ id: 'plan-1', bytes }],
    traceSession: {
      schemaVersion: 1,
      imageName: 'floor-plan.png',
      imageSize: { width: 100, height: 100 },
      mode: 'rooms',
      knownLength: '5',
      calibrationPoints: [[0, 0], [100, 0]],
      measurements: [{ pixelStart: [0, 0], pixelEnd: [100, 0], pixelDistance: 100, knownLengthMeters: 5 }],
      roomName: 'Living',
      rooms: [{ id: 'room-1', name: 'Living', pixelBoundary: [[0, 0], [100, 0], [100, 100], [0, 100]] }],
      selectedRoomId: 'room-1',
      roomPoints: [],
      entryRoomId: 'room-1',
      transform: null,
      selectedWallId: '',
      openingType: 'door',
      openingPoints: [],
      openingNumber: 1
    }
  });
  const parsed = await parsePropertyProjectPackage(archive);
  assert.equal(parsed.project.name, 'Demo House');
  assert.equal(parsed.traceSession.rooms[0].name, 'Living');
  assert.equal(parsed.traceSession.measurements.length, 1);
  assert.equal(parsed.evidence[0].sha256, items[0].sha256);
  assert.deepEqual([...parsed.assets[0].bytes], [...bytes]);
});

test('property project package refuses missing, changed and unreferenced evidence bytes', async () => {
  const items = await correctEvidence();
  await assert.rejects(() => createPropertyProjectPackage({
    project: { id: 'house-01', name: 'Demo House' }, evidence: items, assets: []
  }), /original bytes/);
  await assert.rejects(() => createPropertyProjectPackage({
    project: { id: 'house-01', name: 'Demo House' }, evidence: items,
    assets: [{ id: 'plan-1', bytes: new TextEncoder().encode('changed') }]
  }), /byte length|SHA-256/);
  await assert.rejects(() => createPropertyProjectPackage({
    project: { id: 'house-01', name: 'Demo House' }, evidence: items,
    assets: [{ id: 'plan-1', bytes }, { id: 'extra', bytes }]
  }), /unique|unreferenced|original bytes/);
});

test('property project parser rejects invalid ZIP, unsupported schema and missing assets', async () => {
  await assert.rejects(() => parsePropertyProjectPackage(new Uint8Array([1, 2, 3])), /empty or exceeds the 60 MB limit/);
  const items = await correctEvidence();
  const archive = await createPropertyProjectPackage({
    project: { id: 'house-01', name: 'Demo House' }, evidence: items,
    assets: [{ id: 'plan-1', bytes }]
  });
  const parsed = await parsePropertyProjectPackage(archive);
  assert.equal(parsed.schemaVersion, 1);
  const damaged = new Uint8Array(archive);
  damaged[45] ^= 1;
  await assert.rejects(() => parsePropertyProjectPackage(damaged));
});

test('property project package validates project identity and evidence limits', async () => {
  const items = await correctEvidence();
  await assert.rejects(() => createPropertyProjectPackage({
    project: { id: '../bad', name: 'Bad' }, evidence: items, assets: [{ id: 'plan-1', bytes }]
  }), /Project ID/);
});
