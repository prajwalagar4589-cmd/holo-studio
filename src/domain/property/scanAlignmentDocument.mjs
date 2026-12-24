import { calibrateScanRegistration } from './scanRegistration.mjs';

export const PROPERTY_SCAN_ALIGNMENT_FORMAT = 'holo-studio-property-scan-alignment';
export const PROPERTY_SCAN_ALIGNMENT_VERSION = 1;
export const PROPERTY_SCAN_ALIGNMENT_MAX_BYTES = 64 * 1024;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Create a small alignment sidecar bound to the exact source scan hash. */
export function createPropertyScanAlignmentDocument({
  sourceName,
  sourceSha256,
  sourceDimensions,
  knownLongestExtentMm,
  position,
  rotationYDeg
}) {
  if (typeof sourceName !== 'string' || !sourceName.trim() || sourceName.length > 255 || /[\\/]/.test(sourceName)) {
    throw new TypeError('Source scan name must be a simple filename of at most 255 characters');
  }
  if (typeof sourceSha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(sourceSha256)) {
    throw new TypeError('A valid source scan SHA-256 hash is required');
  }
  const registration = calibrateScanRegistration(sourceDimensions, knownLongestExtentMm, position, rotationYDeg);
  return {
    format: PROPERTY_SCAN_ALIGNMENT_FORMAT,
    version: PROPERTY_SCAN_ALIGNMENT_VERSION,
    source: {
      name: sourceName,
      sha256: sourceSha256.toLowerCase(),
      dimensions: [...sourceDimensions]
    },
    alignment: {
      knownLongestExtentMm,
      position: registration.position,
      rotationYDeg
    }
  };
}

/** Parse and validate an alignment sidecar, requiring the matching scan hash. */
export function parsePropertyScanAlignmentDocument(input, expectedSourceSha256) {
  if (typeof input !== 'string' || input.length > PROPERTY_SCAN_ALIGNMENT_MAX_BYTES) {
    throw new RangeError('Scan alignment settings must be text no larger than 64 KB');
  }
  let document;
  try {
    document = JSON.parse(input);
  } catch {
    throw new TypeError('Scan alignment settings are not valid JSON');
  }
  if (!isRecord(document) || document.format !== PROPERTY_SCAN_ALIGNMENT_FORMAT || document.version !== PROPERTY_SCAN_ALIGNMENT_VERSION) {
    throw new TypeError('Unsupported scan alignment settings format or version');
  }
  if (!isRecord(document.source) || !isRecord(document.alignment)) {
    throw new TypeError('Scan alignment settings are missing source or alignment metadata');
  }
  if (typeof expectedSourceSha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(expectedSourceSha256)) {
    throw new TypeError('A currently loaded scan SHA-256 hash is required');
  }
  if (document.source.sha256 !== expectedSourceSha256.toLowerCase()) {
    throw new Error('These alignment settings belong to a different scan file');
  }
  return createPropertyScanAlignmentDocument({
    sourceName: document.source.name,
    sourceSha256: document.source.sha256,
    sourceDimensions: document.source.dimensions,
    knownLongestExtentMm: document.alignment.knownLongestExtentMm,
    position: document.alignment.position,
    rotationYDeg: document.alignment.rotationYDeg
  });
}
