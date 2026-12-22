export const MATERIALS = Object.freeze({
  ABS: { density: 1.05 }, Nylon: { density: 1.14 }, Polycarbonate: { density: 1.2 },
  Aluminium: { density: 2.7 }, 'Stainless steel': { density: 8 }, Brass: { density: 8.5 }
});

export function sceneExtent(parts) {
  if (!Array.isArray(parts) || !parts.length) throw new Error('Cannot calibrate an empty scene');
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const d = Math.max(p.size[0], p.size[2]), h = [d / 2, p.size[1] / 2, d / 2];
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.position[i] - h[i]); hi[i] = Math.max(hi[i], p.position[i] + h[i]); }
  }
  const extent = Math.max(...hi.map((v, i) => v - lo[i]));
  if (!Number.isFinite(extent) || extent <= 0) throw new Error('Scene has no measurable extent');
  return extent;
}

// Current prototype parts render as cylinders/frustums; these are estimates of that primitive.
export function partMetrics(part, mmPerUnit, scale = part.scale ?? [1, 1, 1], material = part.material ?? 'ABS') {
  if (!Number.isFinite(mmPerUnit) || mmPerUnit <= 0) throw new RangeError('Calibration must be positive');
  if (!Array.isArray(scale) || scale.length !== 3 || !scale.every(v => Number.isFinite(v) && v > 0 && v <= 10)) throw new RangeError('Invalid scale');
  const [top, height, bottom] = part.size, diameter = Math.max(top, bottom), [sx, sy, sz] = scale;
  const volume = Math.PI * height / 12 * (top ** 2 + top * bottom + bottom ** 2) * sx * sy * sz * mmPerUnit ** 3;
  const density = MATERIALS[material]?.density;
  if (!density) throw new Error('Unknown material');
  return { dimensions: [diameter * sx * mmPerUnit, height * sy * mmPerUnit, diameter * sz * mmPerUnit], volume, mass: volume / 1000 * density, density, material };
}

export function distanceMm(a, b, mmPerUnit) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 3 || b.length !== 3 || ![...a, ...b].every(Number.isFinite)) throw new TypeError('Expected finite 3D points');
  if (!Number.isFinite(mmPerUnit) || mmPerUnit <= 0) throw new RangeError('Calibration must be positive');
  return Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]) * mmPerUnit;
}
