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
  if (typeof name !== 'string' || !name.trim() || name.length > 200 || /[\\/\\0]/.test(name)) {
    throw new TypeError('Source document name is invalid');
  }
  if (!SOURCE_DOCUMENT_TYPES.has(mediaType)) throw new Error('Unsupported source document type');
  if (!(bytes instanceof Uint8Array) || bytes.length === 0) throw new TypeError('Source document bytes are required');
  if (bytes.length > MAX_SOURCE_DOCUMENT_BYTES) throw new RangeError('Source document exceeds the 2 MB limit');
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
