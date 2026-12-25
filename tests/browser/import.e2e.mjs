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
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1'], {
  cwd: root,
  stdio: 'ignore',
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
  const metadataScenePath = join(temp, 'metadata-roundtrip.holo-scene.json');
  const fastenerScenePath = join(temp, 'fastener-metadata.holo-scene.json');
  const fastenerExportPath = join(temp, 'fastener-export.holo-scene.json');
  const sourceDocumentPath = join(temp, 'supplier-datasheet.pdf');
  const floorPlanPath = join(temp, 'floor-plan.png');
  await writeFile(fixturePath, makeGlb());
  await writeFile(assemblyPath, makeGlb(true));
  await writeFile(floorPlanPath, makePng());
  const sourceDocumentBytes = Buffer.from('%PDF-1.7\n% Holo Studio E2E source attachment\n');
  await writeFile(sourceDocumentPath, sourceDocumentBytes);

  await waitForServer('http://127.0.0.1:5173');
  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader']
  });
  const page = await browser.newPage({ acceptDownloads: true });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  let lastDraftPayload = null;
  let lastImageDraftPayload = null;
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

  await page.route('**/api/image/draft', async route => {
    lastImageDraftPayload = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        schemaVersion: 1,
        source: 'ollama-local-vision',
        model: 'gemma3:4b',
        unitSystem: 'mm',
        referenceDimensionMm: 120,
        parts: [
          { id: 'image_housing', shape: 'box', size: [40, 20, 12], position: [0, 0, 0], color: '#336699', material: 'ABS' },
          { id: 'image_shaft', shape: 'cylinder', size: [5, 30, 5], position: [0, -20, 0], color: '#b8c1c8', material: 'Stainless steel' }
        ],
        warnings: ['Mocked local image-to-3D result for UI contract testing.']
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
  assert.match(await page.locator('.activation-panel').innerText(), /SYSTEM STANDBY/);
  assert.match(await page.locator('.activation-panel').innerText(), /Ctrl \+ Alt \+ Shift \+ H twice/);

  // Local AI must produce a reviewable draft; accepting it creates a committed scene.
  await page.locator('textarea[aria-label="Design prompt"]').fill('Design a two-part shaft coupling');
  await page.locator('select[aria-label="Local AI model"]').selectOption('gemma3:4b');
  await page.getByRole('button', { name: 'Generate concept' }).click();
  await page.locator('.ai-preview').waitFor({ state: 'visible' });
  assert.match(await page.locator('.ai-preview').innerText(), /2 parts/);
  assert.match(await page.locator('.ai-preview').innerText(), /Concept geometry only/);
  await page.getByRole('button', { name: 'Accept draft' }).click();
  await page.getByText(/AI concept accepted as a new undoable scene revision/).waitFor();
  const assemblyPanel = page.locator('.parts-panel');
  await assemblyPanel.getByText('Imported legacy assembly').waitFor();
  const housingNode = assemblyPanel.getByRole('button', { name: /housing/ });
  await housingNode.waitFor();
  await housingNode.click();
  await assemblyPanel.getByRole('button', { name: 'shaft' }).waitFor();
  await page.locator('#bom-source-document').setInputFiles(sourceDocumentPath);
  await page.getByText(/Attached supplier-datasheet.pdf to the scene/).waitFor();
  const sourceRow = page.locator('.source-document-row').filter({ hasText: 'supplier-datasheet.pdf' });
  const sourceDownloadPromise = page.waitForEvent('download');
  await sourceRow.getByRole('button', { name: 'Open' }).click();
  const sourceDownload = await sourceDownloadPromise;
  const openedSourcePath = join(temp, 'opened-source-document.pdf');
  await sourceDownload.saveAs(openedSourcePath);
  assert.deepEqual(await readFile(openedSourcePath), sourceDocumentBytes);
  await page.getByLabel('Part number evidence').selectOption('measured');
  await page.getByRole('textbox', { name: 'Part number' }).fill('HS-HOUSING-001');
  await page.locator('#bom-physical-material').selectOption('ABS');
  await page.getByLabel('Quantity per modeled component').fill('3');
  await page.getByLabel('Part number evidence').selectOption('measured');
  await page.getByLabel('Physical material evidence').selectOption('observed');
  await page.getByRole('button', { name: 'Save BOM metadata' }).click();
  await page.getByText(/Saved BOM metadata for housing/).waitFor();
  await assemblyPanel.getByRole('button', { name: /housing ×3/ }).waitFor();
  const metadataSceneDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export scene' }).click();
  const metadataSceneDownload = await metadataSceneDownloadPromise;
  await metadataSceneDownload.saveAs(metadataScenePath);
  const metadataSceneDocument = JSON.parse(await readFile(metadataScenePath, 'utf8'));
  const savedHousing = metadataSceneDocument.scene.entities.find(entity => entity.name === 'housing');
  assert.equal(savedHousing.attributes.partNumber, 'HS-HOUSING-001');
  assert.equal(savedHousing.attributes.material, 'ABS');
  assert.equal(savedHousing.attributeEvidence.partNumber.status, 'measured');
  assert.equal(savedHousing.attributeEvidence.material.status, 'observed');
  const sourceAsset = metadataSceneDocument.scene.assets.find(asset => asset.id === savedHousing.attributeEvidence.partNumber.sourceRefs[0]);
  assert.equal(sourceAsset.name, 'supplier-datasheet.pdf');
  assert.deepEqual(Buffer.from(sourceAsset.embeddedData.data, 'base64'), sourceDocumentBytes);
  const sceneBomPath = join(temp, 'scene-manufacturing-bom.csv');
  const bomRevisionDiffPath = join(temp, 'bom-revision-diff.csv');
  const multipliedBomPath = join(temp, 'multiplied-manufacturing-bom.csv');
  const assemblyRevisionDiffPath = join(temp, 'assembly-quantity-diff.csv');
  const sceneBomDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export manufacturing BOM' }).click();
  const sceneBomDownload = await sceneBomDownloadPromise;
  assert.match(sceneBomDownload.suggestedFilename(), /manufacturing-bom\.csv$/);
  await sceneBomDownload.saveAs(sceneBomPath);
  const sceneBomCsv = await readFile(sceneBomPath, 'utf8');
  assert.match(sceneBomCsv, /HS-HOUSING-001/);
  assert.match(sceneBomCsv, /"housing","3","ABS"/);
  assert.match(sceneBomCsv, /"ABS"/);
  assert.match(sceneBomCsv, /Material evidence/);
  assert.match(sceneBomCsv, /Part number sources/);
  assert.match(sceneBomCsv, /supplier-datasheet.pdf/);
  assert.match(sceneBomCsv, /"measured","observed"/);
  await page.getByText(/Draft manufacturing BOM exported: 4 units across 2 lines; 1 missing part numbers and 0 unspecified materials/).waitFor();
  const revisionDiffDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export BOM revision diff' }).click();
  const revisionDiffDownload = await revisionDiffDownloadPromise;
  await revisionDiffDownload.saveAs(bomRevisionDiffPath);
  const revisionDiffCsv = await readFile(bomRevisionDiffPath, 'utf8');
  assert.match(revisionDiffCsv, /modified/);
  assert.match(revisionDiffCsv, /HS-HOUSING-001/);
  assert.match(revisionDiffCsv, /Part number/);
  assert.match(revisionDiffCsv, /Material evidence/);
  const assemblyNode = page.getByRole('button', { name: 'Imported legacy assembly' });
  await assemblyNode.waitFor();
  await assemblyNode.click();
  await page.getByLabel('Instances of this assembly').fill('2');
  await page.getByRole('button', { name: 'Save assembly quantity' }).click();
  await page.getByText(/Saved Imported legacy assembly assembly quantity 2/).waitFor();
  await assemblyPanel.getByRole('button', { name: /Imported legacy assembly ×2/ }).waitFor();
  const multipliedBomDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export manufacturing BOM' }).click();
  const multipliedBomDownload = await multipliedBomDownloadPromise;
  await multipliedBomDownload.saveAs(multipliedBomPath);
  const multipliedBomCsv = await readFile(multipliedBomPath, 'utf8');
  assert.match(multipliedBomCsv, /"housing","6","ABS"/);
  assert.match(multipliedBomCsv, /"shaft","2"/);
  assert.match(multipliedBomCsv, /"2"/);
  await page.getByText(/Draft manufacturing BOM exported: 8 units across 2 lines/).waitFor();
  const assemblyDiffDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export BOM revision diff' }).click();
  const assemblyDiffDownload = await assemblyDiffDownloadPromise;
  await assemblyDiffDownload.saveAs(assemblyRevisionDiffPath);
  const assemblyDiffCsv = await readFile(assemblyRevisionDiffPath, 'utf8');
  assert.match(assemblyDiffCsv, /Effective quantity/);
  assert.match(assemblyDiffCsv, /"6"/);
  assert.match(assemblyDiffCsv, /"2"/);
  await assemblyPanel.getByRole('button', { name: /housing/ }).click();
  await sourceRow.getByRole('button', { name: 'Remove' }).click();
  await page.getByText(/Cannot remove a source document while it is linked to evidence/).waitFor();
  await sourceRow.getByRole('checkbox').first().evaluate(input => input.closest('label')?.click());
  await page.getByRole('button', { name: 'Save BOM metadata' }).click();
  await page.getByText(/Saved BOM metadata for housing/).waitFor();
  await sourceRow.getByRole('button', { name: 'Remove' }).click();
  await page.getByText(/Removed supplier-datasheet.pdf from the scene/).waitFor();
  await page.getByRole('button', { name: 'Undo' }).click();
  await sourceRow.waitFor();
  await page.getByLabel('Add a finding or design question').fill('Check clearance around the shaft before release');
  await page.getByLabel('Severity', { exact: true }).selectOption('warning');
  await page.getByRole('button', { name: 'Add inspection note' }).click();
  const warningNote = page.locator('.inspection-note').filter({ hasText: 'Check clearance around the shaft before release' });
  await warningNote.waitFor();
  assert.match(await warningNote.innerText(), /WARNING/);
  await page.getByLabel('Add a finding or design question').fill('Inspect fastener seating under load');
  await page.getByLabel('Severity', { exact: true }).selectOption('critical');
  await page.getByRole('button', { name: 'Add inspection note' }).click();
  await page.locator('.inspection-note').filter({ hasText: 'Inspect fastener seating under load' }).waitFor();
  await page.getByLabel('Filter inspection notes by severity').selectOption('critical');
  assert.equal(await page.locator('.inspection-note').count(), 1);
  await page.locator('.inspection-note').getByText('Inspect fastener seating under load').waitFor();
  await page.getByLabel('Filter inspection notes by severity').selectOption('warning');
  assert.equal(await page.locator('.inspection-note').count(), 1);
  await warningNote.getByRole('button', { name: 'Resolve note' }).click();
  await page.getByLabel('Filter inspection notes by status').selectOption('resolved');
  assert.equal(await page.locator('.inspection-note').count(), 1);
  assert.match(await warningNote.innerText(), /resolved/);
  await warningNote.getByRole('button', { name: 'Reopen note' }).click();
  await page.getByLabel('Filter inspection notes by status').selectOption('open');
  await page.getByLabel('Filter inspection notes by severity').selectOption('all');
  await warningNote.getByRole('button', { name: 'Edit note' }).click();
  await page.getByLabel('Edit inspection note text').fill('Revised shaft clearance check');
  await page.getByLabel('Edit inspection note severity').selectOption('critical');
  await page.getByRole('button', { name: 'Save note changes' }).click();
  const editedWarningNote = page.locator('.inspection-note').filter({ hasText: 'Revised shaft clearance check' });
  await editedWarningNote.waitFor();
  assert.match(await editedWarningNote.innerText(), /CRITICAL/);
  await editedWarningNote.getByRole('button', { name: 'Delete note' }).click();
  await page.getByLabel('Filter inspection notes by status').selectOption('all');
  await page.getByLabel('Add a finding or design question').fill('Record final fit review before pilot handoff');
  await page.getByLabel('Severity', { exact: true }).selectOption('info');
  await page.getByRole('button', { name: 'Add inspection note' }).click();
  await page.locator('.inspection-note').getByText('Record final fit review before pilot handoff').waitFor();
  const inspectionReportPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export inspection report' }).click();
  const inspectionReportDownload = await inspectionReportPromise;
  const inspectionReportPath = join(temp, 'inspection-report.csv');
  await inspectionReportDownload.saveAs(inspectionReportPath);
  const inspectionReportCsv = await readFile(inspectionReportPath, 'utf8');
  assert.match(inspectionReportCsv, /Record final fit review before pilot handoff/);
  assert.match(inspectionReportCsv, /housing/);
  assert.match(inspectionReportCsv, /Severity/);

  assert.equal(await housingNode.evaluate(element => element.parentElement.style.paddingLeft), '12px');
  await page.getByLabel('Reparent selected item to assembly').selectOption('');
  await page.getByRole('button', { name: 'Reparent selected' }).click();
  await page.getByText(/housing moved to the top level/).waitFor();
  assert.equal(await housingNode.evaluate(element => element.parentElement.style.paddingLeft), '0px');
  await page.getByRole('button', { name: 'Undo' }).click();
  assert.equal(await housingNode.evaluate(element => element.parentElement.style.paddingLeft), '12px');
  await page.getByLabel('New subassembly name').fill('Drive module');
  await page.getByRole('button', { name: 'Create subassembly' }).click();
  await page.getByText(/Created subassembly Drive module/).waitFor();
  const driveModuleNode = assemblyPanel.getByRole('button', { name: 'Drive module' });
  await driveModuleNode.waitFor();
  await page.getByLabel('Reparent selected item to assembly').selectOption({ label: 'Drive module' });
  await page.getByRole('button', { name: 'Reparent selected' }).click();
  await page.getByText(/housing moved under Drive module/).waitFor();
  assert.equal(await housingNode.evaluate(element => element.parentElement.style.paddingLeft), '24px');
  await page.getByRole('button', { name: 'Undo' }).click();
  assert.equal(await housingNode.evaluate(element => element.parentElement.style.paddingLeft), '12px');

  await page.getByLabel('New subassembly name').fill('Outer frame');
  await page.getByRole('button', { name: 'Create subassembly' }).click();
  await page.getByText(/Created subassembly Outer frame/).waitFor();
  const outerFrameNode = assemblyPanel.getByRole('button', { name: 'Outer frame' });
  await outerFrameNode.waitFor();
  await driveModuleNode.click();
  await page.getByLabel('Reparent selected item to assembly').selectOption({ label: 'Outer frame' });
  await page.getByRole('button', { name: 'Reparent selected' }).click();
  await page.getByText(/Drive module moved under Outer frame/).waitFor();
  assert.equal(await driveModuleNode.evaluate(element => element.parentElement.style.paddingLeft), '24px');
  await page.getByRole('button', { name: 'Undo' }).click();
  assert.equal(await driveModuleNode.evaluate(element => element.parentElement.style.paddingLeft), '12px');
  await page.getByRole('button', { name: 'Undo' }).click();
  await outerFrameNode.waitFor({ state: 'detached' });

  await driveModuleNode.click();
  await page.getByRole('button', { name: 'Delete empty assembly' }).click();
  await page.getByText(/Deleted empty assembly Drive module/).waitFor();
  await driveModuleNode.waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Undo' }).click();
  await driveModuleNode.waitFor();
  await page.getByRole('button', { name: 'Undo' }).click();
  await driveModuleNode.waitFor({ state: 'detached' });

  // Image-to-3D sends the selected bytes to the local vision adapter and remains reviewable.
  await page.getByLabel('Design image').setInputFiles(floorPlanPath);
  await page.locator('#ai-image-reference-mm').fill('120');
  await page.getByRole('button', { name: 'Generate 3D draft from image' }).click();
  await page.locator('.ai-preview').waitFor({ state: 'visible' });
  assert.equal(lastImageDraftPayload.image_type, 'image/png');
  assert.equal(lastImageDraftPayload.model, 'gemma3:4b');
  assert.equal(lastImageDraftPayload.reference_dimension_mm, 120);
  assert.equal(await page.locator('#ref-mm').inputValue(), '120', 'Known longest extent must update workspace calibration');
  assert.match(await page.locator('.ai-preview').innerText(), /2 parts/);
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await page.getByText(/AI concept discarded/).waitFor();

  // Refinement sends the current validated parts as context and remains discardable.
  await page.locator('input[aria-label="Refine current assembly"]').check();
  await page.locator('textarea[aria-label="Design prompt"]').fill('Add a spring between the housing and shaft');
  await page.getByRole('button', { name: 'Generate revision' }).click();
  await page.locator('.ai-preview').waitFor({ state: 'visible' });
  assert.equal(lastDraftPayload.base_parts.length, 2, 'Refinement must include the current assembly parts');
  assert.equal(lastDraftPayload.conversation_history[0].role, 'user');
  assert.equal(lastDraftPayload.conversation_history[0].content, 'Design a two-part shaft coupling', 'Refinement must carry forward accepted conversational context');
  assert.equal(lastDraftPayload.base_parts[0].id, 'housing');
  await page.getByRole('button', { name: 'Discard draft' }).click();
  await page.getByText(/AI concept discarded/).waitFor();

  // Canonical scene save/open is a validated round trip.
  const sceneDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export scene' }).click();
  const sceneDownload = await sceneDownloadPromise;
  await sceneDownload.saveAs(scenePath);
  const sceneDocument = JSON.parse(await readFile(scenePath, 'utf8'));
  assert.equal(sceneDocument.format, 'holo-studio-scene');
  assert.equal(sceneDocument.version, 1);
  const exportedInspectionNote = sceneDocument.scene.entities.find(entity => entity.kind === 'annotation' && entity.attributes.text === 'Record final fit review before pilot handoff');
  assert.ok(exportedInspectionNote, 'Inspection notes must survive scene export');
  const housingPart = sceneDocument.scene.entities.find(entity => entity.kind === 'part' && entity.name.toLowerCase().includes('housing'));
  assert.ok(housingPart, 'The exported scene must retain the housing component');
  assert.ok(sceneDocument.scene.relationships.some(relationship => relationship.kind === 'references' && relationship.from === exportedInspectionNote.id && relationship.to === housingPart.id), 'Inspection note must reference the actual canonical housing entity ID');
  assert.equal(sceneDocument.scene.entities.filter(entity => entity.kind === 'part').length, 2);
  await page.locator('.project-panel input[type="file"]').nth(0).setInputFiles(scenePath);
  await page.getByText(/Opened AI concept:/).waitFor();

  // Manual primitive creation adds a canonical part and Undo restores the prior assembly.
  await page.getByLabel('New component name').fill('Manual spacer');
  await page.getByLabel('New component shape').selectOption('box');
  await page.getByLabel('New component size A mm').fill('30');
  await page.getByLabel('New component size B mm').fill('12');
  await page.getByLabel('New component size C mm').fill('8');
  await page.getByRole('button', { name: 'Add component to workspace' }).click();
  const manualSpacerNode = page.getByRole('button', { name: /Manual spacer/ });
  await manualSpacerNode.waitFor();
  await page.getByText(/Created Manual spacer as an editable parametric component/).waitFor();
  await page.getByRole('button', { name: 'Delete selected component' }).click();
  await manualSpacerNode.waitFor({ state: 'detached' });
  await page.getByText(/Deleted Manual spacer/).waitFor();
  await page.getByRole('button', { name: 'Undo' }).click();
  await manualSpacerNode.waitFor();

  // Fasteners must be selectable and editable in the same evidence-aware BOM inspector.
  const fastenerSceneDocument = structuredClone(sceneDocument);
  const fastenerSource = fastenerSceneDocument.scene.entities.find(entity => entity.kind === 'part');
  assert.ok(fastenerSource, 'The scene fixture must contain a source part for the fastener fixture');
  const fastenerEntity = structuredClone(fastenerSource);
  fastenerEntity.id = 'retaining-clip';
  fastenerEntity.kind = 'fastener';
  fastenerEntity.name = 'Retaining clip';
  fastenerEntity.attributes = { primitive: 'torus' };
  fastenerEntity.attributeEvidence = {};
  fastenerSceneDocument.scene.entities.push(fastenerEntity);
  if (fastenerEntity.parentId) {
    fastenerSceneDocument.scene.relationships.push({
      id: 'rel-test-retaining-clip',
      kind: 'contains',
      from: fastenerEntity.parentId,
      to: fastenerEntity.id
    });
  }
  await writeFile(fastenerScenePath, JSON.stringify(fastenerSceneDocument));
  await page.locator('.project-panel input[type="file"]').nth(0).setInputFiles(fastenerScenePath);
  await page.getByText(/Opened AI concept:/).waitFor();
  const fastenerNode = page.getByRole('button', { name: /Retaining clip/ });
  await fastenerNode.waitFor();
  await fastenerNode.click();
  await page.getByRole('textbox', { name: 'Part number' }).fill('CLIP-001');
  await page.getByLabel('Physical material', { exact: true }).selectOption('ABS');
  await page.getByLabel('Quantity per modeled component').fill('4');
  await page.getByLabel('Part number evidence').selectOption('observed');
  await page.getByLabel('Physical material evidence').selectOption('inferred');
  await page.getByRole('button', { name: 'Save BOM metadata' }).click();
  await page.getByText(/Saved BOM metadata for Retaining clip/).waitFor();
  await assemblyPanel.getByRole('button', { name: /Retaining clip · fastener ×4/ }).waitFor();
  await sourceRow.locator('label').filter({ hasText: 'Fastener spec' }).click();
  await page.getByLabel('Standard', { exact: true }).selectOption('ISO_4762');
  await page.getByLabel('Thread designation').fill('M6 × 1');
  await page.getByLabel('Nominal diameter (mm)').fill('6');
  await page.getByLabel('Nominal length (mm)').fill('25');
  await page.getByLabel('Grade / property class').fill('8.8');
  await page.getByLabel('Finish / coating').fill('Zinc plated');
  await page.getByLabel('Specification evidence', { exact: true }).selectOption('measured');
  await page.getByLabel('Finish / coating').fill('Zinc plated · passivated');
  assert.equal(await page.getByLabel('Specification evidence', { exact: true }).inputValue(), 'observed', 'Editing a measured specification must downgrade its evidence status');
  await page.getByLabel('Finish / coating').fill('Zinc plated');
  await page.getByLabel('Specification evidence', { exact: true }).selectOption('measured');
  await page.getByRole('button', { name: 'Save fastener specification' }).click();
  await page.getByText(/Saved typed fastener specification for Retaining clip/).waitFor();
  const fastenerBomDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export manufacturing BOM' }).click();
  const fastenerBomDownload = await fastenerBomDownloadPromise;
  const fastenerBomPath = join(temp, 'fastener-manufacturing-bom.csv');
  await fastenerBomDownload.saveAs(fastenerBomPath);
  const fastenerBomCsv = await readFile(fastenerBomPath, 'utf8');
  assert.match(fastenerBomCsv, /CLIP-001/);
  assert.match(fastenerBomCsv, /Retaining clip/);
  assert.match(fastenerBomCsv, /Retaining clip","8"/);
  assert.match(fastenerBomCsv, /inferred/);
  assert.match(fastenerBomCsv, /ISO_4762/);
  assert.match(fastenerBomCsv, /M6 × 1/);
  assert.match(fastenerBomCsv, /25/);
  assert.match(fastenerBomCsv, /8\.8/);
  assert.match(fastenerBomCsv, /Zinc plated/);
  assert.match(fastenerBomCsv, /screw-datasheet\.pdf|supplier-datasheet\.pdf/);
  const fastenerSceneDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export scene' }).click();
  const fastenerSceneDownload = await fastenerSceneDownloadPromise;
  await fastenerSceneDownload.saveAs(fastenerExportPath);
  const fastenerSceneExport = JSON.parse(await readFile(fastenerExportPath, 'utf8'));
  const savedFastener = fastenerSceneExport.scene.entities.find(entity => entity.id === 'retaining-clip');
  assert.equal(savedFastener.attributes.fastenerSpecification.standard, 'ISO_4762');
  assert.equal(savedFastener.attributes.fastenerSpecification.threadDesignation, 'M6 × 1');
  assert.equal(savedFastener.attributeEvidence.fastenerSpecification.status, 'measured');
  assert.equal(savedFastener.attributeEvidence.fastenerSpecification.sourceRefs.length, 1);

  // Import a self-contained GLB locally and export its draft mesh BOM.
  await page.locator('.asset-panel input[type="file"]').setInputFiles(fixturePath);
  await page.getByText(/Loaded fixture\.glb: 1 meshes, 1 triangles/).waitFor();
  const assetPanel = page.locator('.asset-panel');
  assert.match(await assetPanel.innerText(), /fixture\.glb/);
  assert.match(await assetPanel.innerText(), /Source units remain unspecified/);
  await assetPanel.getByLabel('Known longest bounding-box extent (mm)').fill('100');
  const meshAnalysis = assetPanel.getByTestId('imported-mesh-analysis');
  await meshAnalysis.waitFor();
  assert.match(await meshAnalysis.innerText(), /5000\.00 mm²/);
  assert.match(await meshAnalysis.innerText(), /Enclosed volume[\s\S]*Withheld/);
  assert.match(await meshAnalysis.innerText(), /Estimated mass[\s\S]*Unavailable/);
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
  await page.getByText(/Loaded assembly\.glb: 2 meshes, 2 triangles/).waitFor();
  const assemblyAssetPanel = page.locator('.asset-panel');
  await assemblyAssetPanel.getByLabel('Known longest bounding-box extent (mm)').fill('300');
  await page.getByRole('button', { name: 'Export calibrated GLB' }).waitFor();
  const surfaceMeasureControls = assemblyAssetPanel.getByTestId('surface-measure-controls');
  const surfaceMeasureButton = surfaceMeasureControls.getByRole('button', { name: 'Measure two surface points' });
  assert.equal(await surfaceMeasureButton.isEnabled(), true, 'A user-calibrated imported mesh should enable surface measurement');
  await surfaceMeasureButton.click();
  await surfaceMeasureControls.getByText('Click the first surface point in the 3D viewport.').waitFor();
  await surfaceMeasureControls.getByRole('button', { name: 'Cancel measurement' }).click();
  const sectionControls = page.getByTestId('section-controls');
  const sectionToggle = sectionControls.getByLabel('Enable section cut');
  await sectionToggle.check();
  await sectionControls.getByLabel('Section axis').selectOption('y');
  await sectionControls.getByLabel('Section offset').press('ArrowRight');
  assert.equal(await sectionToggle.isChecked(), true);
  assert.match(await sectionControls.innerText(), /Visual half-space clipping only/);
  await sectionToggle.uncheck();
  const assemblyRows = page.locator('.asset-tree-row');
  const assemblyWraps = page.locator('.asset-tree-row-wrap');
  assert.equal(await assemblyRows.count(), 2);
  await assemblyRows.nth(0).getByRole('button', { name: 'Hide' }).click();
  await assemblyRows.nth(0).getByRole('button', { name: 'Show' }).waitFor();
  await assemblyRows.nth(1).getByRole('button', { name: 'Isolate' }).click();
  await assemblyRows.nth(0).getByRole('button', { name: 'Show' }).waitFor();
  await assemblyRows.nth(1).getByRole('button', { name: 'Hide' }).waitFor();
  await assemblyRows.nth(0).getByRole('button', { name: 'Edit transform' }).click();
  const transformEditor = assemblyWraps.nth(0).getByTestId('asset-transform-editor');
  await transformEditor.getByLabel('Position X').fill('2.5');
  await transformEditor.getByLabel('Rotation Z').fill('15');
  await transformEditor.getByLabel('Scale X').fill('1.5');
  assert.equal(await transformEditor.getByLabel('Position X').inputValue(), '2.5');
  // Visibility and isolate operations must not erase local transform overrides.
  await assemblyRows.nth(0).getByRole('button', { name: 'Show' }).click();
  await assemblyRows.nth(0).getByRole('button', { name: 'Hide' }).waitFor();
  await assemblyRows.nth(0).getByRole('button', { name: 'Hide' }).click();
  await assemblyRows.nth(0).getByRole('button', { name: 'Show' }).waitFor();
  await assemblyRows.nth(0).getByRole('button', { name: 'Isolate' }).click();
  await assemblyRows.nth(1).getByRole('button', { name: 'Isolate' }).click();
  assert.equal(await transformEditor.getByLabel('Position X').inputValue(), '2.5');

  // Export a calibrated GLB from the visible transformed assembly.
  await assemblyRows.nth(0).getByRole('button', { name: 'Show' }).click();
  const glbDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export calibrated GLB' }).click();
  const glbDownload = await glbDownloadPromise;
  const exportedGlbPath = join(temp, 'edited-calibrated.glb');
  await glbDownload.saveAs(exportedGlbPath);
  const exportedGlb = await readFile(exportedGlbPath);
  assert.equal(exportedGlb.toString('ascii', 0, 4), 'glTF');
  assert.equal(exportedGlb.readUInt32LE(4), 2);
  const jsonLength = exportedGlb.readUInt32LE(12);
  assert.equal(exportedGlb.readUInt32LE(16), 0x4e4f534a);
  const exportedDocument = JSON.parse(exportedGlb.toString('utf8', 20, 20 + jsonLength).trim());
  const exportedMeshNodes = exportedDocument.nodes.filter(node => node.mesh !== undefined);
  assert.equal(exportedMeshNodes.length, 2, 'Both visible mesh nodes should be exported');
  const editedMeshNode = exportedMeshNodes.find(node => node.scale?.[0] === 1.5);
  assert.ok(editedMeshNode, 'Edited mesh scale should be present in exported GLB');
  assert.ok(Math.abs(editedMeshNode.translation[0] - 2.5) < 1e-6, 'Edited local translation should be present');
  assert.ok(Math.abs(editedMeshNode.rotation[2] - Math.sin(15 * Math.PI / 360)) < 1e-6, 'Edited local rotation should be present');
  await assemblyRows.nth(0).getByRole('button', { name: 'Hide' }).click();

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
  assert.deepEqual(portableManifest.assetOverrides, [{ path: '0/0', visible: false, position: [2.5, 0, 0], rotationDeg: [0, 0, 15], scale: [1.5, 1, 1] }]);

  await page.getByRole('button', { name: 'Remove model' }).click();
  assert.match(await assetPanel.innerText(), /No external asset loaded/);
  await page.locator('.project-panel input[type="file"]').nth(1).setInputFiles(portablePath);
  await page.getByText(/Opened roundtrip\.holo\.zip; scene and assembly\.glb asset verified/).waitFor();
  const restoredRows = page.locator('.asset-tree-row');
  const restoredWraps = page.locator('.asset-tree-row-wrap');
  assert.equal(await restoredRows.count(), 2);
  await restoredRows.nth(0).getByRole('button', { name: 'Show' }).waitFor();
  await restoredRows.nth(1).getByRole('button', { name: 'Hide' }).waitFor();
  await restoredRows.nth(0).getByRole('button', { name: 'Edit transform' }).click();
  const restoredEditor = restoredWraps.nth(0).getByTestId('asset-transform-editor');
  await restoredEditor.getByLabel('Position X').waitFor();
  assert.equal(await restoredEditor.getByLabel('Position X').inputValue(), '2.5');
  assert.equal(await restoredEditor.getByLabel('Rotation Z').inputValue(), '15');
  assert.equal(await restoredEditor.getByLabel('Scale X').inputValue(), '1.5');
  await page.getByRole('button', { name: 'Show all / reset' }).click();
  await restoredRows.nth(0).getByRole('button', { name: 'Hide' }).waitFor();
  await restoredRows.nth(0).getByRole('button', { name: 'Edit transform' }).click();
  const resetEditor = restoredWraps.nth(0).getByTestId('asset-transform-editor');
  assert.equal(await resetEditor.getByLabel('Position X').inputValue(), '0');
  assert.equal(await resetEditor.getByLabel('Rotation Z').inputValue(), '0');
  assert.equal(await resetEditor.getByLabel('Scale X').inputValue(), '1');
  await page.getByRole('button', { name: 'Remove model' }).click();

  // The property workspace remains available as a separate, honest prototype.
  await page.getByRole('tab', { name: 'Real-estate studio' }).click();
  await page.locator('.property-hud').waitFor();
  assert.match(await page.locator('.property-hud').innerText(), /PROPERTY PREVIEW|USER-TRACED PROPERTY DRAFT/);

  // Explicitly selected floor-plan image is sent to the local vision adapter for room suggestions.
  await page.locator('.evidence-panel input[type="file"]').nth(2).setInputFiles(floorPlanPath);
  await page.getByRole('button', { name: /Suggest rooms with local AI/ }).click();
  await page.getByText(/Local Gemma 3 suggested 1 room outline/).waitFor();
  assert.equal(propertyVisionPayload.image_type, 'image/png');
  assert.equal(propertyVisionPayload.image_name, 'floor-plan.png');
  assert.ok(propertyVisionPayload.image_base64.length > 0);
  await page.getByRole('button', { name: 'Add room suggestions' }).click();
  await page.locator('.plan-trace-room-list').getByText(/Living room/).waitFor();
  const vertexHandles = page.locator('.room-vertex-handle');
  assert.equal(await vertexHandles.count(), 4, 'Accepted room outline should expose four editable vertices');
  const vertexBox = await vertexHandles.first().boundingBox();
  await page.mouse.move(vertexBox.x + vertexBox.width / 2, vertexBox.y + vertexBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(vertexBox.x + vertexBox.width / 2 + 12, vertexBox.y + vertexBox.height / 2 + 8);
  await page.mouse.up();
  assert.equal(await vertexHandles.count(), 4, 'Dragging a vertex should preserve the editable polygon');

  // Calibrate from a user-known dimension, then build the geometric property draft.
  await page.getByRole('button', { name: /1 · Calibrate/ }).click();
  const planSvg = page.locator('.plan-trace-stage');
  const planBox = await planSvg.boundingBox();
  // The selected room's corner handles intercept clicks near the image edges; use the unobstructed top margin.
  await planSvg.click({ position: { x: planBox.width * 0.25, y: planBox.height * 0.02 } });
  await planSvg.click({ position: { x: planBox.width * 0.75, y: planBox.height * 0.02 } });
  const addMeasurementButton = page.getByRole('button', { name: 'Add scale measurement' });
  assert.equal(await addMeasurementButton.isEnabled(), true, 'Two calibration endpoints should enable scale measurement');
  await addMeasurementButton.click();
  await page.getByText('1 scale observation(s) recorded').waitFor();
  await page.getByRole('button', { name: /2 · Trace rooms/ }).click();
  await page.getByRole('button', { name: 'Build 3D property draft' }).click();
  await page.locator('.property-hud').getByText(/USER-TRACED PROPERTY DRAFT/).waitFor();

  // A supplied 3D scan can be previewed with orbit controls, then closed to return to the property draft.
  await page.locator('.evidence-panel input[type="file"]').nth(5).setInputFiles(fixturePath);
  await page.locator('.property-hud').getByText(/IMPORTED 3D SCAN PREVIEW/).waitFor();
  const scanAlignment = page.getByTestId('scan-alignment-controls');
  await scanAlignment.getByLabel('Known longest scan extent (mm)').fill('1000');
  await scanAlignment.getByLabel('Scan offset X (m)').fill('1.5');
  await scanAlignment.getByLabel('Scan rotation Y (degrees)').fill('30');
  await page.locator('.property-hud').getByText(/SCAN-TO-PLAN ALIGNMENT/).waitFor();
  assert.equal(await scanAlignment.getByLabel('Scan offset X (m)').inputValue(), '1.5');
  assert.match(await scanAlignment.innerText(), /Calibrated at 1\.000000 m per source unit/);
  const alignmentDownloadPromise = page.waitForEvent('download');
  await scanAlignment.getByRole('button', { name: 'Export alignment settings' }).click();
  const alignmentDownload = await alignmentDownloadPromise;
  const alignmentPath = join(temp, 'scan-alignment.json');
  await alignmentDownload.saveAs(alignmentPath);
  const alignmentDocument = JSON.parse(await readFile(alignmentPath, 'utf8'));
  assert.equal(alignmentDocument.format, 'holo-studio-property-scan-alignment');
  assert.equal(alignmentDocument.version, 1);
  assert.match(alignmentDocument.source.sha256, /^[a-f0-9]{64}$/);
  await scanAlignment.getByRole('button', { name: 'Reset alignment' }).click();
  assert.equal(await scanAlignment.getByLabel('Scan offset X (m)').inputValue(), '0');
  await scanAlignment.locator('input[type="file"]').setInputFiles(alignmentPath);
  await page.getByText(/Scan alignment restored/).waitFor();
  assert.equal(await scanAlignment.getByLabel('Scan offset X (m)').inputValue(), '1.5');
  assert.equal(await scanAlignment.getByLabel('Scan rotation Y (degrees)').inputValue(), '30');
  const propertyProjectDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save property project' }).click();
  const propertyProjectDownload = await propertyProjectDownloadPromise;
  const propertyProjectPath = join(temp, 'demo-property.holo-property');
  await propertyProjectDownload.saveAs(propertyProjectPath);
  const propertyProjectEntries = readStoredZip(new Uint8Array(await readFile(propertyProjectPath)));
  assert.equal(propertyProjectEntries.has('project.json'), true);
  assert.equal(propertyProjectEntries.size, 3, 'Project should include manifest, floor plan and scan bytes');
  const propertyProjectManifest = JSON.parse(new TextDecoder().decode(propertyProjectEntries.get('project.json')));
  assert.equal(propertyProjectManifest.format, 'holo-studio-property-project');
  assert.equal(propertyProjectManifest.propertyDraft.rooms.length, 1);
  assert.equal(propertyProjectManifest.traceSession.rooms.length, 1);
  assert.equal(propertyProjectManifest.traceSession.measurements.length, 1);
  assert.deepEqual(propertyProjectManifest.evidence.map(item => item.role).sort(), ['floor_plan', 'scan']);
  assert.equal(propertyProjectManifest.assets.length, 2);
  await page.getByRole('button', { name: 'Close scan preview' }).click();
  await page.locator('.property-hud').getByText(/USER-TRACED PROPERTY DRAFT/).waitFor();
  await page.locator('.evidence-panel input[type="file"]').nth(0).setInputFiles(propertyProjectPath);
  await page.getByText(/Opened Untitled property: 2 evidence file/).waitFor();
  await page.locator('.property-hud').getByText(/SCAN-TO-PLAN ALIGNMENT/).waitFor();
  const restoredScanAlignment = page.getByTestId('scan-alignment-controls');
  assert.equal(await restoredScanAlignment.getByLabel('Scan offset X (m)').inputValue(), '1.5');
  assert.equal(await restoredScanAlignment.getByLabel('Scan rotation Y (degrees)').inputValue(), '30');
  await page.locator('.plan-trace-editor').getByText(/Floor-plan reconstruction workspace/).waitFor();
  await page.locator('.plan-trace-room-list').getByText('Living').waitFor();
  await page.getByRole('button', { name: 'Close scan preview' }).click();
  await page.locator('.property-hud').getByText(/USER-TRACED PROPERTY DRAFT/).waitFor();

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
