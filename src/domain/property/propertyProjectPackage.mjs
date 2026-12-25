import { createStoredZip, readStoredZip, PROJECT_PACKAGE_LIMITS } from '../../projectPackage.mjs';
import { createPropertyEvidenceManifest } from './evidenceManifest.mjs';
import { validatePropertyGeometry } from './validatePropertyGeometry.mjs';
import { parsePropertyScanAlignmentDocument } from './scanAlignmentDocument.mjs';
import { createPropertyTraceSession } from './propertyTraceSession.mjs';

const FORMAT = 'holo-studio-property-project';
const VERSION = 1;
const MAX_MANIFEST_BYTES = 10 * 1024 * 1024;
const MAX_ASSETS = PROJECT_PACKAGE_LIMITS.maxEntries - 1;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

async function sha256(bytes) {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto SHA-256 is unavailable in this environment');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
}

function validateProjectIdentity(project) {
  if (!project || typeof project !== 'object' || Array.isArray(project)) throw new TypeError('Project metadata is required');
  if (typeof project.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(project.id)) throw new TypeError('Project ID is invalid');
  if (typeof project.name !== 'string' || !project.name.trim() || project.name.length > 120) throw new TypeError('Project name must be 1–120 characters');
  return { id: project.id, name: project.name.trim() };
}

function validatePropertyDraft(propertyDraft) {
  if (propertyDraft === null || propertyDraft === undefined) return null;
  const result = validatePropertyGeometry(propertyDraft);
  if (!result.valid) throw new Error(`Property geometry is invalid: ${result.errors.join('; ')}`);
  return structuredClone(propertyDraft);
}

function validateEvidence(evidence) {
  if (!Array.isArray(evidence) || evidence.length > 40) throw new RangeError('Property evidence must contain at most 40 items');
  if (evidence.length === 0) return [];
  return createPropertyEvidenceManifest(evidence).assets;
}

/**
 * Build a portable property-project ZIP containing validated project state and original evidence bytes.
 * All evidence bytes must be supplied; metadata-only placeholders are rejected rather than silently omitted.
 * @param {{project:{id:string,name:string},propertyDraft?:any,evidence?:any[],assets?:Array<{id:string,bytes:Uint8Array}>,scanAlignment?:any|null,traceSession?:any|null}} input
 */
export async function createPropertyProjectPackage({ project, propertyDraft = null, evidence = [], assets = [], scanAlignment = null, traceSession = null }) {
  const identity = validateProjectIdentity(project);
  const property = validatePropertyDraft(propertyDraft);
  const validatedTraceSession = createPropertyTraceSession(traceSession);
  const manifestEvidence = validateEvidence(evidence);
  if (!Array.isArray(assets) || assets.length !== manifestEvidence.length || assets.length > MAX_ASSETS) {
    throw new RangeError(`A portable package requires original bytes for every evidence item and supports at most ${MAX_ASSETS} evidence assets`);
  }
  const byId = new Map();
  for (const asset of assets) {
    if (!asset || typeof asset.id !== 'string' || byId.has(asset.id)) throw new TypeError('Evidence asset IDs must be unique');
    const bytes = asset.bytes instanceof Uint8Array ? asset.bytes : new Uint8Array(asset.bytes ?? []);
    byId.set(asset.id, bytes);
  }
  const entries = [];
  const assetRecords = [];
  for (let index = 0; index < manifestEvidence.length; index += 1) {
    const item = manifestEvidence[index];
    const bytes = byId.get(item.id);
    if (!bytes) throw new Error(`Original bytes are missing for evidence item ${item.id}`);
    if (bytes.byteLength !== item.sizeBytes) throw new Error(`Evidence byte length does not match metadata for ${item.name}`);
    const digest = await sha256(bytes);
    if (digest !== item.sha256) throw new Error(`Evidence SHA-256 does not match metadata for ${item.name}`);
    const path = `assets/evidence-${String(index + 1).padStart(2, '0')}.bin`;
    entries.push({ name: path, data: bytes });
    assetRecords.push({ id: item.id, path, sha256: digest, sizeBytes: bytes.byteLength });
  }
  if (byId.size !== manifestEvidence.length) throw new Error('Package contains unreferenced evidence bytes');

  let validatedAlignment = null;
  if (scanAlignment !== null) {
    const scan = manifestEvidence.find(item => item.role === 'scan' && item.sha256 === scanAlignment?.source?.sha256);
    if (!scan) throw new Error('Scan alignment must reference a scan included in this project package');
    validatedAlignment = parsePropertyScanAlignmentDocument(JSON.stringify(scanAlignment), scan.sha256);
  }

  const manifest = {
    format: FORMAT,
    schemaVersion: VERSION,
    savedAt: new Date().toISOString(),
    project: identity,
    propertyDraft: property,
    traceSession: validatedTraceSession,
    evidence: manifestEvidence,
    assets: assetRecords,
    scanAlignment: validatedAlignment
  };
  const manifestBytes = encoder.encode(JSON.stringify(manifest));
  if (manifestBytes.byteLength > MAX_MANIFEST_BYTES) throw new RangeError('Property project metadata exceeds the 10 MB limit');
  entries.unshift({ name: 'project.json', data: manifestBytes });
  return createStoredZip(entries);
}

/** Parse a project ZIP and verify every asset hash before returning any state to the caller. */
export async function parsePropertyProjectPackage(input) {
  const entries = readStoredZip(input);
  const manifestBytes = entries.get('project.json');
  if (!manifestBytes || manifestBytes.byteLength > MAX_MANIFEST_BYTES) throw new Error('Property project manifest is missing or oversized');
  let manifest;
  try { manifest = JSON.parse(decoder.decode(manifestBytes)); }
  catch { throw new Error('Property project manifest is not valid UTF-8 JSON'); }
  if (!manifest || manifest.format !== FORMAT || manifest.schemaVersion !== VERSION) throw new Error('Unsupported property project format or version');
  if (typeof manifest.savedAt !== 'string' || !Number.isFinite(Date.parse(manifest.savedAt))) throw new Error('Invalid property project save timestamp');

  const project = validateProjectIdentity(manifest.project);
  const propertyDraft = validatePropertyDraft(manifest.propertyDraft ?? null);
  const traceSession = createPropertyTraceSession(manifest.traceSession ?? null);
  const evidence = validateEvidence(manifest.evidence ?? []);
  if (!Array.isArray(manifest.assets) || manifest.assets.length !== evidence.length || manifest.assets.length > MAX_ASSETS) {
    throw new Error('Property project asset index does not match its evidence manifest');
  }
  const assets = [];
  const seenPaths = new Set(['project.json']);
  const seenIds = new Set();
  for (const record of manifest.assets) {
    if (!record || typeof record.id !== 'string' || seenIds.has(record.id)) throw new Error('Invalid or duplicate property asset ID');
    seenIds.add(record.id);
    const item = evidence.find(candidate => candidate.id === record.id);
    if (!item) throw new Error('Property asset references unknown evidence');
    if (typeof record.path !== 'string' || !/^assets\/evidence-[0-9]{2}\.bin$/.test(record.path) || seenPaths.has(record.path)) {
      throw new Error('Invalid or duplicate property asset path');
    }
    seenPaths.add(record.path);
    const bytes = entries.get(record.path);
    if (!bytes || bytes.byteLength !== item.sizeBytes || record.sizeBytes !== item.sizeBytes) throw new Error(`Missing or incorrectly sized property evidence: ${item.name}`);
    const digest = await sha256(bytes);
    if (digest !== item.sha256 || digest !== record.sha256) throw new Error(`Property evidence integrity check failed: ${item.name}`);
    assets.push({ id: item.id, bytes: new Uint8Array(bytes) });
  }
  if (entries.size !== seenPaths.size || [...entries.keys()].some(path => !seenPaths.has(path))) {
    throw new Error('Property project contains unreferenced archive entries');
  }

  let scanAlignment = null;
  if (manifest.scanAlignment !== null && manifest.scanAlignment !== undefined) {
    const scan = evidence.find(item => item.role === 'scan' && item.sha256 === manifest.scanAlignment?.source?.sha256);
    if (!scan) throw new Error('Property scan alignment does not match an included scan');
    scanAlignment = parsePropertyScanAlignmentDocument(JSON.stringify(manifest.scanAlignment), scan.sha256);
  }
  return {
    format: FORMAT,
    schemaVersion: VERSION,
    savedAt: manifest.savedAt,
    project,
    propertyDraft,
    traceSession,
    evidence,
    assets,
    scanAlignment
  };
}

export const PROPERTY_PROJECT_PACKAGE_LIMITS = Object.freeze({
  ...PROJECT_PACKAGE_LIMITS,
  maxManifestBytes: MAX_MANIFEST_BYTES,
  maxEvidenceAssets: MAX_ASSETS,
  maxEvidenceItems: 40
});
