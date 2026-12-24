function positiveFinite(value) {
  return Number.isFinite(value) && value > 0;
}

function nonNegativeVector(values) {
  return Array.isArray(values) && values.length === 3 && values.every(value => Number.isFinite(value) && value >= 0) && Math.max(...values) > 0;
}

/**
 * Calibrate the existing unit-scale mesh analysis from a user-known longest side.
 * The source geometry is not mutated. Volume remains unavailable if topology checks failed.
 */
export function calibrateMeshAnalysis(analysis, sourceDimensions, knownLongestExtentMm, densityGPerCm3) {
  if (!analysis || typeof analysis !== 'object') throw new TypeError('Mesh analysis is required');
  if (!nonNegativeVector(sourceDimensions)) {
    throw new RangeError('Source dimensions must be three non-negative finite values with at least one positive value');
  }
  if (!positiveFinite(knownLongestExtentMm) || knownLongestExtentMm > 100000) {
    throw new RangeError('Known longest bounding-box extent must be greater than zero and at most 100000 mm');
  }
  if (!nonNegativeVector(analysis.dimensionsMm)) {
    throw new TypeError('Mesh analysis dimensions are invalid');
  }
  if (!Number.isFinite(analysis.surfaceAreaMm2) || analysis.surfaceAreaMm2 < 0 || !Array.isArray(analysis.warnings)) {
    throw new TypeError('Mesh analysis surface area or warnings are invalid');
  }
  if (densityGPerCm3 !== undefined && (!positiveFinite(densityGPerCm3) || densityGPerCm3 > 1000)) {
    throw new RangeError('Material density must be positive and finite');
  }

  const mmPerUnit = knownLongestExtentMm / Math.max(...sourceDimensions);
  const areaScale = mmPerUnit ** 2;
  const volumeScale = mmPerUnit ** 3;
  const volumeMm3 = analysis.volumeMm3 === null
    ? null
    : Number.isFinite(analysis.volumeMm3) && analysis.volumeMm3 >= 0 ? analysis.volumeMm3 * volumeScale : null;
  const massGrams = volumeMm3 !== null && densityGPerCm3 !== undefined
    ? volumeMm3 / 1000 * densityGPerCm3
    : null;

  return {
    ...analysis,
    dimensionsMm: analysis.dimensionsMm.map(value => value * mmPerUnit),
    boundsMm: analysis.boundsMm ? {
      min: analysis.boundsMm.min.map(value => value * mmPerUnit),
      max: analysis.boundsMm.max.map(value => value * mmPerUnit)
    } : undefined,
    surfaceAreaMm2: analysis.surfaceAreaMm2 * areaScale,
    volumeMm3,
    massGrams,
    densityGPerCm3: densityGPerCm3 ?? null,
    mmPerUnit,
    calibration: 'user-known-bounding-extent'
  };
}
