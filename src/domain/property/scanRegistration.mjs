function positiveFinite(value) {
  return Number.isFinite(value) && value > 0;
}

/**
 * Register a locally imported scan in the same metre-based frame as a traced property.
 * The source mesh is not mutated; the caller applies the returned transform to a clone.
 */
/**
 * @returns {{
 *   scaleMetersPerSourceUnit: number,
 *   position: [number, number, number],
 *   rotationYRadians: number,
 *   knownLongestExtentMm: number,
 *   sourceDimensions: number[],
 *   source: string
 * }}
 */
export function calibrateScanRegistration(sourceDimensions, knownLongestExtentMm, position = [0, 0, 0], rotationYDeg = 0) {
  if (!Array.isArray(sourceDimensions) || sourceDimensions.length !== 3
      || !sourceDimensions.every(value => Number.isFinite(value) && value >= 0)
      || !positiveFinite(Math.max(...sourceDimensions))) {
    throw new TypeError('Scan source dimensions must contain three non-negative finite values and one positive extent');
  }
  if (!positiveFinite(knownLongestExtentMm) || knownLongestExtentMm > 100000) {
    throw new RangeError('Known longest scan extent must be positive and at most 100000 mm');
  }
  if (!Array.isArray(position) || position.length !== 3
      || !position.every(value => Number.isFinite(value) && Math.abs(value) <= 100000)) {
    throw new TypeError('Scan position must contain three finite metre offsets within safe limits');
  }
  if (!Number.isFinite(rotationYDeg) || Math.abs(rotationYDeg) > 36000) {
    throw new RangeError('Scan Y rotation must be finite and within +/-36000 degrees');
  }

  const mmPerSourceUnit = knownLongestExtentMm / Math.max(...sourceDimensions);
  return {
    scaleMetersPerSourceUnit: mmPerSourceUnit / 1000,
    position: [position[0], position[1], position[2]],
    rotationYRadians: rotationYDeg * Math.PI / 180,
    knownLongestExtentMm,
    sourceDimensions: [...sourceDimensions],
    source: 'user-known-longest-extent'
  };
}
