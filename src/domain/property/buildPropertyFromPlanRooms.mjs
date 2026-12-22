import { mapPlanPolygonToWorld } from './planScaleCalibration.mjs';
import { validatePropertyGeometry } from './validatePropertyGeometry.mjs';

function edgeKey(a, b) {
  const round = (value) => Math.round(value * 1e6) / 1e6;
  const first = [round(a[0]), round(a[1])];
  const second = [round(b[0]), round(b[1])];
  const ordered = first[0] < second[0] || (first[0] === second[0] && first[1] <= second[1])
    ? [first, second] : [second, first];
  return ordered.map((point) => point.join(',')).join('|');
}

/**
 * Build a semantic property draft from already-traced room polygons in plan pixels.
 * Shared walls are split at collinear boundary endpoints and deduplicated, including T-junctions.
 * This does not detect rooms from raster pixels or infer door/window locations.
 */
export function buildPropertyFromPlanRooms(input, options = {}) {
  if (!input || !Array.isArray(input.rooms) || input.rooms.length === 0) {
    throw new TypeError('input.rooms must contain at least one traced room polygon');
  }
  if (!input.transform) throw new TypeError('a calibrated plan transform is required');
  const defaults = {
    wallThickness: options.wallThickness ?? 0.12,
    wallHeight: options.wallHeight ?? 2.8,
    ceilingHeight: options.ceilingHeight ?? 2.8
  };
  if (![defaults.wallThickness, defaults.wallHeight, defaults.ceilingHeight].every(Number.isFinite)
      || defaults.wallThickness <= 0 || defaults.wallHeight <= 0 || defaults.ceilingHeight <= 0) {
    throw new RangeError('wall and ceiling dimensions must be positive finite values');
  }

  const rooms = input.rooms.map((room) => {
    if (!room || typeof room.id !== 'string' || !room.id.trim()
        || !Array.isArray(room.pixelBoundary) || room.pixelBoundary.length < 3) {
      throw new TypeError('each room requires an ID and at least three pixelBoundary points');
    }
    return {
      id: room.id,
      name: room.name ?? room.id,
      boundary: { points: mapPlanPolygonToWorld(room.pixelBoundary, input.transform) },
      ceilingHeight: room.ceilingHeight ?? defaults.ceilingHeight,
      floorMaterialId: room.floorMaterialId ?? 'default-floor',
      boundaryEvidence: {
        status: input.transform.evidenceStatus ?? 'inferred',
        notes: 'Boundary traced from supplied floor-plan evidence; scale follows the registered plan transform.'
      }
    };
  });

  const rawEdges = [];
  for (const room of rooms) {
    const points = room.boundary.points;
    for (let index = 0; index < points.length; index += 1) {
      rawEdges.push({ start: points[index], end: points[(index + 1) % points.length], roomId: room.id });
    }
  }
  if (rawEdges.length > 2500) throw new RangeError('plan has too many room-boundary edges for safe shared-wall splitting');

  const splitPoints = [...new Map(rawEdges.flatMap((edge) => [edge.start, edge.end]).map((point) => [edgeKey(point, point), point])).values()];
  const wallsByEdge = new Map();
  for (const edge of rawEdges) {
    const dx = edge.end[0] - edge.start[0];
    const dz = edge.end[1] - edge.start[1];
    const lengthSquared = dx * dx + dz * dz;
    const length = Math.sqrt(lengthSquared);
    const parameters = [0, 1];
    for (const point of splitPoints) {
      const px = point[0] - edge.start[0];
      const pz = point[1] - edge.start[1];
      const cross = dx * pz - dz * px;
      if (Math.abs(cross) > 1e-6 * Math.max(1, length)) continue;
      const t = (px * dx + pz * dz) / lengthSquared;
      if (t > 1e-8 && t < 1 - 1e-8) parameters.push(t);
    }
    parameters.sort((a, b) => a - b);
    const uniqueParameters = parameters.filter((value, index) => index === 0 || value - parameters[index - 1] > 1e-8);
    for (let index = 0; index < uniqueParameters.length - 1; index += 1) {
      const t0 = uniqueParameters[index];
      const t1 = uniqueParameters[index + 1];
      const start = [edge.start[0] + dx * t0, edge.start[1] + dz * t0];
      const end = [edge.start[0] + dx * t1, edge.start[1] + dz * t1];
      const key = edgeKey(start, end);
      const existing = wallsByEdge.get(key);
      if (existing) existing.roomIds = [...new Set([...existing.roomIds, edge.roomId])].sort();
      else {
        wallsByEdge.set(key, {
          id: `wall-${wallsByEdge.size + 1}`,
          start,
          end,
          thickness: defaults.wallThickness,
          height: defaults.wallHeight,
          roomIds: [edge.roomId],
          openings: []
        });
      }
    }
  }

  const property = {
    id: input.id ?? 'plan-derived-property',
    name: input.name ?? 'Plan-derived property draft',
    units: 'm',
    entryRoomId: input.entryRoomId ?? rooms[0].id,
    rooms,
    walls: [...wallsByEdge.values()],
    materials: [
      { id: 'default-floor', name: 'Unspecified floor finish', baseColor: '#b8b1a5', roughness: 0.85, metalness: 0 },
      { id: 'interior-wall', name: 'Unspecified wall finish', baseColor: '#e7e1d7', roughness: 0.9, metalness: 0 },
      { id: 'window-glass', name: 'Unspecified glazing', baseColor: '#80b9cf', roughness: 0.12, metalness: 0.05 }
    ],
    furniture: [],
    provenance: {
      status: input.transform.evidenceStatus ?? 'inferred',
      notes: 'Room outlines were traced from a plan; no door/window locations or vertical dimensions were extracted.'
    }
  };

  if (!rooms.some((room) => room.id === property.entryRoomId)) {
    throw new Error('entryRoomId must reference a room in the plan');
  }
  const validation = validatePropertyGeometry(property);
  if (!validation.valid) throw new Error(`Generated property geometry is invalid: ${validation.errors.join('; ')}`);
  if (property.provenance.status !== 'measured_from_user_dimensions') {
    property.provenance.warnings = ['Plan scale is not confirmed by user-known dimensions.'];
  }
  return { property, validation };
}
