const MIME_BY_ROLE = {
  floor_plan: new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  photo: new Set(['image/jpeg', 'image/png', 'image/webp']),
  scan: new Set(['model/gltf-binary', 'model/gltf+json', 'model/obj', 'model/stl', 'application/sla'])
};
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const SHA256_PATTERN = /^[a-fA-F0-9]{64}$/;

function validateItem(item, index, limits) {
  const label = `evidence[${index}]`;
  if (!item || typeof item !== 'object' || Array.isArray(item)) throw new TypeError(`${label} must be an object`);
  if (typeof item.id !== 'string' || !ID_PATTERN.test(item.id)) throw new TypeError(`${label}.id is invalid`);
  if (typeof item.name !== 'string' || !item.name.trim() || item.name.length > 240
      || item.name.includes('/') || item.name.includes('\\') || item.name === '.' || item.name === '..') {
    throw new TypeError(`${label}.name must be a safe basename`);
  }
  if (!Object.hasOwn(MIME_BY_ROLE, item.role) || !MIME_BY_ROLE[item.role].has(item.mimeType)) {
    throw new TypeError(`${label} has an unsupported role/MIME combination`);
  }
  if (!Number.isSafeInteger(item.sizeBytes) || item.sizeBytes <= 0 || item.sizeBytes > limits.maxFileBytes) {
    throw new RangeError(`${label}.sizeBytes is outside the allowed range`);
  }
  if (typeof item.sha256 !== 'string' || !SHA256_PATTERN.test(item.sha256)) {
    throw new TypeError(`${label}.sha256 must be a 64-character SHA-256 hex digest`);
  }
  if (item.notes !== undefined && (typeof item.notes !== 'string' || item.notes.length > 1000)) {
    throw new TypeError(`${label}.notes must be at most 1000 characters`);
  }
  return {
    id: item.id,
    name: item.name,
    role: item.role,
    mimeType: item.mimeType,
    sizeBytes: item.sizeBytes,
    sha256: item.sha256.toLowerCase(),
    provenance: { source: 'user_upload', status: 'observed' },
    ...(item.notes ? { notes: item.notes.trim() } : {})
  };
}

/**
 * Validate metadata for a user-selected property evidence set.
 * File bytes must be hashed and MIME-sniffed by the upload adapter before this call.
 * This function does not upload, parse or transmit any file.
 */
export function createPropertyEvidenceManifest(items, options = {}) {
  const limits = {
    maxFiles: options.maxFiles ?? 40,
    maxFileBytes: options.maxFileBytes ?? 100 * 1024 * 1024,
    maxTotalBytes: options.maxTotalBytes ?? 500 * 1024 * 1024
  };
  if (!Array.isArray(items) || items.length === 0 || items.length > limits.maxFiles) {
    throw new RangeError(`evidence must contain 1–${limits.maxFiles} items`);
  }
  if (![limits.maxFiles, limits.maxFileBytes, limits.maxTotalBytes].every(Number.isSafeInteger)
      || limits.maxFiles <= 0 || limits.maxFileBytes <= 0 || limits.maxTotalBytes <= 0) {
    throw new RangeError('manifest limits must be positive safe integers');
  }
  const ids = new Set();
  let totalBytes = 0;
  const assets = items.map((item, index) => {
    const asset = validateItem(item, index, limits);
    if (ids.has(asset.id)) throw new Error(`duplicate evidence ID: ${asset.id}`);
    ids.add(asset.id);
    totalBytes += asset.sizeBytes;
    if (!Number.isSafeInteger(totalBytes) || totalBytes > limits.maxTotalBytes) {
      throw new RangeError('total evidence size exceeds the allowed limit');
    }
    return asset;
  });
  const createdAt = options.createdAt ?? new Date().toISOString();
  if (typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt))) throw new TypeError('createdAt must be a valid ISO date string');
  const hashes = new Set();
  const duplicateHashes = [];
  for (const asset of assets) {
    if (hashes.has(asset.sha256)) duplicateHashes.push(asset.sha256);
    hashes.add(asset.sha256);
  }
  return {
    schema: 'holo-property-evidence/0.1',
    createdAt,
    assets,
    totalBytes,
    warnings: [...new Set(duplicateHashes)].map((hash) => `Duplicate file content detected (SHA-256 ${hash}).`)
  };
}
