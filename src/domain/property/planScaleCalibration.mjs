function distance2D(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function finitePoint(point, label) {
  if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)) {
    throw new TypeError(`${label} must be a finite [x,y] point`);
  }
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Estimate a plan's pixel scale from user-supplied measured dimensions.
 * A floor plan without a known dimension cannot establish metric scale.
 */
export function calibratePlanScaleFromMeasurements(measurements, { relativeTolerance = 0.03 } = {}) {
  if (!Array.isArray(measurements) || measurements.length === 0) {
    throw new TypeError('at least one known-dimension measurement is required');
  }
  if (!Number.isFinite(relativeTolerance) || relativeTolerance < 0 || relativeTolerance > 0.25) {
    throw new RangeError('relativeTolerance must be between 0 and 0.25');
  }
  const scales = measurements.map((measurement, index) => {
    if (!measurement || !Number.isFinite(measurement.pixelDistance) || measurement.pixelDistance <= 0
        || !Number.isFinite(measurement.knownLengthMeters) || measurement.knownLengthMeters <= 0) {
      throw new RangeError(`measurement ${index} must contain positive finite pixelDistance and knownLengthMeters`);
    }
    return measurement.pixelDistance / measurement.knownLengthMeters;
  });
  const pixelsPerMeter = median(scales);
  const deviations = scales.map((value) => Math.abs(value - pixelsPerMeter) / pixelsPerMeter);
  const maxRelativeDeviation = Math.max(...deviations);
  if (maxRelativeDeviation > relativeTolerance) {
    throw new Error('Known dimensions disagree on plan scale; request user review instead of stretching the plan');
  }
  return {
    pixelsPerMeter,
    metersPerPixel: 1 / pixelsPerMeter,
    measurementCount: measurements.length,
    maxRelativeDeviation,
    evidenceStatus: 'measured',
    scaleSource: 'user_known_dimensions'
  };
}

/**
 * Register image pixels to a world XZ plane. Image coordinates use x-right/y-down;
 * world coordinates use x-right/z-forward. Rotation is counter-clockwise radians.
 */
export function createPlanWorldTransform(scale, options = {}) {
  if (!scale || !Number.isFinite(scale.metersPerPixel) || scale.metersPerPixel <= 0) {
    throw new RangeError('scale.metersPerPixel must be positive and finite');
  }
  const imageOrigin = options.imageOrigin ?? [0, 0];
  const worldOrigin = options.worldOrigin ?? [0, 0];
  finitePoint(imageOrigin, 'imageOrigin');
  finitePoint(worldOrigin, 'worldOrigin');
  const rotationRadians = options.rotationRadians ?? 0;
  if (!Number.isFinite(rotationRadians)) throw new TypeError('rotationRadians must be finite');
  return {
    metersPerPixel: scale.metersPerPixel,
    imageOrigin: [...imageOrigin],
    worldOrigin: [...worldOrigin],
    rotationRadians,
    coordinateConvention: 'image-x-right-y-down_to_world-x-right-z-forward',
    evidenceStatus: scale.evidenceStatus ?? 'inferred',
    scaleSource: scale.scaleSource ?? 'unknown'
  };
}

export function mapPlanPointToWorld(point, transform) {
  finitePoint(point, 'plan point');
  if (!transform || !Number.isFinite(transform.metersPerPixel) || transform.metersPerPixel <= 0
      || !Number.isFinite(transform.rotationRadians)) throw new TypeError('invalid plan world transform');
  finitePoint(transform.imageOrigin, 'transform.imageOrigin');
  finitePoint(transform.worldOrigin, 'transform.worldOrigin');
  const dx = (point[0] - transform.imageOrigin[0]) * transform.metersPerPixel;
  const dy = (point[1] - transform.imageOrigin[1]) * transform.metersPerPixel;
  const cosine = Math.cos(transform.rotationRadians);
  const sine = Math.sin(transform.rotationRadians);
  return [
    transform.worldOrigin[0] + cosine * dx - sine * dy,
    transform.worldOrigin[1] + sine * dx + cosine * dy
  ];
}

export function mapPlanPolygonToWorld(points, transform) {
  if (!Array.isArray(points) || points.length < 3) throw new TypeError('plan polygon must contain at least three points');
  return points.map((point) => mapPlanPointToWorld(point, transform));
}

export function measurePlanPixelDistance(a, b) {
  finitePoint(a, 'point a');
  finitePoint(b, 'point b');
  const distance = distance2D(a, b);
  if (distance <= 0) throw new RangeError('pixel points must be distinct');
  return distance;
}

/** Inverse of mapPlanPointToWorld for drawing semantic walls back over the source image. */
export function mapWorldPointToPlan(point, transform) {
  finitePoint(point, 'world point');
  if (!transform || !Number.isFinite(transform.metersPerPixel) || transform.metersPerPixel <= 0
      || !Number.isFinite(transform.rotationRadians)) throw new TypeError('invalid plan world transform');
  finitePoint(transform.imageOrigin, 'transform.imageOrigin');
  finitePoint(transform.worldOrigin, 'transform.worldOrigin');
  const dx = point[0] - transform.worldOrigin[0];
  const dz = point[1] - transform.worldOrigin[1];
  const cosine = Math.cos(transform.rotationRadians);
  const sine = Math.sin(transform.rotationRadians);
  return [
    transform.imageOrigin[0] + (cosine * dx + sine * dz) / transform.metersPerPixel,
    transform.imageOrigin[1] + (-sine * dx + cosine * dz) / transform.metersPerPixel
  ];
}
