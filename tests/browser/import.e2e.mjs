import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { readStoredZip } from '../../src/projectPackage.mjs';

const root = process.cwd();
const temp = await mkdtemp(join(tmpdir(), 'holo-studio-workspace-e2e-'));
const server = spawn(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev', '--', '--host', '127.0.0.1'], {
  cwd: root,
  stdio: 'ignore',
  shell: process.platform === 'win32',
  env: { ...process.env, CI: '1' }
});
let browser;

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const payload = Buffer.concat([typeBytes, data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(payload), 0);
  return Buffer.concat([length, payload, checksum]);
}

function makePng(width = 64, height = 64) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const scanlines = Buffer.alloc(height * (1 + width * 3), 255);
  for (let row = 0; row < height; row++) scanlines[row * (1 + width * 3)] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(scanlines)),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function makeGlb(twoNodes = false) {
  const json = {
    asset: { version: '2.0', generator: 'Holo Studio integrated workspace E2E' },
    scene: 0,
    scenes: [{ nodes: twoNodes ? [0, 1] : [0] }],
    nodes: twoNodes
      ? [{ name: 'FixturePart', mesh: 0 }, { name: 'SecondPart', mesh: 0, translation: [2, 0, 0] }]
      : [{ name: 'FixturePart', mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: 42 }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 }
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' }
    ]
  };
  const jsonBytes = Buffer.from(JSON.stringify(json));
  const jsonPadding = (4 - jsonBytes.length % 4) % 4;
  const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc(jsonPadding, 0x20)]);
  const binary = Buffer.alloc(44);
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((value, index) => binary.writeFloatLE(value, index * 4));
  [0, 1, 2].forEach((value, index) => binary.writeUInt16LE(value, 36 + index * 2));
  const total = 12 + 8 + jsonChunk.length + 8 + binary.length;
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(total, 8);
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonChunk.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binary.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binary]);
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error('Vite development server did not become ready');
}

try {
  const fixturePath = join(temp, 'fixture.glb');
  const assemblyPath = join(temp, 'assembly.glb');
  const scenePath = join(temp, 'roundtrip.holo-scene.json');
  const bomPath = join(temp, 'fixture-bom.csv');
  const floorPlanPath = join(temp, 'floor-plan.png');
  await writeFile(fixturePath, makeGlb());
  await writeFile(assemblyPath, makeGlb(true));
  await writeFile(floorPlanPath, makePng());

  await waitForServer('http://127.0.0.1:5173');
  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader']
  });
  const page = await browser.newPage({ acceptDownloads: true });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  let lastDraftPayload = null;
  await page.route('**/api/draft', async route => {
    lastDraftPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        schemaVersion: 1,
        source: 'ollama-local',
        model: 'gemma3:4b',
        parts: [
          { id: 'housing', size: [2, 12, 2], position: [0, 0, 0], color: '#246b9c', material: 'ABS' },
          { id: 'shaft', size: [0.8, 10, 0.8], position: [0, -11, 0], color: '#b8c1c8', material: 'Stainless steel' }
        ],
        warnings: [lastDraftPayload?.base_parts ? 'Mocked local revision response.' : 'Mocked local adapter response for UI contract testing.']
      })
    });
  });

  let propertyVisionPayload = null;
  await page.route('**/api/property/draft', async route => {
    propertyVisionPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        schemaVersion: 1,
        source: 'ollama-local-vision',
        model: 'gemma3:4b',
        rooms: [{ id: 'living_room', name: 'Living room', polygon: [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]] }],
        warnings: ['Mocked local vision result for UI contract testing.']
      })
    });
  });

  await page.goto('http://127.0.0.1:5173', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Holo Studio' }).waitFor();
  assert.match(await page.locator('.activation-panel').innerText(), /SYSTEM STANDBY/i);
  assert.match(await page.locator('.activation-panel').innerText(), /Ctrl \+ Alt \+ Shift \+ H twice/i);

  // Local AI must produce a reviewable draft; accepting it creates a committed scene.
  await page.locator('textarea[aria-label="Design prompt"]').fill('Design a two-part shaft coupling');
  await page.locator('select[aria-label="Local AI model"]').selectOption('gemma3:4b');
  await page.getByRole('button', { name: 'Generate concept' }).click();
  await page.locator('.ai-preview').waitFor({ state: 'visible' });
  assert.match(await page.locator('.ai-preview').innerText(), /2 parts/i);
  assert.match(await page.locator('.ai-preview').innerText(), /Concept geometry only/i);
  await page.getByRole('button', { name: 'Accept draft' }).click();
  await page.getByText(/AI concept accepted as a new undoable scene revision/i).waitFor();

  // Refinement sends the current validated parts as context and remains discardable.
  await page.locator('input[aria-label="Refine current assembly"]').check();
  await page.locator('textarea[aria-label="Design prompt"]').fill('Add a spring between the housing and shaft');
  await page.getByRole('button', { name: 'Generate revision' }).click();
  await page.locator('.ai-preview').waitFor({ state: 'visible' });
  assert.equal(lastDraftPayload.base_parts.length, 2, 'Refinement must include the current assembly parts');
  assert.equal(lastDraftPayload.base_parts[0].id, 'housing');
  const changeReview = page.locator('.ai-preview-diff');
  await changeReview.waitFor({ state: 'visible' });
  assert.match(await changeReview.innerText(), /Change review/i);
  assert.match(await changeReview.innerText(), /scene-level fields changed|entities? (added|changed|removed)|No scene changes/i);

  // If the committed scene changes while local inference is pending, accepting
  // the stale preview must be rejected. Redo restores the accepted baseline.
  await page.keyboard.press('Control+z');
  await page.getByRole('button', { name: 'Accept draft' }).click();
  await page.getByText(/Scene changed since AI preview/i).waitFor();
  await page.keyboard.press('Control+y');
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await page.getByText(/AI concept discarded/i).waitFor();

  // Canonical scene save/open is a validated round trip.
  const sceneDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export scene' }).click();
  const sceneDownload = await sceneDownloadPromise;
  await sceneDownload.saveAs(scenePath);
  const sceneDocument = JSON.parse(await readFile(scenePath, 'utf8'));
  assert.equal(sceneDocument.format, 'holo-studio-scene');
  assert.equal(sceneDocument.version, 1);
  assert.equal(sceneDocument.scene.entities.filter(entity => entity.kind === 'part').length, 2);
  await page.locator('.project-panel input[type="file"]').nth(0).setInputFiles(scenePath);
  await page.getByText(/Opened AI concept:/i).waitFor();

  // Import a self-contained GLB locally and export its draft mesh BOM.
  await page.locator('.asset-panel input[type="file"]').setInputFiles(fixturePath);
  await page.getByText(/Loaded fixture\.glb: 1 meshes, 1 triangles/i).waitFor();
  const assetPanel = page.locator('.asset-panel');
  assert.match(await assetPanel.innerText(), /fixture\.glb/i);
  assert.match(await assetPanel.innerText(), /Source units remain unspecified/i);
  await assetPanel.getByLabel('Known longest bounding-box extent (mm)').fill('100');
  const meshAnalysis = assetPanel.getByTestId('imported-mesh-analysis');
  await meshAnalysis.waitFor();
  assert.match(await meshAnalysis.innerText(), /5000\.00 mm²/i);
  assert.match(await meshAnalysis.innerText(), /Enclosed volume[\s\S]*Withheld/i);
  assert.match(await meshAnalysis.innerText(), /Estimated mass[\s\S]*Unavailable/i);
  const bomDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export draft BOM (CSV)' }).click();
  const bomDownload = await bomDownloadPromise;
  await bomDownload.saveAs(bomPath);
  const bomCsv = await readFile(bomPath, 'utf8');
  assert.match(bomCsv, /FixturePart/);
  assert.match(bomCsv, /Triangles/);

  // Portable package includes the canonical scene and original imported mesh bytes.
  // Import a two-component assembly, hide one part, isolate the other, and persist the override.
  await page.locator('.asset-panel input[type="file"]').setInputFiles(assemblyPath);
  await page.getByText(/Loaded assembly\.glb: 2 meshes, 2 triangles/i).waitFor();
  const sectionControls = page.getByTestId('section-controls');
  const sectionToggle = sectionControls.getByLabel('Enable section cut');
  await sectionToggle.check();
  await sectionControls.getByLabel('Section axis').selectOption('y');
  await sectionControls.getByLabel('Section offset').press('ArrowRight');
  assert.equal(await sectionToggle.isChecked(), true);
  assert.match(await sectionControls.innerText(), /Visual half-space clipping only/i);
  await sectionToggle.uncheck();
  await page.getByLabel('Known longest bounding-box extent (mm)').fill('300');
  const assemblyRows = page.locator('.asset-tree-row');
  assert.equal(await assemblyRows.count(), 2);
  await assemblyRows.nth(0).getByRole('button', { name: 'Edit' }).click();
  const selectedAnalysis = page.getByTestId('selected-component-analysis');
  await selectedAnalysis.waitFor();
  assert.match(await selectedAnalysis.innerText(), /100\.00 × 100\.00 × 0\.00/);
  assert.match(await selectedAnalysis.innerText(), /Enclosed volume[\s\S]*Withheld/);
  const transformEditor = page.getByTestId('imported-node-transform-editor');
  await transformEditor.waitFor();
  await transformEditor.getByLabel('Position X').fill('1.25');
  await transformEditor.getByRole('button', { name: 'Apply transform' }).click();
  assert.match(await page.getByTestId('imported-mesh-analysis').innerText(), /175\\.00 × 100\\.00 × 0\\.00/);
  await transformEditor.getByRole('button', { name: 'Undo node edit' }).click();
  assert.equal(await transformEditor.getByLabel('Position X').inputValue(), '0');
  await transformEditor.getByRole('button', { name: 'Redo node edit' }).click();
  assert.equal(await transformEditor.getByLabel('Position X').inputValue(), '1.25');

  await assemblyRows.nth(0).getByRole('button', { name: 'Hide' }).click();
  await assemblyRows.nth(0).getByRole('button', { name: 'Show' }).waitFor();
  await assemblyRows.nth(1).getByRole('button', { name: 'Isolate' }).click();
  await assemblyRows.nth(0).getByRole('button', { name: 'Show' }).waitFor();
  await assemblyRows.nth(1).getByRole('button', { name: 'Hide' }).waitFor();

  const portableDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save portable project' }).click();
  const portableDownload = await portableDownloadPromise;
  const portablePath = join(temp, 'roundtrip.holo.zip');
  await portableDownload.saveAs(portablePath);
  const portableEntries = readStoredZip(new Uint8Array(await readFile(portablePath)));
  assert.equal(portableEntries.has('manifest.json'), true);
  assert.equal(portableEntries.has('scene.holo-scene.json'), true);
  assert.equal(portableEntries.has('assets/source.glb'), true);
  const portableManifest = JSON.parse(new TextDecoder().decode(portableEntries.get('manifest.json')));
  assert.equal(portableManifest.version, 2);
  assert.equal(portableManifest.asset.name, 'assembly.glb');
  assert.match(portableManifest.asset.sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(portableManifest.assetOverrides, [{ path: '0/0', visible: false, position: [1.25, 0, 0] }]);

  await page.getByRole('button', { name: 'Remove model' }).click();
  assert.match(await assetPanel.innerText(), /No external asset loaded/i);
  await page.locator('.project-panel input[type="file"]').nth(1).setInputFiles(portablePath);
  await page.getByText(/Opened roundtrip\.holo\.zip; scene and assembly\.glb asset verified/i).waitFor();
  const restoredRows = page.locator('.asset-tree-row');
  assert.equal(await restoredRows.count(), 2);
  await restoredRows.nth(0).getByRole('button', { name: 'Show' }).waitFor();
  await restoredRows.nth(1).getByRole('button', { name: 'Hide' }).waitFor();
  await restoredRows.nth(0).getByRole('button', { name: 'Edit' }).click();
  const restoredTransformEditor = page.getByTestId('imported-node-transform-editor');
  await restoredTransformEditor.waitFor();
  assert.equal(await restoredTransformEditor.getByLabel('Position X').inputValue(), '1.25');
  await page.getByRole('button', { name: 'Show all / reset' }).click();
  await restoredRows.nth(0).getByRole('button', { name: 'Hide' }).waitFor();
  await page.getByRole('button', { name: 'Remove model' }).click();

  // The property workspace remains available as a separate, honest prototype.
  await page.getByRole('tab', { name: 'Real-estate studio' }).click();
  await page.locator('.property-hud').waitFor();
  assert.match(await page.locator('.property-hud').innerText(), /PROPERTY PREVIEW|USER-TRACED PROPERTY DRAFT/i);

  // Explicitly selected floor-plan image is sent to the local vision adapter for room suggestions.
  await page.locator('.evidence-panel input[type="file"]').nth(1).setInputFiles(floorPlanPath);
  await page.getByRole('button', { name: /Suggest rooms with local AI/i }).click();
  await page.getByText(/Local Gemma 3 suggested 1 room outline/i).waitFor();
  assert.equal(propertyVisionPayload.image_type, 'image/png');
  assert.equal(propertyVisionPayload.image_name, 'floor-plan.png');
  assert.ok(propertyVisionPayload.image_base64.length > 0);
  await page.getByRole('button', { name: 'Add room suggestions' }).click();
  await page.locator('.plan-trace-room-list').getByText(/Living room/i).waitFor();
  const vertexHandles = page.locator('.room-vertex-handle');
  assert.equal(await vertexHandles.count(), 4, 'Accepted room outline should expose four editable vertices');
  const vertexBox = await vertexHandles.first().boundingBox();
  await page.mouse.move(vertexBox.x + vertexBox.width / 2, vertexBox.y + vertexBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(vertexBox.x + vertexBox.width / 2 + 12, vertexBox.y + vertexBox.height / 2 + 8);
  await page.mouse.up();
  assert.equal(await vertexHandles.count(), 4, 'Dragging a vertex should preserve the editable polygon');

  // Calibrate from a user-known dimension, then build the geometric property draft.
  await page.getByRole('button', { name: /1 · Calibrate/i }).click();
  const planSvg = page.locator('.plan-trace-stage');
  const planBox = await planSvg.boundingBox();
  await planSvg.click({ position: { x: planBox.width * 0.125, y: planBox.height * 0.125 } });
  await planSvg.click({ position: { x: planBox.width * 0.875, y: planBox.height * 0.125 } });
  await page.getByRole('button', { name: 'Add scale measurement' }).click();
  await page.getByRole('button', { name: /2 · Trace rooms/i }).click();
  await page.getByRole('button', { name: 'Build 3D property draft' }).click();
  await page.locator('.property-hud').getByText(/USER-TRACED PROPERTY DRAFT/i).waitFor();

  // A supplied 3D scan can be previewed with orbit controls, then closed to return to the property draft.
  await page.locator('.evidence-panel input[type="file"]').nth(4).setInputFiles(fixturePath);
  await page.locator('.property-hud').getByText(/IMPORTED 3D SCAN PREVIEW/i).waitFor();
  await page.getByRole('button', { name: 'Close scan preview' }).click();
  await page.locator('.property-hud').getByText(/USER-TRACED PROPERTY DRAFT/i).waitFor();

  await page.getByRole('button', { name: 'Start first-person walkthrough' }).click();
  await page.getByRole('button', { name: 'Exit walkthrough' }).waitFor();
  await page.getByRole('button', { name: 'Exit walkthrough' }).click();

  assert.deepEqual(pageErrors, [], 'Browser runtime errors: ' + pageErrors.join('; '));
  process.stdout.write('Integrated workspace E2E passed: activation standby UI, local AI preview/accept, canonical scene save/open, GLB import, calibrated mesh analysis, visual section cut, component hide/isolate, portable override round-trip, BOM export and property walkthrough toggle.\n');
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
  await rm(temp, { recursive: true, force: true });
}
