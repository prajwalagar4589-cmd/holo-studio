import { createStoredZip, readStoredZip, PROJECT_PACKAGE_LIMITS } from '../../projectPackage.mjs';
import { parseSceneDocument, serializeSceneDocument } from './projectIO.mjs';
import { validateNodeOverrides } from '../../assetOverrides.mjs';

const FORMAT = 'holo-studio-portable-project';
const VERSION = 2;
const MANIFEST_PATH = 'manifest.json';
const SCENE_PATH = 'scene.holo-scene.json';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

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

async function sha256Hex(bytes) {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is required to verify portable project assets');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
}

/**
 * Package a validated canonical scene and, optionally, its original imported mesh file.
 * @param {any} scene
 * @param {File | null} [assetFile]
 */
export async function createPortableScenePackage(scene, assetFile = null, assetOverrides = []) {
  const sceneBytes = encoder.encode(serializeSceneDocument(scene));
  const validatedOverrides = validateNodeOverrides(assetOverrides);
  if (!assetFile && validatedOverrides.length) throw new Error('Imported-node overrides require an imported asset');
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

  const manifest = {
    format: FORMAT,
    version: VERSION,
    scenePath: SCENE_PATH,
    asset: assetManifest,
    assetOverrides: validatedOverrides
  };
  entries.push({ name: MANIFEST_PATH, data: encoder.encode(JSON.stringify(manifest)) });
  entries.push({ name: SCENE_PATH, data: sceneBytes });
  if (assetManifest && assetBytes) entries.push({ name: assetManifest.path, data: assetBytes });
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
    : ['format', 'version', 'scenePath', 'asset', 'assetOverrides'];
  exactKeys(manifest, manifestKeys, 'portable project manifest');
  if (manifest.format !== FORMAT || ![1, VERSION].includes(manifest.version) || manifest.scenePath !== SCENE_PATH) {
    throw new Error('Unsupported portable project format or version');
  }

  if (manifest.version === VERSION && !Array.isArray(manifest.assetOverrides)) throw new Error('Portable project asset overrides must be an array');
  const assetOverrides = manifest.version === 1 ? [] : validateNodeOverrides(manifest.assetOverrides);
  if (manifest.asset === null && assetOverrides.length) throw new Error('Imported-node overrides require an imported asset');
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

  if (archive.size !== expectedEntries.size || [...archive.keys()].some(name => !expectedEntries.has(name))) {
    throw new Error('Portable project contains unexpected or missing files');
  }
  const sceneBytes = archive.get(SCENE_PATH);
  if (!sceneBytes) throw new Error('Portable project scene is missing');
  const scene = parseSceneDocument(decoder.decode(sceneBytes));

  if (!assetManifest) return { scene, asset: null, assetOverrides };
  const assetBytes = archive.get(assetManifest.path);
  if (!assetBytes || assetBytes.byteLength !== assetManifest.sizeBytes) throw new Error('Portable project asset size does not match its manifest');
  const digest = await sha256Hex(assetBytes);
  if (digest !== assetManifest.sha256) throw new Error('Portable project asset SHA-256 verification failed');
  return {
    scene,
    asset: {
      name: assetManifest.name,
      bytes: new Uint8Array(assetBytes),
      sha256: assetManifest.sha256
    },
    assetOverrides
  };
}
