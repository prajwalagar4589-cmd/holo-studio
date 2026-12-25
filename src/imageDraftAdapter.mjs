/**
 * Convert a calibrated local vision draft into the canonical scene's metre units.
 * Uncalibrated drafts retain relative values and must stay visibly marked as unscaled.
 */
export function imageDraftPartsToSceneUnits(data) {
  if (!data || !Array.isArray(data.parts) || data.parts.length === 0) {
    throw new TypeError('Image draft must contain at least one validated part');
  }
  if (data.unitSystem === 'mm') {
    return data.parts.map(part => ({
      ...part,
      size: part.size.map(value => value / 1000),
      position: part.position.map(value => value / 1000)
    }));
  }
  return data.parts;
}
