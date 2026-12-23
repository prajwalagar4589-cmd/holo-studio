import { validateScene } from './validateScene.mjs';

const FORMAT = 'holo-studio-scene';
const VERSION = 1;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export function serializeSceneDocument(scene) {
  validateScene(scene);
  const document = JSON.stringify({ format: FORMAT, version: VERSION, scene }, null, 2);
  if (new TextEncoder().encode(document).byteLength > MAX_DOCUMENT_BYTES) {
    throw new RangeError('Scene document exceeds the 10 MB export limit');
  }
  return document;
}

export function parseSceneDocument(text) {
  if (typeof text !== 'string' || !text.trim()) throw new TypeError('Scene document must be non-empty text');
  if (new TextEncoder().encode(text).byteLength > MAX_DOCUMENT_BYTES) throw new RangeError('Scene document exceeds the 10 MB import limit');
  let document;
  try { document = JSON.parse(text); } catch { throw new Error('Scene document is not valid JSON'); }
  if (!document || typeof document !== 'object' || Array.isArray(document)
      || document.format !== FORMAT || document.version !== VERSION
      || Object.keys(document).some(key => !['format', 'version', 'scene'].includes(key))) {
    throw new Error('Unsupported Holo Studio scene document');
  }
  validateScene(document.scene);
  return structuredClone(document.scene);
}
