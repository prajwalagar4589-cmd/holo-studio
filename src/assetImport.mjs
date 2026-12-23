const MAX_ASSET_BYTES = 50 * 1024 * 1024;
const FORMATS = new Set(['glb', 'gltf', 'obj', 'stl']);
const MIME_BY_FORMAT = {
  glb: new Set(['model/gltf-binary', 'application/octet-stream']),
  gltf: new Set(['model/gltf+json', 'application/json', 'text/plain', 'application/octet-stream']),
  obj: new Set(['model/obj', 'text/plain', 'application/octet-stream', 'application/x-tgif']),
  stl: new Set(['model/stl', 'application/sla', 'application/octet-stream', 'text/plain'])
};

function extensionOf(name) {
  const match = typeof name === 'string' && name.toLowerCase().match(/\.([a-z0-9]+)$/);
  return match?.[1] ?? '';
}

/**
 * Conservative local-only preflight. This does not parse geometry or load assets.
 * It rejects ambiguous formats and remote glTF resource references before a loader
 * is allowed to process the file.
 */
export function preflightAsset({ name, size, mimeType = '', bytes, text } = {}) {
  if (typeof name !== 'string' || !name.trim() || name.includes('\\') || name.includes('/') || name === '.' || name === '..') {
    throw new Error('Asset must have a simple local filename');
  }
  const format = extensionOf(name);
  if (!FORMATS.has(format)) throw new Error('Unsupported asset format; choose GLB, glTF, OBJ or STL');
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_ASSET_BYTES) throw new Error('Asset must be between 1 byte and 50 MB');
  if (mimeType && !MIME_BY_FORMAT[format].has(mimeType.toLowerCase())) throw new Error('File MIME type does not match its extension');

  const data = bytes instanceof Uint8Array ? bytes : null;
  if (format === 'glb') {
    if (!data || data.length < 12 || String.fromCharCode(...data.subarray(0, 4)) !== 'glTF') {
      throw new Error('GLB header is missing or invalid');
    }
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    if (view.getUint32(4, true) !== 2) throw new Error('Only GLB version 2 is accepted');
    if (view.getUint32(8, true) !== size) throw new Error('GLB declared length does not match file size');
  }

  if (format === 'gltf') {
    if (typeof text !== 'string' || text.length > MAX_ASSET_BYTES) throw new Error('glTF JSON text is required');
    let document;
    try { document = JSON.parse(text); } catch { throw new Error('glTF file is not valid JSON'); }
    if (!document || document.asset?.version !== '2.0') throw new Error('Only glTF 2.0 is accepted');
    const uris = [
      ...(Array.isArray(document.buffers) ? document.buffers : []),
      ...(Array.isArray(document.images) ? document.images : [])
    ].map(item => item?.uri).filter(uri => uri !== undefined);
    if (uris.some(uri => typeof uri !== 'string' || !uri.startsWith('data:'))) {
      throw new Error('External glTF resources are blocked; use a self-contained file');
    }
  }

  if ((format === 'obj' || format === 'stl') && typeof text !== 'string' && !data) {
    throw new Error(`${format.toUpperCase()} file content is required`);
  }
  if (format === 'obj' && typeof text === 'string' && !/^\s*(#|v\s|o\s|g\s|mtllib\s|usemtl\s|vn\s|vt\s|f\s)/m.test(text)) {
    throw new Error('OBJ file does not contain recognizable geometry records');
  }
  if (format === 'stl' && typeof text === 'string' && !/^\s*solid\b/i.test(text)) {
    throw new Error('ASCII STL header is missing');
  }

  return Object.freeze({
    name,
    format,
    size,
    mimeType: mimeType || 'application/octet-stream',
    source: 'local-file',
    externalResources: 'blocked',
    geometryStatus: 'not-yet-parsed',
    units: 'unspecified',
    warning: 'Preflight only: geometry, units, transforms, materials and topology still require loader validation.'
  });
}

export const ASSET_IMPORT_LIMITS = Object.freeze({ maxBytes: MAX_ASSET_BYTES, formats: Object.freeze([...FORMATS]) });
