const MAX_SOURCE_DOCUMENT_BYTES = 2 * 1024 * 1024;
const SOURCE_DOCUMENT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/csv',
  'application/json',
  'application/step',
  'model/step',
  'application/dxf',
  'image/vnd.dxf'
]);

const EXTENSION_TYPES = new Map([
  ['pdf', 'application/pdf'], ['png', 'image/png'], ['jpg', 'image/jpeg'], ['jpeg', 'image/jpeg'],
  ['webp', 'image/webp'], ['txt', 'text/plain'], ['csv', 'text/csv'], ['json', 'application/json'],
  ['step', 'model/step'], ['stp', 'model/step'], ['dxf', 'application/dxf']
]);

export function resolveSourceDocumentMediaType(mediaType, name) {
  if (SOURCE_DOCUMENT_TYPES.has(mediaType)) return mediaType;
  const extension = typeof name === 'string' ? name.split('.').pop()?.toLowerCase() : '';
  return EXTENSION_TYPES.get(extension) ?? '';
}

function validateDocumentSignature(mediaType, bytes) {
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  if (mediaType === 'application/pdf' && !new TextDecoder().decode(bytes.subarray(0, 5)).startsWith('%PDF-')) {
    throw new Error('The selected file does not have a PDF signature');
  }
  if (mediaType === 'image/png' && !starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    throw new Error('The selected file does not have a PNG signature');
  }
  if (mediaType === 'image/jpeg' && !starts(0xff, 0xd8, 0xff)) throw new Error('The selected file does not have a JPEG signature');
  if (mediaType === 'image/webp' && (new TextDecoder().decode(bytes.subarray(0, 4)) !== 'RIFF'
      || new TextDecoder().decode(bytes.subarray(8, 12)) !== 'WEBP')) throw new Error('The selected file does not have a WebP signature');
  if (['text/plain', 'text/csv', 'application/json', 'model/step', 'application/step', 'application/dxf', 'image/vnd.dxf'].includes(mediaType)) {
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw new Error('Text-based source documents must be valid UTF-8'); }
    if (mediaType === 'model/step' || mediaType === 'application/step') {
      if (!text.trimStart().startsWith('ISO-10303-21;')) throw new Error('The selected file does not look like a STEP document');
    }
    if (mediaType === 'application/dxf' || mediaType === 'image/vnd.dxf') {
      if (!/^\\s*0\\s*\\r?\\nSECTION\\b/.test(text)) throw new Error('The selected file does not look like a DXF document');
    }
    if (mediaType === 'application/json') {
      try { JSON.parse(text); } catch { throw new Error('The selected file is not valid JSON'); }
    }
  }
}

function encodeBase64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

export function createEmbeddedSourceDocument({ id, name, mediaType, bytes, sha256 }) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(id)) {
    throw new TypeError('Source document ID is invalid');
  }
  if (typeof name !== 'string' || !name.trim() || name.length > 200 || name.includes('/') || name.includes('\\\\') || name.includes('\\0')) {
    throw new TypeError('Source document name is invalid');
  }
  if (!SOURCE_DOCUMENT_TYPES.has(mediaType)) throw new Error('Unsupported source document type');
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) throw new TypeError('Source document bytes are required');
  if (bytes.length > MAX_SOURCE_DOCUMENT_BYTES) throw new RangeError('Source document exceeds the 2 MB limit');
  validateDocumentSignature(mediaType, bytes);
  if (typeof sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(sha256)) throw new TypeError('Source document SHA-256 is invalid');
  return {
    id,
    kind: 'source_document',
    uri: `local-source://${id}`,
    mediaType,
    sha256: sha256.toLowerCase(),
    name: name.trim(),
    embeddedData: {
      encoding: 'base64',
      data: encodeBase64(bytes)
    }
  };
}

export function decodeEmbeddedSourceDocument(asset) {
  if (!asset || asset.kind !== 'source_document' || asset.embeddedData?.encoding !== 'base64'
      || typeof asset.embeddedData.data !== 'string') {
    throw new TypeError('Asset is not an embedded source document');
  }
  const binary = atob(asset.embeddedData.data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export async function verifyEmbeddedSourceDocument(asset) {
  const bytes = decodeEmbeddedSourceDocument(asset);
  if (typeof asset.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(asset.sha256)) {
    throw new Error('Embedded source document has no valid SHA-256 digest');
  }
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
  if (actual !== asset.sha256.toLowerCase()) throw new Error('Embedded source document integrity check failed');
  return bytes;
}
