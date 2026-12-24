/**
 * Convert two picked world-space mesh points into a calibrated straight-line distance.
 * The imported root is fitted for display; dividing by fitScale returns source-file units.
 * Calibration is based on a user-supplied real longest bounding-box extent.
 */
export function createSurfaceDistanceMeasurement({ startWorld, endWorld, fitScale, dimensions, knownLongestExtentMm }) {
  const vector = (value, label) => {
    if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) {
      throw new TypeError(`${label} must be a finite [x,y,z] point`);
    }
    return [...value];
  };
  const start = vector(startWorld, 'startWorld');
  const end = vector(endWorld, 'endWorld');
  if (!Number.isFinite(fitScale) || fitScale <= 0) throw new RangeError('Viewport fit scale must be positive');
  if (!Array.isArray(dimensions) || dimensions.length !== 3 || !dimensions.every(value => Number.isFinite(value) && value > 0)) {
    throw new TypeError('Source dimensions must be three positive finite values');
  }
  if (!Number.isFinite(knownLongestExtentMm) || knownLongestExtentMm <= 0 || knownLongestExtentMm > 100000) {
    throw new RangeError('Known longest extent must be between 0 and 100000 mm');
  }
  const worldDistance = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]);
  if (!Number.isFinite(worldDistance) || worldDistance <= 1e-9) throw new Error('Pick two distinct points on the imported surface');
  const longestSourceExtent = Math.max(...dimensions);
  const mmPerSourceUnit = knownLongestExtentMm / longestSourceExtent;
  const sourceDistance = worldDistance / fitScale;
  return {
    startWorld: start,
    endWorld: end,
    worldDistance,
    sourceDistance,
    mmPerSourceUnit,
    distanceMm: sourceDistance * mmPerSourceUnit,
    calibration: {
      knownLongestExtentMm,
      sourceLongestExtent: longestSourceExtent,
      fitScale
    },
    method: 'straight-line distance between two user-picked mesh surface points'
  };
}
