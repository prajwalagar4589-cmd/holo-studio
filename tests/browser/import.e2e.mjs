import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { readStoredZip } from '../../src/projectPackage.mjs';

const root = process.cwd();
const temp = await mkdtemp(join(tmpdir(), 'holo-studio-e2e-'));
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1'], {
  cwd: root,
  stdio: 'ignore',
  env: { ...process.env, CI: '1' }
});
let browser;

function makeGlb() {
  const json = {
    asset: { version: '2.0', generator: 'Holo Studio E2E fixture' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'FixturePart', mesh: 0 }],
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
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((value, i) => binary.writeFloatLE(value, i * 4));
  [0, 1, 2].forEach((value, i) => binary.writeUInt16LE(value, 36 + i * 2));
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

function makeInstancedGlb() {
  const json = {
    asset: { version: '2.0', generator: 'Holo Studio instancing E2E fixture' },
    extensionsUsed: ['EXT_mesh_gpu_instancing'],
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{
      name: 'RepeatedPart',
      mesh: 0,
      extensions: { EXT_mesh_gpu_instancing: { attributes: { TRANSLATION: 2 } } }
    }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    buffers: [{ byteLength: 68 }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 },
      { buffer: 0, byteOffset: 44, byteLength: 24, target: 34962 }
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
      { bufferView: 2, componentType: 5126, count: 2, type: 'VEC3' }
    ]
  };
  const jsonBytes = Buffer.from(JSON.stringify(json));
  const jsonPadding = (4 - jsonBytes.length % 4) % 4;
  const jsonChunk = Buffer.concat([jsonBytes, Buffer.alloc(jsonPadding, 0x20)]);
  const binary = Buffer.alloc(68);
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((value, i) => binary.writeFloatLE(value, i * 4));
  [0, 1, 2].forEach((value, i) => binary.writeUInt16LE(value, 36 + i * 2));
  [0, 0, 0, 3, 0, 0].forEach((value, i) => binary.writeFloatLE(value, 44 + i * 4));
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

function makeManyObj() {
  const lines = [];
  let vertex = 1;
  for (let index = 0; index < 101; index++) {
    const x = index * 2;
    lines.push(
      `o Part${String(index).padStart(3, '0')}`,
      `v ${x} 0 0`,
      `v ${x + 1} 0 0`,
      `v ${x} 1 0`,
      `f ${vertex} ${vertex + 1} ${vertex + 2}`
    );
    vertex += 3;
  }
  return lines.join('\n') + '\n';
}

function makeLargeObj() {
  const geometry = [
    'o LargeAssembly',
    'v 0 0 0',
    'v 1 0 0',
    'v 0 1 0',
    'f 1 2 3',
    ''
  ].join('\n');
  return geometry + '# portable sidecar fixture\n' + 'x'.repeat(6 * 1024 * 1024 + 256 * 1024) + '\n';
}

function makeBinaryStl() {
  const bytes = Buffer.alloc(134);
  bytes.write('Holo Studio E2E binary STL', 0, 'ascii');
  bytes.writeUInt32LE(1, 80);
  const values = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0];
  values.forEach((value, index) => bytes.writeFloatLE(value, 84 + index * 4));
  bytes.writeUInt16LE(0, 132);
  return bytes;
}

async function waitForServer(url) {
  for (let i = 0; i < 80; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error('Vite development server did not become ready');
}

async function importFixture(page, filePath, expectedFormat, expectedTriangles = 1) {
  await page.locator('input[type="file"]').nth(0).setInputFiles(filePath);
  await page.waitForFunction(() => {
    const headingVisible = [...document.querySelectorAll('h2')].some(node => node.textContent === 'Imported asset');
    const status = document.querySelector('.status-line')?.textContent ?? '';
    return headingVisible || status.startsWith('Import failed:');
  });
  const status = await page.locator('.status-line').innerText();
  if (status.startsWith('Import failed:')) throw new Error('Browser import failed for ' + basename(filePath) + ': ' + status);
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'visible' });
  await page.waitForFunction(name => document.querySelector('.status-line')?.textContent?.startsWith('Loaded ' + name + ':'), basename(filePath));
  const panel = page.locator('.panel-section').filter({
    has: page.getByRole('heading', { name: 'Imported asset' })
  });
  const panelText = await panel.innerText();
  assert.match(panelText, new RegExp(expectedFormat, 'i'));
  assert.match(panelText, new RegExp('Triangles\\s+' + expectedTriangles, 'i'));
  return panel;
}

async function rejectImportFixture(page, filePath) {
  await page.locator('input[type="file"]').nth(0).setInputFiles(filePath);
  await page.waitForFunction(() => document.querySelector('.status-line')?.textContent?.startsWith('Import failed:'));
  const status = await page.locator('.status-line').innerText();
  assert.match(status, /Import failed:/);
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'visible' });
}

try {
  const fixtures = {
    glb: join(temp, 'fixture.glb'),
    instancedGlb: join(temp, 'fixture-instanced.glb'),
    obj: join(temp, 'fixture.obj'),
    asciiStl: join(temp, 'fixture-ascii.stl'),
    binaryStl: join(temp, 'fixture-binary.stl'),
    invalidObj: join(temp, 'invalid.obj'),
    invalidProject: join(temp, 'invalid.holo.json'),
    manyObj: join(temp, 'many-parts.obj'),
    largeObj: join(temp, 'large-assembly.obj')
  };
  await writeFile(fixtures.glb, makeGlb());
  await writeFile(fixtures.instancedGlb, makeInstancedGlb());
  await writeFile(fixtures.obj, [
    'o Housing',
    'v 0 0 0', 'v 1 0 0', 'v 0 1 0', 'f 1 2 3',
    'o Bracket',
    'v 0 0 1', 'v 1 0 1', 'v 0 1 1', 'f 4 5 6',
    ''
  ].join('\n'));
  await writeFile(fixtures.asciiStl, [
    'solid fixture',
    'facet normal 0 0 1',
    'outer loop',
    'vertex 0 0 0',
    'vertex 1 0 0',
    'vertex 0 1 0',
    'endloop',
    'endfacet',
    'endsolid fixture',
    ''
  ].join('\n'));
  await writeFile(fixtures.binaryStl, makeBinaryStl());
  await writeFile(fixtures.invalidObj, 'this is not valid OBJ geometry\\n');
  await writeFile(fixtures.manyObj, makeManyObj());
  await writeFile(fixtures.largeObj, makeLargeObj());

  await waitForServer('http://127.0.0.1:5173');
  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader']
  });
  const page = await browser.newPage({ acceptDownloads: true });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('http://127.0.0.1:5173', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Holo Studio' }).waitFor();
  await page.route('http://127.0.0.1:8000/draft', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:5173',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    },
    body: JSON.stringify({
      schemaVersion: 1,
      source: 'ollama-local',
      model: 'gemma3:4b',
      parts: [
        { id: 'housing', size: [2, 12, 2], position: [0, 0, 0], color: '#246b9c', material: 'ABS' },
        { id: 'shaft', size: [0.8, 10, 0.8], position: [0, -11, 0], color: '#b8c1c8', material: 'Stainless steel' }
      ],
      warnings: ['Mocked local adapter response for UI contract testing.']
    })
  }));
  await page.locator('#ai-model').selectOption('gemma3:4b');
  await page.locator('#ai-prompt').fill('Design a two-part shaft coupling');
  await page.locator('#ai-generate').click();
  await page.waitForFunction(() => document.querySelector('.status-line')?.textContent?.includes('added 2 parametric draft parts'));
  const aiPartOptions = await page.locator('#part-select option').allTextContents();
  assert.equal(aiPartOptions.filter(value => value.startsWith('ai')).length, 2, 'Local AI draft should add two validated parts to the assembly');

  const glbPanel = await importFixture(page, fixtures.glb, 'GLB');
  const glbTree = page.locator('.import-tree');
  const glbNode = glbTree.getByRole('button', { name: /FixturePart/ });
  await glbNode.waitFor();
  await glbNode.click();
  await page.waitForFunction(() => document.querySelector('.import-tree button.selected') !== null);
  const glbSelectionText = await glbPanel.innerText();
  assert.match(glbSelectionText, /Selected node:\s*FixturePart/, 'Selected GLB tree node should be identified in the asset inspector: ' + glbSelectionText);
  await rejectImportFixture(page, fixtures.invalidObj);
  assert.match(await glbPanel.innerText(), /fixture\.glb/, 'Rejected file must not replace the active imported asset');
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'hidden' });

  const instancedPanel = await importFixture(page, fixtures.instancedGlb, 'GLB', 2);
  const instancedText = await instancedPanel.innerText();
  assert.ok(instancedText.includes(['Meshes / nodes', '2 / 3'].join('\n')), 'Instanced GLB should report two mesh instances across three scene nodes: ' + instancedText);
  assert.ok(instancedText.includes(['Vertices', '6'].join('\n')), 'Instanced GLB should report six effective vertices: ' + instancedText);
  assert.ok(instancedText.includes(['Dimensions · source units', '4.000 × 1.000 × 0.000'].join('\n')), 'Instance translations must contribute to world-space bounds: ' + instancedText);
  const instancedBomRow = page.locator('.bom-table tbody tr');
  assert.equal(await instancedBomRow.count(), 1);
  assert.equal(await instancedBomRow.locator('td').nth(0).innerText(), 'RepeatedPart');
  assert.equal(await instancedBomRow.locator('td').nth(1).innerText(), '2');
  assert.equal(await instancedBomRow.locator('td').nth(2).innerText(), '2');
  assert.equal(await instancedBomRow.locator('td').nth(3).innerText(), 'Visible');
  const bomDownloadPromise = page.waitForEvent('download');
  await page.locator('#bom-export').click();
  const bomDownload = await bomDownloadPromise;
  const bomPath = join(temp, 'instanced-bom.csv');
  await bomDownload.saveAs(bomPath);
  const bomCsv = await readFile(bomPath, 'utf8');
  assert.match(bomCsv, /RepeatedPart/);
  assert.match(bomCsv, /"2"/);

  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'hidden' });

  const objPanel = await importFixture(page, fixtures.obj, 'OBJ', 2);
  const tree = page.locator('.import-tree');
  const housingNode = tree.getByRole('button', { name: /Housing/ });
  await housingNode.waitFor();
  await tree.getByRole('button', { name: /Bracket/ }).waitFor();
  await housingNode.click();
  await page.waitForFunction(() => {
    const panel = [...document.querySelectorAll('.panel-section')].find(el => el.querySelector('h2')?.textContent === 'Imported asset');
    return panel?.textContent?.includes('Selected node: Housing');
  });
  await page.locator('#node-visibility-toggle').click();
  assert.equal(await page.locator('#node-visibility-toggle').innerText(), 'Show selected node');
  await page.locator('#node-position-x').fill('5');
  await page.locator('#node-rotation-z').fill('90');
  await page.locator('#node-scale-x').fill('2');
  await page.locator('#node-transform-apply').click();
  await page.waitForFunction(() => document.querySelector('.import-tree button[data-visible="false"]') !== null);
  const housingBomRow = page.locator('.bom-table tbody tr').filter({ hasText: 'Housing' });
  assert.match(await housingBomRow.innerText(), /Hidden/, 'Hidden components remain in the BOM with visibility marked');
  await page.locator('#node-edit-undo').click();
  await page.waitForFunction(() => document.querySelector('#node-position-x')?.value === '0');
  assert.equal(await page.locator('#node-visibility-toggle').innerText(), 'Show selected node', 'Undoing a transform should retain the prior visibility edit');
  await page.locator('#node-edit-redo').click();
  await page.waitForFunction(() => document.querySelector('#node-position-x')?.value === '5');
  await page.locator('#asset-reference').fill('25');
  await page.locator('#asset-material').selectOption('ABS');
  await page.waitForFunction(() => {
    const panel = [...document.querySelectorAll('.panel-section')].find(el => el.querySelector('h2')?.textContent === 'Imported asset');
    return panel?.textContent?.includes('Dimensions · mm');
  });
  const transformedPanelText = await objPanel.innerText();
  assert.match(transformedPanelText, /Dimensions · mm/);
  assert.ok(transformedPanelText.includes('125.000 × 50.000 × 25.000'), 'Component transforms must update calibrated assembly bounds without viewport-fit contamination: ' + transformedPanelText);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save project' }).click();
  const download = await downloadPromise;
  const projectPath = join(temp, 'roundtrip.holo.json');
  await download.saveAs(projectPath);
  const savedProjectDocument = JSON.parse(await readFile(projectPath, 'utf8'));
  assert.match(savedProjectDocument.asset.sourceSha256, /^[a-f0-9]{64}$/);
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'hidden' });
  await page.locator('input[type="file"]').nth(1).setInputFiles(projectPath);
  await page.waitForFunction(() => document.querySelector('.status-line')?.textContent?.includes('imported geometry restored'));
  const restoredPanel = page.locator('.panel-section').filter({
    has: page.getByRole('heading', { name: 'Imported asset' })
  });
  const restoredPanelText = await restoredPanel.innerText();
  assert.match(restoredPanelText, /fixture\.obj/);
  assert.match(restoredPanelText, /Dimensions · mm/);
  assert.ok(restoredPanelText.includes('125.000 × 50.000 × 25.000'), 'Reopened project should restore edited geometry metrics: ' + restoredPanelText);
  const restoredHousing = page.locator('.import-tree').getByRole('button', { name: /Housing/ });
  await restoredHousing.click();
  await page.waitForFunction(() => document.querySelector('#node-position-x')?.value === '5');
  assert.equal(await page.locator('#node-visibility-toggle').innerText(), 'Show selected node');
  assert.equal(await page.locator('#node-rotation-z').inputValue(), '90');
  assert.equal(await page.locator('#node-scale-x').inputValue(), '2');
  await page.locator('#node-edit-reset').click();
  await page.waitForFunction(() => document.querySelector('#node-position-x')?.value === '0');
  assert.equal(await page.locator('#node-visibility-toggle').innerText(), 'Hide selected node', 'Reset should restore original component visibility');

  const invalidDocument = JSON.parse(await readFile(projectPath, 'utf8'));
  invalidDocument.asset.sourceSha256 = '0'.repeat(64);
  await writeFile(fixtures.invalidProject, JSON.stringify(invalidDocument));
  await page.locator('input[type="file"]').nth(1).setInputFiles(fixtures.invalidProject);
  await page.waitForFunction(() => document.querySelector('.status-line')?.textContent?.includes('Embedded asset SHA-256'));
  assert.match(await restoredPanel.innerText(), /fixture\.obj/, 'Hash-mismatched project must not replace the active imported asset');

  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'hidden' });
  await importFixture(page, fixtures.asciiStl, 'STL');
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'hidden' });
  await importFixture(page, fixtures.binaryStl, 'STL');
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'hidden' });
  await importFixture(page, fixtures.manyObj, 'OBJ', 101);
  assert.equal(await page.locator('.import-tree button').count(), 100, 'Hierarchy should render a bounded first page');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('.import-tree').getByRole('button', { name: /Part100/ }).waitFor();
  await page.locator('#node-tree-search').fill('Part100');
  await page.locator('.import-tree').getByRole('button', { name: /Part100/ }).waitFor();
  assert.equal(await page.locator('.import-tree button').count(), 1, 'Hierarchy search must find components beyond the first 100 rows');

  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByRole('heading', { name: 'Imported asset' }).waitFor({ state: 'hidden' });
  await importFixture(page, fixtures.largeObj, 'OBJ', 1);
  const largeAssetPanel = page.locator('.panel-section').filter({ has: page.getByRole('heading', { name: 'Imported asset' }) });
  assert.match(await largeAssetPanel.innerText(), /large-assembly\.obj/);
  const portableDownloadPromise = page.waitForEvent('download');
  await page.locator('#save-portable-project').click();
  const portableDownload = await portableDownloadPromise;
  const portablePath = join(temp, 'large-project.holo.zip');
  await portableDownload.saveAs(portablePath);
  const portableBytes = new Uint8Array(await readFile(portablePath));
  const packageEntries = readStoredZip(portableBytes);
  assert.equal(packageEntries.has('project.holo.json'), true);
  assert.equal(packageEntries.has('assets/source.obj'), true);
  assert.equal(packageEntries.get('assets/source.obj').length, (await readFile(fixtures.largeObj)).length);
  const packageManifest = JSON.parse(new TextDecoder().decode(packageEntries.get('project.holo.json')));
  assert.equal(packageManifest.asset.externalPath, 'assets/source.obj');
  assert.match(packageManifest.asset.sourceSha256, /^[a-f0-9]{64}$/);
  const corruptedPortableBytes = portableBytes.slice();
  const sidecarLocalOffset = 30 + 'project.holo.json'.length + packageEntries.get('project.holo.json').length;
  const sidecarDataOffset = sidecarLocalOffset + 30 + 'assets/source.obj'.length;
  corruptedPortableBytes[sidecarDataOffset + 5] ^= 0xff;
  assert.throws(() => readStoredZip(corruptedPortableBytes), /checksum/);
  const corruptedPortablePath = join(temp, 'corrupted-large-project.holo.zip');
  await writeFile(corruptedPortablePath, corruptedPortableBytes);
  await page.locator('input[type="file"]').nth(1).setInputFiles(portablePath);
  await page.waitForFunction(() => document.querySelector('.status-line')?.textContent?.startsWith('Opened large-project.holo.zip.'));
  const packagedAssetPanel = page.locator('.panel-section').filter({ has: page.getByRole('heading', { name: 'Imported asset' }) });
  assert.match(await packagedAssetPanel.innerText(), /large-assembly\.obj/);
  assert.match(await packagedAssetPanel.innerText(), /SHA-256/);
  await page.locator('input[type="file"]').nth(1).setInputFiles(corruptedPortablePath);
  await page.waitForFunction(() => document.querySelector('.status-line')?.textContent?.includes('checksum failed'));
  assert.match(await packagedAssetPanel.innerText(), /large-assembly\.obj/, 'Corrupted package must not replace the active asset');

  assert.deepEqual(pageErrors, [], 'Browser runtime errors: ' + pageErrors.join('; '));
  process.stdout.write('Browser E2E passed: import/edit/BOM, project JSON integrity, large-asset portable ZIP round-trip and hierarchy search.\n');
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
  await rm(temp, { recursive: true, force: true });
}
