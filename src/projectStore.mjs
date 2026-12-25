import { validateParts } from './scene.mjs';
import { MATERIALS } from './manufacturing.mjs';
import { validateNodeOverrides } from './assetOverrides.mjs';

const FORMAT = 'holo-studio-project';
const VERSION = 1;
const MAX_FILE_BYTES = 10_000_000;

function vector(value, label, positive = false) {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) {
    throw new Error(`Invalid ${label} vector`);
  }
  if (positive && value.some(n => n <= 0)) throw new Error(`Invalid ${label} vector`);
  return [...value];
}

function validateWorkspace(workspace, parts) {
  if (!workspace || typeof workspace !== 'object' || Array.isArray(workspace)) throw new Error('Invalid workspace state');
  const ids = new Set(parts.map(part => part.id));
  const selected = workspace.selected ?? '';
  if (typeof selected !== 'string' || (selected && !ids.has(selected))) throw new Error('Selected part does not exist');
  if (typeof workspace.exploded !== 'boolean') throw new Error('Invalid exploded-view setting');
  if (!Number.isFinite(workspace.refMm) || workspace.refMm < 1 || workspace.refMm > 5000) throw new Error('Calibration must be between 1 and 5000 mm');

  const variants = workspace.variants ?? [];
  if (!Array.isArray(variants) || variants.length > 1000) throw new Error('Invalid variants');
  const variantIds = new Set();
  for (const variant of variants) {
    if (!variant || !Number.isSafeInteger(variant.id) || variant.id < 1 || variantIds.has(variant.id)) throw new Error('Invalid variant ID');
    variantIds.add(variant.id);
    if (typeof variant.name !== 'string' || !variant.name.trim() || variant.name.length > 100) throw new Error('Invalid variant name');
    if (!ids.has(variant.part)) throw new Error('Variant references an unknown part');
    vector(variant.scale, 'variant scale', true).forEach(n => { if (n > 10) throw new Error('Variant scale exceeds limit'); });
    if (!Object.hasOwn(MATERIALS, variant.material)) throw new Error('Unknown variant material');
    vector(variant.dims, 'variant dimensions', true);
    if (!Number.isFinite(variant.mass) || variant.mass < 0) throw new Error('Invalid variant mass');
  }

  const measures = workspace.measures ?? [];
  if (!Array.isArray(measures) || measures.length > 10000) throw new Error('Invalid measurements');
  const measureIds = new Set();
  for (const measure of measures) {
    if (!measure || !Number.isSafeInteger(measure.id) || measure.id < 1 || measureIds.has(measure.id)) throw new Error('Invalid measurement ID');
    measureIds.add(measure.id);
    vector(measure.a, 'measurement start');
    vector(measure.b, 'measurement end');
    if (!Number.isFinite(measure.mm) || measure.mm <= 0) throw new Error('Invalid measurement length');
  }

  const envelope = workspace.buildEnvelope ?? { x: '', y: '', z: '' };
  if (!envelope || typeof envelope !== 'object') throw new Error('Invalid build envelope');
  for (const axis of ['x', 'y', 'z']) {
    const value = envelope[axis] ?? '';
    if (typeof value !== 'string' || value.length > 24 || (value.trim() && (!Number.isFinite(Number(value)) || Number(value) <= 0))) {
      throw new Error(`Invalid build envelope ${axis.toUpperCase()}`);
    }
  }

  return {
    selected,
    exploded: workspace.exploded,
    refMm: workspace.refMm,
    variants: variants.map(v => ({ ...v, scale: [...v.scale], dims: [...v.dims] })),
    measures: measures.map(m => ({ ...m, a: [...m.a], b: [...m.b] })),
    buildEnvelope: { x: envelope.x ?? '', y: envelope.y ?? '', z: envelope.z ?? '' }
  };
}


function validateEmbeddedAsset(asset) {
  if (asset === null || asset === undefined) return null;
  if (typeof asset !== 'object' || Array.isArray(asset)) throw new Error('Invalid embedded asset');
  if (typeof asset.name !== 'string' || !asset.name.trim() || asset.name.length > 255) throw new Error('Invalid embedded asset name');
  const hasDataUrl = asset.dataUrl !== undefined;
  const hasExternalPath = asset.externalPath !== undefined;
  if (hasDataUrl === hasExternalPath) throw new Error('Asset must have exactly one embedded data URL or package sidecar path');
  if (hasDataUrl && (typeof asset.dataUrl !== 'string' || asset.dataUrl.length > 8_500_000 || !/^data:[^,]*;base64,/.test(asset.dataUrl))) {
    throw new Error('Invalid or oversized embedded asset data');
  }
  const externalPath = asset.externalPath;
  if (hasExternalPath && (typeof externalPath !== 'string' || !/^assets\/[a-zA-Z0-9._-]+$/.test(externalPath) || externalPath.includes('..'))) {
    throw new Error('Invalid external asset package path');
  }
  const referenceMm = asset.referenceMm ?? '';
  if (typeof referenceMm !== 'string' || referenceMm.length > 24 || (referenceMm.trim() && (!Number.isFinite(Number(referenceMm)) || Number(referenceMm) <= 0 || Number(referenceMm) > 5000))) {
    throw new Error('Invalid embedded asset calibration');
  }
  const material = asset.material ?? '';
  if (typeof material !== 'string' || (material && !Object.hasOwn(MATERIALS, material))) throw new Error('Invalid embedded asset material');
  const nodeOverrides = validateNodeOverrides(asset.nodeOverrides ?? []);
  const sourceSha256 = asset.sourceSha256;
  if (sourceSha256 !== undefined && (typeof sourceSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(sourceSha256))) {
    throw new Error('Invalid embedded asset SHA-256 hash');
  }
  return {
    name: asset.name,
    ...(hasDataUrl ? { dataUrl: asset.dataUrl } : {}),
    ...(hasExternalPath ? { externalPath } : {}),
    referenceMm,
    material,
    nodeOverrides,
    ...(sourceSha256 ? { sourceSha256 } : {})
  };
}

export function createProjectDocument({ parts, workspace, asset = null }) {
  validateParts(parts);
  const embeddedAsset = validateEmbeddedAsset(asset);
  return {
    format: FORMAT,
    schemaVersion: VERSION,
    savedAt: new Date().toISOString(),
    scene: { parts: structuredClone(parts) },
    workspace: validateWorkspace(workspace, parts),
    asset: embeddedAsset
  };
}

export function parseProjectDocument(input) {
  let document = input;
  if (typeof input === 'string') {
    if (!input.length || input.length > MAX_FILE_BYTES || new TextEncoder().encode(input).byteLength > MAX_FILE_BYTES) throw new Error('Project file is empty or exceeds the 10 MB limit');
    try { document = JSON.parse(input); } catch { throw new Error('Project file is not valid JSON'); }
  }
  if (!document || typeof document !== 'object' || Array.isArray(document)) throw new Error('Invalid project document');
  if (document.format !== FORMAT || document.schemaVersion !== VERSION) throw new Error('Unsupported Holo Studio project format or version');
  if (typeof document.savedAt !== 'string' || !Number.isFinite(Date.parse(document.savedAt))) throw new Error('Invalid project save timestamp');
  if (!document.scene || typeof document.scene !== 'object') throw new Error('Project is missing its scene');
  validateParts(document.scene.parts);
  const workspace = validateWorkspace(document.workspace, document.scene.parts);
  const asset = document.asset ?? null;
  const embeddedAsset = validateEmbeddedAsset(asset);
  return {
    format: FORMAT,
    schemaVersion: VERSION,
    savedAt: document.savedAt,
    scene: { parts: structuredClone(document.scene.parts) },
    workspace,
    asset: embeddedAsset
  };
}

export function serializeProjectDocument(state) {
  const serialized = JSON.stringify(createProjectDocument(state), null, 2);
  if (serialized.length > MAX_FILE_BYTES || new TextEncoder().encode(serialized).byteLength > MAX_FILE_BYTES) {
    throw new Error('Project exceeds the 10 MB reopen limit. Reduce embedded asset size or remove measurements before saving.');
  }
  return serialized;
}
