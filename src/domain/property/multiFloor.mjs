/**
 * Shared multi-floor helpers.
 *
 * A property may declare `floors` ([{ id, name, elevation }]) and `stairs`
 * ([{ id, fromFloorId, toFloorId, roomId, run: { start:[x,z], end:[x,z],
 * width }, steps, risePerStep }]). Rooms and walls stay backward compatible:
 * a room's `floorElevation` remains the source of truth for its floor level
 * (default 0), and a wall may carry `baseElevation` (default 0) so upper-
 * storey walls render and collide at their own level.
 */

export function floorElevationOf(room) {
  return Number.isFinite(room?.floorElevation) ? room.floorElevation : 0;
}

export function wallBaseElevation(wall) {
  return Number.isFinite(wall?.baseElevation) ? wall.baseElevation : 0;
}

export function stairElevations(property, stair) {
  const rooms = new Map((property?.rooms ?? []).map((room) => [room.id, room]));
  const floors = new Map((property?.floors ?? []).map((floor) => [floor.id, floor]));
  const levelOf = (floorId, roomId) => {
    if (floorId && floors.has(floorId)) return floors.get(floorId).elevation ?? 0;
    if (roomId && rooms.has(roomId)) return floorElevationOf(rooms.get(roomId));
    return 0;
  };
  const from = levelOf(stair.fromFloorId, stair.roomId);
  const to = Number.isFinite(stair.toFloorElevation)
    ? stair.toFloorElevation
    : levelOf(stair.toFloorId, null);
  return { from, to };
}

/** Projection of a point onto the stair run; t in [0,1] from start (bottom) to end (top). */
export function projectOnStair(stair, point) {
  const { start, end } = stair.run;
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared <= 1e-12) return { t: 0, perpendicular: Infinity, length: 0 };
  const t = ((point[0] - start[0]) * dx + (point[1] - start[1]) * dz) / lengthSquared;
  const closest = [start[0] + t * dx, start[1] + t * dz];
  return {
    t,
    perpendicular: Math.hypot(point[0] - closest[0], point[1] - closest[1]),
    length: Math.sqrt(lengthSquared),
  };
}

/**
 * Walking surface elevation at a point on a stair flight.
 * Returns null when the point is not on the flight (including outside its
 * width or beyond its ends), so callers can fall back to the room floor.
 */
export function stairElevationAt(property, stair, point) {
  const { from, to } = stairElevations(property, stair);
  const { t, perpendicular, length } = projectOnStair(stair, point);
  const halfWidth = (stair.run.width ?? 1) / 2;
  if (t < 0 || t > 1 || perpendicular > halfWidth) return null;
  // Stepped profile: quantise t into step bands so the walk feels like steps.
  const steps = Math.max(1, Math.round(stair.steps ?? 12));
  const band = Math.min(steps - 1, Math.floor(t * steps));
  const steppedT = (band + 1) / steps;
  return from + (to - from) * steppedT;
}

/** The stair flight whose walking surface contains the point, if any. */
export function stairAt(property, point) {
  for (const stair of property?.stairs ?? []) {
    const elevation = stairElevationAt(property, stair, point);
    if (elevation !== null) return { stair, elevation };
  }
  return null;
}

/** Render-neutral step boxes for one flight: bottom step first. */
export function buildStairSteps(property, stair) {
  const { from, to } = stairElevations(property, stair);
  const { start, end } = stair.run;
  const steps = Math.max(1, Math.round(stair.steps ?? 12));
  const width = stair.run.width ?? 1;
  const totalLength = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const tread = totalLength / steps;
  const riseTotal = to - from;
  const angle = Math.atan2(end[1] - start[1], end[0] - start[0]);
  const ux = Math.cos(angle);
  const uz = Math.sin(angle);
  const out = [];
  for (let i = 0; i < steps; i += 1) {
    const topY = from + riseTotal * ((i + 1) / steps);
    const centreT = (i + 0.5) / steps;
    out.push({
      id: `${stair.id}:step:${i}`,
      semanticId: stair.id,
      kind: 'stair-step',
      position: [start[0] + (end[0] - start[0]) * centreT, topY / 2 + from / 2, start[1] + (end[1] - start[1]) * centreT],
      size: [tread, Math.max(0.05, topY - from), width],
      rotationY: -angle,
      topY,
      ux,
      uz,
    });
  }
  return out;
}
