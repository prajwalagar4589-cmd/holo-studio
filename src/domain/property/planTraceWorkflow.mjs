import {
  calibratePlanScaleFromMeasurements,
  createPlanWorldTransform,
  measurePlanPixelDistance
} from './planScaleCalibration.mjs';
import { buildPropertyFromPlanRooms } from './buildPropertyFromPlanRooms.mjs';

function finitePoint(point, label) {
  if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite)) {
    throw new TypeError(`${label} must be a finite [x,y] point`);
  }
}

function orientation(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment(a, b, p, epsilon = 1e-8) {
  return Math.abs(orientation(a, b, p)) <= epsilon
    && p[0] >= Math.min(a[0], b[0]) - epsilon && p[0] <= Math.max(a[0], b[0]) + epsilon
    && p[1] >= Math.min(a[1], b[1]) - epsilon && p[1] <= Math.max(a[1], b[1]) + epsilon;
}


function pointOnBoundary(point, a, b) {
  return Math.abs(orientation(a, b, point)) <= 1e-8
    && point[0] >= Math.min(a[0], b[0]) - 1e-8 && point[0] <= Math.max(a[0], b[0]) + 1e-8
    && point[1] >= Math.min(a[1], b[1]) - 1e-8 && point[1] <= Math.max(a[1], b[1]) + 1e-8;
}

function pointInsidePolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[j], b = polygon[i];
    if (pointOnBoundary(point, a, b)) return false;
    const crosses = (a[1] > point[1]) !== (b[1] > point[1])
      && point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0];
    if (crosses) inside = !inside;
  }
  return inside;
}

function properSegmentsCross(a, b, c, d) {
  const o1 = orientation(a, b, c), o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a), o4 = orientation(c, d, b);
  return ((o1 > 1e-8 && o2 < -1e-8) || (o1 < -1e-8 && o2 > 1e-8))
    && ((o3 > 1e-8 && o4 < -1e-8) || (o3 < -1e-8 && o4 > 1e-8));
}

function polygonCentroid(points) {
  let areaTwice = 0, x = 0, y = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    const cross = a[0] * b[1] - b[0] * a[1];
    areaTwice += cross;
    x += (a[0] + b[0]) * cross;
    y += (a[1] + b[1]) * cross;
  }
  return [x / (3 * areaTwice), y / (3 * areaTwice)];
}

function roomPolygonsOverlap(a, b) {
  if (a.some(point => pointInsidePolygon(point, b)) || b.some(point => pointInsidePolygon(point, a))) return true;
  const centreA = polygonCentroid(a), centreB = polygonCentroid(b);
  if (pointInsidePolygon(centreA, b) || pointInsidePolygon(centreB, a)) return true;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (properSegmentsCross(a[i], a[(i + 1) % a.length], b[j], b[(j + 1) % b.length])) return true;
    }
  }
  return false;
}

/** Validate a collection of room traces and reject intersecting/contained room regions. */
export function validateRoomTraceSet(rooms, imageSize) {
  if (!Array.isArray(rooms) || rooms.length === 0) throw new TypeError('At least one room trace is required');
  const ids = new Set();
  const validated = rooms.map((room, index) => {
    if (!room || typeof room.id !== 'string' || !room.id.trim() || ids.has(room.id)) {
      throw new TypeError('Room IDs must be unique non-empty strings');
    }
    ids.add(room.id);
    return { id: room.id, pixelBoundary: validateRoomTrace(room.pixelBoundary, imageSize) };
  });
  for (let i = 0; i < validated.length; i++) {
    for (let j = i + 1; j < validated.length; j++) {
      if (roomPolygonsOverlap(validated[i].pixelBoundary, validated[j].pixelBoundary)) {
        throw new Error(`Room boundaries overlap: ${validated[i].id} and ${validated[j].id}`);
      }
    }
  }
  return validated;
}

function segmentsIntersect(a, b, c, d) {
  const o1 = orientation(a, b, c), o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a), o4 = orientation(c, d, b);
  if (((o1 > 1e-8 && o2 < -1e-8) || (o1 < -1e-8 && o2 > 1e-8))
      && ((o3 > 1e-8 && o4 < -1e-8) || (o3 < -1e-8 && o4 > 1e-8))) return true;
  return onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b);
}

/** Validate and copy a user-traced polygon in floor-plan pixel coordinates. */
export function validateRoomTrace(pixelBoundary, imageSize) {
  if (!Array.isArray(pixelBoundary)) throw new TypeError('Room boundary must be an array of pixel points');
  const points = pixelBoundary.map((point, index) => {
    finitePoint(point, `Room point ${index}`);
    return [...point];
  });
  if (points.length > 3 && Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) <= 1e-8) points.pop();
  if (points.length < 3) throw new RangeError('A room needs at least three distinct points');
  for (let i = 0; i < points.length; i++) {
    const next = points[(i + 1) % points.length];
    if (Math.hypot(points[i][0] - next[0], points[i][1] - next[1]) <= 1e-8) {
      throw new Error('Room boundary contains consecutive duplicate points');
    }
  }
  if (imageSize) {
    if (!Number.isFinite(imageSize.width) || imageSize.width <= 0 || !Number.isFinite(imageSize.height) || imageSize.height <= 0) {
      throw new RangeError('Image dimensions must be positive and finite');
    }
    if (points.some(([x, y]) => x < 0 || y < 0 || x > imageSize.width || y > imageSize.height)) {
      throw new RangeError('Room points must stay inside the floor-plan image');
    }
  }
  let twiceArea = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  if (Math.abs(twiceArea) <= 1e-6) throw new Error('Room boundary has zero area');
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length];
    for (let j = i + 1; j < points.length; j++) {
      const adjacent = j === i || j === i + 1 || (i === 0 && j === points.length - 1);
      if (adjacent) continue;
      const c = points[j], d = points[(j + 1) % points.length];
      if (segmentsIntersect(a, b, c, d)) throw new Error('Room boundary self-intersects');
    }
  }
  return points;
}

/** Create one scale observation from two image points and a user-known real length. */
export function createPlanMeasurement(pixelStart, pixelEnd, knownLengthMeters) {
  const pixelDistance = measurePlanPixelDistance(pixelStart, pixelEnd);
  if (!Number.isFinite(knownLengthMeters) || knownLengthMeters <= 0) {
    throw new RangeError('Known length must be a positive finite number of metres');
  }
  return { pixelStart: [...pixelStart], pixelEnd: [...pixelEnd], pixelDistance, knownLengthMeters };
}

/** Convert traced room polygons and user scale observations into a validated property draft. */
export function buildPropertyFromTracedPlan(input, options = {}) {
  if (!input || !Array.isArray(input.rooms) || input.rooms.length === 0) throw new TypeError('At least one traced room is required');
  if (!Array.isArray(input.measurements) || input.measurements.length === 0) throw new TypeError('At least one user-known dimension is required');
  const ids = new Set();
  const rooms = input.rooms.map((room, index) => {
    if (!room || typeof room.id !== 'string' || !room.id.trim() || ids.has(room.id)) throw new TypeError('Room IDs must be unique non-empty strings');
    ids.add(room.id);
    return {
      id: room.id,
      name: typeof room.name === 'string' && room.name.trim() ? room.name.trim() : room.id,
      pixelBoundary: validateRoomTrace(room.pixelBoundary, input.imageSize)
    };
  });
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      if (roomPolygonsOverlap(rooms[i].pixelBoundary, rooms[j].pixelBoundary)) {
        throw new Error(`Room boundaries overlap: ${rooms[i].id} and ${rooms[j].id}`);
      }
    }
  }
  const measurements = input.measurements.map((measurement, index) => {
    if (!measurement || !Number.isFinite(measurement.knownLengthMeters) || measurement.knownLengthMeters <= 0) {
      throw new RangeError(`Measurement ${index} requires a positive known length in metres`);
    }
    const pixelDistance = measurePlanPixelDistance(measurement.pixelStart, measurement.pixelEnd);
    return { pixelDistance, knownLengthMeters: measurement.knownLengthMeters };
  });
  const scale = calibratePlanScaleFromMeasurements(measurements, { relativeTolerance: options.relativeTolerance ?? 0.03 });
  const transform = createPlanWorldTransform(scale, {
    imageOrigin: input.imageOrigin ?? [0, 0],
    worldOrigin: input.worldOrigin ?? [0, 0],
    rotationRadians: input.rotationRadians ?? 0
  });
  const result = buildPropertyFromPlanRooms({
    id: input.id,
    name: input.name,
    entryRoomId: input.entryRoomId ?? rooms[0].id,
    rooms,
    transform
  }, options);
  return { ...result, scale, transform };
}
