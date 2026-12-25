export const MATERIALS = Object.freeze({
  ABS: { density: 1.05 }, Nylon: { density: 1.14 }, Polycarbonate: { density: 1.2 },
  Aluminium: { density: 2.7 }, 'Stainless steel': { density: 8 }, Brass: { density: 8.5 }
});

export function sceneExtent(parts) {
  if (!Array.isArray(parts) || !parts.length) throw new Error('Cannot calibrate an empty scene');
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const shape = p.shape ?? 'frustum';
    const [a, height, c] = p.size;
    const half = (shape === 'box' || shape === 'plate')
      ? [a / 2, height / 2, c / 2]
      : (shape === 'hole' || shape === 'slot')
        ? [a / 2, height / 2, c / 2] // marker envelope along its Y axis
        : shape === 'sphere'
          ? [a / 2, a / 2, a / 2]
          : [Math.max(a, c) / 2, height / 2, Math.max(a, c) / 2];
    for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p.position[i] - half[i]); hi[i] = Math.max(hi[i], p.position[i] + half[i]); }
  }
  const extent = Math.max(...hi.map((v, i) => v - lo[i]));
  if (!Number.isFinite(extent) || extent <= 0) throw new Error('Scene has no measurable extent');
  return extent;
}

// Primitive estimates. Imported meshes use the separate topology-aware inspector.
export function partMetrics(part, mmPerUnit, scale = part.scale ?? [1, 1, 1], material = part.material ?? 'ABS') {
  if (!Number.isFinite(mmPerUnit) || mmPerUnit <= 0) throw new RangeError('Calibration must be positive');
  if (!Array.isArray(scale) || scale.length !== 3 || !scale.every(v => Number.isFinite(v) && v > 0 && v <= 10)) throw new RangeError('Invalid scale');
  const [a, height, c] = part.size, [sx, sy, sz] = scale;
  const shape = part.shape ?? 'frustum';
  let dimensions;
  let volume;
  if (shape === 'box' || shape === 'plate') {
    dimensions = [a * sx, height * sy, c * sz].map(value => value * mmPerUnit);
    volume = a * height * c * sx * sy * sz * mmPerUnit ** 3;
  } else if (shape === 'hole' || shape === 'slot') {
    // A hole/slot marker removes material from its host at manufacture time;
    // as a shape on its own it has no positive volume and no mass.
    const radiusX = a * sx / 2, radiusZ = c * sz / 2, scaledHeight = height * sy;
    dimensions = [radiusX * 2 * mmPerUnit, scaledHeight * mmPerUnit, radiusZ * 2 * mmPerUnit];
    volume = 0;
  } else if (shape === 'sphere') {
    const radii = [a * sx / 2, a * sy / 2, a * sz / 2];
    dimensions = radii.map(radius => 2 * radius * mmPerUnit);
    volume = (4 / 3) * Math.PI * radii[0] * radii[1] * radii[2] * mmPerUnit ** 3;
  } else if (shape === 'cylinder' || shape === 'shaft') {
    const radiusX = a * sx / 2, radiusZ = c * sz / 2, scaledHeight = height * sy;
    dimensions = [radiusX * 2 * mmPerUnit, scaledHeight * mmPerUnit, radiusZ * 2 * mmPerUnit];
    volume = Math.PI * radiusX * radiusZ * scaledHeight * mmPerUnit ** 3;
  } else if (shape === 'frustum') {
    const diameter = Math.max(a, c);
    dimensions = [diameter * sx * mmPerUnit, height * sy * mmPerUnit, diameter * sz * mmPerUnit];
    volume = Math.PI * height / 12 * (a ** 2 + a * c + c ** 2) * sx * sy * sz * mmPerUnit ** 3;
  } else {
    throw new Error('Unknown primitive shape');
  }
  const density = MATERIALS[material]?.density;
  if (!density) throw new Error('Unknown material');
  return { shape, dimensions, volume, mass: volume / 1000 * density, density, material };
}

export function distanceMm(a, b, mmPerUnit) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 3 || b.length !== 3 || ![...a, ...b].every(Number.isFinite)) throw new TypeError('Expected finite 3D points');
  if (!Number.isFinite(mmPerUnit) || mmPerUnit <= 0) throw new RangeError('Calibration must be positive');
  return Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]) * mmPerUnit;
}
