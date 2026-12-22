const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(bytes, signature) {
  return signature.every((value, index) => bytes[index] === value);
}

function detectMime(bytes, name) {
  if (startsWith(bytes, PNG)) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
      && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
  if (String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-') return 'application/pdf';
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'glTF'
      && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) === 2
      && new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(8, true) === bytes.length) {
    return 'model/gltf-binary';
  }

  const extension = name.toLowerCase().split('.').pop();
  const text = new TextDecoder().decode(bytes);
  if (extension === 'gltf') {
    const parsed = JSON.parse(text);
    if (parsed?.asset?.version) return 'model/gltf+json';
  }
  if (extension === 'obj') {
    const hasVertex = /^\s*v\s+-?\d/m.test(text);
    const hasFace = /^\s*f\s+\d+/m.test(text);
    if (hasVertex && hasFace) return 'model/obj';
  }
  if (extension === 'stl') {
    if (/^\s*solid\b[\s\S]*facet\s+normal/i.test(text) && /\bvertex\s+/i.test(text)) return 'model/stl';
    if (bytes.length >= 84) {
      const triangles = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(80, true);
      if (84 + triangles * 50 === bytes.length) return 'application/sla';
    }
  }
  throw new TypeError('File content does not match a supported property evidence format');
}

/**
 * @param {{name:string,type:string,size:number,arrayBuffer:()=>Promise<ArrayBuffer>}} file
 * @param {{id:string,role:'floor_plan'|'photo'|'scan',maxFileBytes?:number}} options
 * Inspect a browser File locally: enforce a size cap, sniff its signature and hash bytes.
 * No network request, upload, storage or AI call is performed.
 */
export async function inspectPropertyEvidenceFile(file, { id, role, maxFileBytes = 100 * 1024 * 1024 } = {}) {
  if (!file || typeof file.arrayBuffer !== 'function' || typeof file.name !== 'string') {
    throw new TypeError('file must be a browser File-like object');
  }
  if (!Number.isSafeInteger(file.size) || file.size <= 0 || file.size > maxFileBytes) {
    throw new RangeError('file size is outside the allowed range');
  }
  if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/.test(id)) {
    throw new TypeError('id must be a stable evidence identifier');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength !== file.size) throw new Error('file size changed while reading');
  const mimeType = detectMime(bytes, file.name);
  if (file.type && file.type !== 'application/octet-stream' && file.type !== mimeType
      && !(file.type === 'text/plain' && ['model/obj', 'model/stl'].includes(mimeType))) {
    throw new TypeError(`Declared MIME type ${file.type} does not match detected ${mimeType}`);
  }
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto SHA-256 is unavailable in this environment');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  const sha256 = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
  return { id, name: file.name, role, mimeType, sizeBytes: bytes.byteLength, sha256 };
}
