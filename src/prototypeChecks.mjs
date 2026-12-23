import { validateParts } from './scene.mjs';

const LIMITATIONS = Object.freeze([
  'Bounds use supported box, sphere, cylinder and frustum primitive proxies, not arbitrary imported mesh geometry.',
  'Minimum feature is an estimated external primitive dimension; wall thickness, holes, internal channels, overhangs, supports and material/process rules are not analysed.',
  'Envelope fit is axis-aligned only; automatic part rotation, nesting and build-plate packing are not analysed.',
  'A passing result is a preliminary screening result, not proof of printability or manufacturing readiness.'
]);

function positiveFinite(value, label) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${label} must be a positive finite number`);
}

function partScale(part) {
  const scale = part.scale ?? [1, 1, 1];
  if (!Array.isArray(scale) || scale.length !== 3 || !scale.every(v => Number.isFinite(v) && v > 0 && v <= 10)) {
    throw new RangeError(`Invalid scale for part ${part.id}`);
  }
  return scale;
}

/** Axis-aligned assembly bounds in millimetres, using the current primitive proxy. */
export function assemblyBoundsMm(parts, mmPerUnit) {
  validateParts(parts);
  positiveFinite(mmPerUnit, 'Calibration');
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];

  for (const part of parts) {
    const [sx, sy, sz] = partScale(part);
    const [a, height, c] = part.size;
    const shape = part.shape ?? 'frustum';
    const half = shape === 'box'
      ? [a * sx / 2, height * sy / 2, c * sz / 2]
      : shape === 'sphere'
        ? [a * sx / 2, a * sy / 2, a * sz / 2]
        : [Math.max(a, c) * sx / 2, height * sy / 2, Math.max(a, c) * sz / 2];
    for (let axis = 0; axis < 3; axis++) {
      const centre = part.position[axis];
      min[axis] = Math.min(min[axis], centre - half[axis]);
      max[axis] = Math.max(max[axis], centre + half[axis]);
    }
  }

  const axisNames = ['x', 'y', 'z'];
  const dimensions = max.map((v, i) => (v - min[i]) * mmPerUnit);
  return {
    min: min.map(v => v * mmPerUnit),
    max: max.map(v => v * mmPerUnit),
    dimensions,
    axes: Object.fromEntries(axisNames.map((axis, i) => [axis, dimensions[i]])),
    mmPerUnit
  };
}

/**
 * Preliminary build-envelope and external-minimum-feature screening.
 * envelopeMm is { x, y, z }; minFeatureMm is optional.
 */
export function checkPrototypeConstraints(parts, mmPerUnit, envelopeMm, minFeatureMm) {
  const bounds = assemblyBoundsMm(parts, mmPerUnit);
  for (const axis of ['x', 'y', 'z']) positiveFinite(envelopeMm?.[axis], `Build envelope ${axis}`);
  if (minFeatureMm !== undefined && minFeatureMm !== null) positiveFinite(minFeatureMm, 'Minimum feature threshold');

  const envelopeAxes = ['x', 'y', 'z'].map(axis => {
    const actual = bounds.axes[axis];
    const limit = envelopeMm[axis];
    return { axis, actualMm: actual, limitMm: limit, marginMm: limit - actual, fits: actual <= limit };
  });
  const envelopePass = envelopeAxes.every(axis => axis.fits);
  const checks = [{
    id: 'build-envelope',
    status: envelopePass ? 'pass' : 'fail',
    summary: envelopePass ? 'Assembly fits within the entered axis-aligned build envelope.' : 'Assembly exceeds one or more build-envelope dimensions.',
    axes: envelopeAxes
  }];

  let minimumFeature = null;
  if (minFeatureMm !== undefined && minFeatureMm !== null) {
    const features = parts.map(part => {
      const [sx, sy, sz] = partScale(part);
      const [a, height, c] = part.size;
      const shape = part.shape ?? 'frustum';
      const proxyMinimum = shape === 'box'
        ? Math.min(a * sx, height * sy, c * sz)
        : shape === 'sphere'
          ? Math.min(a * sx, a * sy, a * sz)
          : Math.min(a * sx, c * sz);
      const proxyMinFeature = proxyMinimum * mmPerUnit;
      return { partId: part.id, estimatedMinimumMm: proxyMinFeature, thresholdMm: minFeatureMm, passes: proxyMinFeature >= minFeatureMm };
    });
    const pass = features.every(feature => feature.passes);
    minimumFeature = { thresholdMm: minFeatureMm, pass, features };
    checks.push({
      id: 'minimum-feature',
      status: pass ? 'pass' : 'warning',
      summary: pass ? 'All primitive proxies meet the entered external-feature threshold.' : 'One or more primitive proxies are narrower than the entered threshold.',
      features
    });
  }

  const hasFailure = checks.some(check => check.status === 'fail');
  const hasWarning = checks.some(check => check.status === 'warning');
  return {
    status: hasFailure ? 'fail' : hasWarning ? 'warning' : 'pass',
    bounds,
    envelopeMm: { x: envelopeMm.x, y: envelopeMm.y, z: envelopeMm.z },
    minimumFeature,
    checks,
    limitations: [...LIMITATIONS]
  };
}
