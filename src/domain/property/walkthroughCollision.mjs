const EPSILON = 1e-8;

function interpolate(start, end, t) {
  return [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
}

function openingIsPassable(opening, wall, bodyHeight) {
  return opening.traversable === true
    && opening.isOpen !== false
    && (opening.sillHeight ?? 0) <= 0.05
    && Number.isFinite(opening.headHeight)
    && opening.headHeight >= bodyHeight
    && opening.offset >= 0
    && opening.width > 0;
}

/**
 * Convert semantic wall segments into horizontal collision segments.
 * Openings are removed only when explicitly traversable, open and tall enough.
 */
export function buildWallCollisionSegments(property, { bodyHeight = 1.7, floorElevation = null } = {}) {
  if (!property || !Array.isArray(property.walls)) throw new TypeError('property.walls must be an array');
  const segments = [];
  for (const wall of property.walls) {
    // On multi-storey properties only walls whose base sits at (or below,
    // spanning up through) the player's floor block at that level. Walls
    // without an explicit baseElevation behave as ground-floor walls.
    if (floorElevation !== null) {
      const base = Number.isFinite(wall.baseElevation) ? wall.baseElevation : 0;
      const top = Number.isFinite(wall.height) ? base + wall.height : Infinity;
      // A wall only blocks the storey it physically spans: below its base
      // (upper wall seen from below) or at/above its top (lower wall seen
      // from the floor above) it must not collide.
      if (floorElevation < base - 1e-6 || floorElevation >= top - 1e-6) continue;
    }
    const dx = wall.end[0] - wall.start[0];
    const dz = wall.end[1] - wall.start[1];
    const length = Math.hypot(dx, dz);
    if (!Number.isFinite(length) || length <= EPSILON) continue;
    const passable = (wall.openings ?? [])
      .filter((opening) => openingIsPassable(opening, wall, bodyHeight))
      .map((opening) => ({
        start: Math.max(0, opening.offset),
        end: Math.min(length, opening.offset + opening.width)
      }))
      .filter((interval) => interval.end - interval.start > EPSILON)
      .sort((a, b) => a.start - b.start);
    const merged = [];
    for (const interval of passable) {
      const last = merged[merged.length - 1];
      if (last && interval.start <= last.end + EPSILON) last.end = Math.max(last.end, interval.end);
      else merged.push({ ...interval });
    }
    const solid = [];
    let cursor = 0;
    for (const interval of merged) {
      if (interval.start > cursor + EPSILON) solid.push([cursor, interval.start]);
      cursor = Math.max(cursor, interval.end);
    }
    if (cursor < length - EPSILON) solid.push([cursor, length]);
    for (const [startT, endT] of solid) {
      segments.push({
        id: wall.id,
        start: interpolate(wall.start, wall.end, startT / length),
        end: interpolate(wall.start, wall.end, endT / length),
        radius: wall.thickness / 2
      });
    }
  }
  return segments;
}

/**
 * Furniture collision volumes: axis-aligned boxes (position [x,y,z], size
 * [w,h,d]) become horizontal circles for the player proxy. Low items the
 * player can step over (height below stepHeight, e.g. rugs/thresholds) are
 * excluded; tall items block. Missing/invalid furniture is ignored here —
 * render-data validation owns strict checks.
 */
export function buildFurnitureCollisionSegments(property, { stepHeight = 0.18, floorElevation = null } = {}) {
  const segments = [];
  for (const item of property?.furniture ?? []) {
    if (!Array.isArray(item?.position) || !Array.isArray(item?.size)) continue;
    const [x, y, z] = item.position;
    const [w, h, d] = item.size;
    if (![x, y, z, w, h, d].every(Number.isFinite) || w <= 0 || d <= 0 || h <= stepHeight) continue;
    // Furniture only blocks on its own storey (position.y is its base).
    if (floorElevation !== null && Math.abs(y - floorElevation) > 0.6) continue;
    segments.push({
      id: item.id,
      start: [x, z],
      end: [x, z],
      // Cap the proxy at ~0.45 m: a sofa is long, not a huge disc — an
      // uncapped hypot(w,d)/2 circle would seal off whole rooms.
      radius: Math.min(0.45, Math.hypot(w, d) / 2),
      furniture: true,
    });
  }
  return segments;
}

function closestPointOnSegment(point, start, end) {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared <= EPSILON
    ? 0
    : Math.max(0, Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dz) / lengthSquared));
  return [start[0] + t * dx, start[1] + t * dz];
}

function resolveOverlaps(position, playerRadius, segments, iterations) {
  const resolved = [...position];
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    let changed = false;
    for (const segment of segments) {
      const closest = closestPointOnSegment(resolved, segment.start, segment.end);
      let dx = resolved[0] - closest[0];
      let dz = resolved[1] - closest[1];
      const distance = Math.hypot(dx, dz);
      const minimum = playerRadius + segment.radius;
      if (distance >= minimum - EPSILON) continue;
      if (distance <= EPSILON) {
        const sx = segment.end[0] - segment.start[0];
        const sz = segment.end[1] - segment.start[1];
        const length = Math.hypot(sx, sz) || 1;
        dx = -sz / length;
        dz = sx / length;
      } else {
        dx /= distance;
        dz /= distance;
      }
      const penetration = minimum - distance;
      resolved[0] += dx * penetration;
      resolved[1] += dz * penetration;
      changed = true;
    }
    if (!changed) break;
  }
  return resolved;
}

/**
 * Move a circular horizontal player proxy with substeps and wall sliding.
 * position/delta are [x,z] metres. The returned object is new; inputs are not mutated.
 */
export function moveWalkthroughPlayer(property, position, delta, options = {}) {
  const radius = options.radius ?? 0.25;
  const bodyHeight = options.bodyHeight ?? 1.7;
  const maxSubstep = options.maxSubstep ?? 0.1;
  const maxIterations = options.maxIterations ?? 4;
  if (!Array.isArray(position) || position.length !== 2 || !position.every(Number.isFinite)) {
    throw new TypeError('position must be a finite [x,z] pair');
  }
  if (!Array.isArray(delta) || delta.length !== 2 || !delta.every(Number.isFinite)) {
    throw new TypeError('delta must be a finite [x,z] pair');
  }
  if (![radius, bodyHeight, maxSubstep].every(Number.isFinite)
      || radius <= 0 || bodyHeight <= 0 || maxSubstep <= 0) {
    throw new RangeError('radius, bodyHeight and maxSubstep must be positive finite values');
  }
  const segments = [
    ...buildWallCollisionSegments(property, { bodyHeight, floorElevation: options.floorElevation ?? null }),
    ...buildFurnitureCollisionSegments(property, { stepHeight: options.stepHeight ?? 0.18, floorElevation: options.floorElevation ?? null }),
  ];
  const distance = Math.hypot(delta[0], delta[1]);
  const steps = Math.max(1, Math.ceil(distance / maxSubstep));
  const step = [delta[0] / steps, delta[1] / steps];
  let current = [...position];
  for (let i = 0; i < steps; i += 1) {
    const candidate = [current[0] + step[0], current[1] + step[1]];
    current = resolveOverlaps(candidate, radius, segments, maxIterations);
  }
  return { position: current, segments, steps };
}
