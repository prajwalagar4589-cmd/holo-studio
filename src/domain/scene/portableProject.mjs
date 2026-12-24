import { createStoredZip, readStoredZip, PROJECT_PACKAGE_LIMITS } from '../../projectPackage.mjs';
import { parseSceneDocument, serializeSceneDocument } from './projectIO.mjs';
import { validateNodeOverrides } from '../../assetOverrides.mjs';

const FORMAT = 'holo-studio-portable-project';
const VERSION = 3;
const MANIFEST_PATH = 'manifest.json';
const SCENE_PATH = 'scene.holo-scene.json';
const MAX_EVIDENCE_FILES = 7;
const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const EVIDENCE_TYPES = {
  pdf: { mediaType: 'application/pdf', kind: 'source_document' },
  png: { mediaType: 'image/png', kind: 'source_image' },
  jpg: { mediaType: 'image/jpeg', kind: 'source_image' },
  jpeg: { mediaType: 'image/jpeg', kind: 'source_image' },
  txt: { mediaType: 'text/plain', kind: 'source_document' },
  csv: { mediaType: 'text/csv', kind: 'source_document' },
  docx: { mediaType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', kind: 'source_document' },
  xlsx: { mediaType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', kind: 'source_document' }
};

function exactKeys(value, allowed, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
      || Object.keys(value).some(key => !allowed.includes(key))) {
    throw new Error(`Invalid ${label} fields`);
  }
}

function assetExtension(name) {
  if (typeof name !== 'string' || !name.trim() || name.includes('/') || name.includes('\\') || name.length > 255) {
    throw new Error('Asset name must be a simple local filename');
  }
  const match = name.toLowerCase().match(/\.([a-z0-9]+)$/);
  const extension = match?.[1] ?? '';
  if (!['glb', 'gltf', 'obj', 'stl'].includes(extension)) throw new Error('Portable projects support GLB, glTF, OBJ and STL assets only');
  return extension;
}

function evidenceFileInfo(name) {
  if (typeof name !== 'string' || !name.trim() || name.includes('/') || name.includes('\\') || name.length > 255) {
    throw new Error('Evidence filename must be a simple local filename');
  }
  const extension = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? '';
  const info = EVIDENCE_TYPES[extension];
  if (!info) throw new Error('Evidence files must be PDF, PNG, JPG, TXT, CSV, DOCX or XLSX');
  const safeName = name.replace(/[^a-z0-9._-]+/gi, '_');
  return { extension, safeName, ...info };
}

async function sha256Hex(bytes) {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is required to verify portable project assets');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
}

/**
 * Package a validated canonical scene, optional imported mesh and evidence source files.
 * @param {any} scene
 * @param {File | null} [assetFile]
 * @param {any[]} [assetOverrides]
 * @param {{assetId:string,file:File}[]} [evidenceFiles]
 */
export async function createPortableScenePackage(scene, assetFile = null, assetOverrides = [], evidenceFiles = []) {
  const sceneBytes = encoder.encode(serializeSceneDocument(scene));
  const validatedOverrides = validateNodeOverrides(assetOverrides);
  if (!assetFile && validatedOverrides.length) throw new Error('Imported-node overrides require an imported asset');
  if (!Array.isArray(evidenceFiles) || evidenceFiles.length > MAX_EVIDENCE_FILES) {
    throw new RangeError(`Portable projects support at most ${MAX_EVIDENCE_FILES} evidence files`);
  }
  const entries = [];
  let assetManifest = null;
  let assetBytes = null;

  if (assetFile) {
    const extension = assetExtension(assetFile.name);
    if (!Number.isSafeInteger(assetFile.size) || assetFile.size <= 0 || assetFile.size > PROJECT_PACKAGE_LIMITS.maxEntryBytes) {
      throw new RangeError('Imported asset must be between 1 byte and 50 MB for portable packaging');
    }
    assetBytes = new Uint8Array(await assetFile.arrayBuffer());
    if (assetBytes.byteLength !== assetFile.size) throw new Error('Imported asset byte length changed while packaging');
    const path = `assets/source.${extension}`;
    assetManifest = {
      name: assetFile.name,
      path,
      sizeBytes: assetBytes.byteLength,
      sha256: await sha256Hex(assetBytes)
    };
  }

  const seenEvidenceIds = new Set();
  const evidenceManifest = [];
  const evidenceEntries = [];
  for (const [index, item] of evidenceFiles.entries()) {
    if (!item || typeof item.assetId !== 'string' || !item.assetId || !item.file) {
      throw new Error('Each evidence attachment must include an assetId and File');
    }
    if (seenEvidenceIds.has(item.assetId)) throw new Error('Duplicate evidence asset attachment');
    seenEvidenceIds.add(item.assetId);
    const sceneAsset = scene.assets.find(asset => asset.id === item.assetId);
    if (!sceneAsset || !['source_document', 'source_image'].includes(sceneAsset.kind)
        || sceneAsset.uri !== `evidence://${item.assetId}`) {
      throw new Error(`Evidence attachment ${item.assetId} is not declared as a portable scene asset`);
    }
    const info = evidenceFileInfo(item.file.name);
    if (sceneAsset.kind !== info.kind || sceneAsset.mediaType !== info.mediaType) {
      throw new Error(`Evidence attachment ${item.file.name} does not match its scene asset kind/media type`);
    }
    if (item.file.type && item.file.type !== info.mediaType) {
      throw new Error(`Evidence attachment ${item.file.name} has an unexpected media type`);
    }
    if (!Number.isSafeInteger(item.file.size) || item.file.size <= 0 || item.file.size > MAX_EVIDENCE_BYTES) {
      throw new RangeError('Each evidence file must be between 1 byte and 10 MB');
    }
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    if (bytes.byteLength !== item.file.size) throw new Error('Evidence file byte length changed while packaging');
    const path = `evidence/${index + 1}-${info.safeName}`;
    const record = {
      assetId: item.assetId,
      name: item.file.name,
      path,
      sizeBytes: bytes.byteLength,
      sha256: await sha256Hex(bytes),
      mediaType: info.mediaType,
      kind: info.kind
    };
    evidenceManifest.push(record);
    evidenceEntries.push({ name: path, data: bytes });
  }

  const attachedEvidenceIds = new Set(evidenceManifest.map(record => record.assetId));
  if (scene.assets.some(asset => asset.uri.startsWith('evidence://') && !attachedEvidenceIds.has(asset.id))) {
    throw new Error('Portable scene is missing bytes for a declared evidence asset');
  }

  const manifest = {
    format: FORMAT,
    version: VERSION,
    scenePath: SCENE_PATH,
    asset: assetManifest,
    assetOverrides: validatedOverrides,
    evidenceFiles: evidenceManifest
  };
  entries.push({ name: MANIFEST_PATH, data: encoder.encode(JSON.stringify(manifest)) });
  entries.push({ name: SCENE_PATH, data: sceneBytes });
  if (assetManifest && assetBytes) entries.push({ name: assetManifest.path, data: assetBytes });
  entries.push(...evidenceEntries);
  return createStoredZip(entries);
}

/** Read and validate the complete package before returning scene or asset bytes to the caller. */
export async function openPortableScenePackage(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength > PROJECT_PACKAGE_LIMITS.maxPackageBytes) throw new RangeError('Portable project exceeds the 60 MB package limit');
  const archive = readStoredZip(bytes);
  const manifestBytes = archive.get(MANIFEST_PATH);
  if (!manifestBytes || manifestBytes.byteLength > 64 * 1024) throw new Error('Portable project manifest is missing or oversized');

  let manifest;
  try { manifest = JSON.parse(decoder.decode(manifestBytes)); } catch { throw new Error('Portable project manifest is invalid JSON'); }
  const manifestKeys = manifest?.version === 1
    ? ['format', 'version', 'scenePath', 'asset']
    : manifest?.version === 2
      ? ['format', 'version', 'scenePath', 'asset', 'assetOverrides']
      : ['format', 'version', 'scenePath', 'asset', 'assetOverrides', 'evidenceFiles'];
  exactKeys(manifest, manifestKeys, 'portable project manifest');
  if (manifest.format !== FORMAT || ![1, 2, VERSION].includes(manifest.version) || manifest.scenePath !== SCENE_PATH) {
    throw new Error('Unsupported portable project format or version');
  }

  if (manifest.version >= 2 && !Array.isArray(manifest.assetOverrides)) throw new Error('Portable project asset overrides must be an array');
  const assetOverrides = manifest.version === 1 ? [] : validateNodeOverrides(manifest.assetOverrides);
  if (manifest.asset === null && assetOverrides.length) throw new Error('Imported-node overrides require an imported asset');
  const evidenceManifest = manifest.version >= 3 ? manifest.evidenceFiles : [];
  if (!Array.isArray(evidenceManifest) || evidenceManifest.length > MAX_EVIDENCE_FILES) {
    throw new Error('Portable project evidence file manifest is invalid');
  }

  const expectedEntries = new Set([MANIFEST_PATH, SCENE_PATH]);
  let assetManifest = null;
  if (manifest.asset !== null) {
    exactKeys(manifest.asset, ['name', 'path', 'sizeBytes', 'sha256'], 'portable asset manifest');
    const extension = assetExtension(manifest.asset.name);
    if (manifest.asset.path !== `assets/source.${extension}`
        || !Number.isSafeInteger(manifest.asset.sizeBytes)
        || manifest.asset.sizeBytes <= 0
        || manifest.asset.sizeBytes > PROJECT_PACKAGE_LIMITS.maxEntryBytes
        || typeof manifest.asset.sha256 !== 'string'
        || !/^[a-f0-9]{64}$/.test(manifest.asset.sha256)) {
      throw new Error('Portable asset manifest is invalid');
    }
    assetManifest = manifest.asset;
    expectedEntries.add(assetManifest.path);
  }

  const sceneBytes = archive.get(SCENE_PATH);
  if (!sceneBytes) throw new Error('Portable project scene is missing');
  const scene = parseSceneDocument(decoder.decode(sceneBytes));
  const sceneAssetById = new Map(scene.assets.map(asset => [asset.id, asset]));
  const seenEvidenceIds = new Set();
  const evidenceFilesResult = [];

  for (const [index, record] of evidenceManifest.entries()) {
    exactKeys(record, ['assetId', 'name', 'path', 'sizeBytes', 'sha256', 'mediaType', 'kind'], 'evidence file manifest');
    if (typeof record.assetId !== 'string' || !record.assetId || seenEvidenceIds.has(record.assetId)) {
      throw new Error('Evidence file manifest assetId is invalid or duplicated');
    }
    seenEvidenceIds.add(record.assetId);
    const info = evidenceFileInfo(record.name);
    const expectedPath = `evidence/${index + 1}-${info.safeName}`;
    if (record.path !== expectedPath
        || !Number.isSafeInteger(record.sizeBytes)
        || record.sizeBytes <= 0
        || record.sizeBytes > MAX_EVIDENCE_BYTES
        || typeof record.sha256 !== 'string'
        || !/^[a-f0-9]{64}$/.test(record.sha256)
        || record.mediaType !== info.mediaType
        || record.kind !== info.kind) {
      throw new Error('Evidence file manifest is invalid');
    }
    const sceneAsset = sceneAssetById.get(record.assetId);
    if (!sceneAsset || sceneAsset.kind !== record.kind || sceneAsset.mediaType !== record.mediaType
        || sceneAsset.uri !== `evidence://${record.assetId}`) {
      throw new Error('Evidence file does not match a declared scene asset');
    }
    expectedEntries.add(record.path);
    const evidenceBytes = archive.get(record.path);
    if (!evidenceBytes || evidenceBytes.byteLength !== record.sizeBytes) {
      throw new Error('Evidence file size does not match its manifest');
    }
    const digest = await sha256Hex(evidenceBytes);
    if (digest !== record.sha256 || (sceneAsset.sha256 && sceneAsset.sha256 !== digest)) {
      throw new Error('Evidence file SHA-256 verification failed');
    }
    evidenceFilesResult.push({
      assetId: record.assetId,
      name: record.name,
      bytes: new Uint8Array(evidenceBytes),
      sha256: record.sha256,
      mediaType: record.mediaType,
      kind: record.kind
    });
  }

  const attachedEvidenceIds = new Set(evidenceManifest.map(record => record.assetId));
  if (scene.assets.some(asset => asset.uri.startsWith('evidence://') && !attachedEvidenceIds.has(asset.id))) {
    throw new Error('Portable project is missing bytes for a declared evidence asset');
  }

  if (archive.size !== expectedEntries.size || [...archive.keys()].some(name => !expectedEntries.has(name))) {
    throw new Error('Portable project contains unexpected or missing files');
  }

  let asset = null;
  if (assetManifest) {
    const assetBytes = archive.get(assetManifest.path);
    if (!assetBytes || assetBytes.byteLength !== assetManifest.sizeBytes) throw new Error('Portable asset size does not match its manifest');
    const digest = await sha256Hex(assetBytes);
    if (digest !== assetManifest.sha256) throw new Error('Portable asset SHA-256 verification failed');
    asset = {
      name: assetManifest.name,
      bytes: new Uint8Array(assetBytes),
      sha256: assetManifest.sha256
    };
  }
  return { scene, asset, assetOverrides, evidenceFiles: evidenceFilesResult };
}
