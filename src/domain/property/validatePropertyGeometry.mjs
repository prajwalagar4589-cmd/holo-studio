const EPSILON = 1e-8;

function isFinitePoint(point) {
  return Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);
}

function cross(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function onSegment(a, b, p) {
  return Math.abs(cross(a, b, p)) <= EPSILON
    && p[0] >= Math.min(a[0], b[0]) - EPSILON
    && p[0] <= Math.max(a[0], b[0]) + EPSILON
    && p[1] >= Math.min(a[1], b[1]) - EPSILON
    && p[1] <= Math.max(a[1], b[1]) + EPSILON;
}

function segmentsIntersect(a, b, c, d) {
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  if (((abC > EPSILON && abD < -EPSILON) || (abC < -EPSILON && abD > EPSILON))
      && ((cdA > EPSILON && cdB < -EPSILON) || (cdA < -EPSILON && cdB > EPSILON))) return true;
  return onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b);
}

function polygonArea(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i];
    const next = points[(i + 1) % points.length];
    sum += current[0] * next[1] - next[0] * current[1];
  }
  return Math.abs(sum) / 2;
}

function validatePolygon(points, label, errors) {
  if (!Array.isArray(points) || points.length < 3 || points.length > 10000) {
    errors.push(`${label}: boundary must contain between 3 and 10000 points`);
    return null;
  }
  if (!points.every(isFinitePoint)) {
    errors.push(`${label}: every boundary point must be a finite [x,z] pair`);
    return null;
  }
  for (let i = 0; i < points.length; i += 1) {
    const next = points[(i + 1) % points.length];
    if (Math.hypot(next[0] - points[i][0], next[1] - points[i][1]) <= EPSILON) {
      errors.push(`${label}: boundary contains a zero-length edge`);
      return null;
    }
  }
  const area = polygonArea(points);
  if (area <= EPSILON) errors.push(`${label}: boundary area must be greater than zero`);
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    for (let j = i + 1; j < points.length; j += 1) {
      const adjacent = j === i || j === i + 1 || (i === 0 && j === points.length - 1);
      if (adjacent) continue;
      const c = points[j];
      const d = points[(j + 1) % points.length];
      if (segmentsIntersect(a, b, c, d)) {
        errors.push(`${label}: boundary self-intersects between edges ${i} and ${j}`);
        return area;
      }
    }
  }
  return area;
}

/**
 * Validate semantic property geometry before rendering or generating collision meshes.
 * Expected units are metres; room boundaries are [x,z] polygons in the property's local frame.
 * This is a structural/topological validator, not a survey-grade accuracy check.
 */
export function validatePropertyGeometry(property) {
  const errors = [];
  const warnings = [];
  if (!property || typeof property !== 'object' || Array.isArray(property)) {
    return { valid: false, errors: ['property must be an object'], warnings, metrics: { rooms: 0, walls: 0, openings: 0 } };
  }
  if (property.units !== 'm') errors.push('property.units must be "m"; convert source units at import');
  if (!Array.isArray(property.rooms)) errors.push('property.rooms must be an array');
  if (!Array.isArray(property.walls)) errors.push('property.walls must be an array');
  if (!Array.isArray(property.rooms) || !Array.isArray(property.walls)) {
    return { valid: false, errors, warnings, metrics: { rooms: 0, walls: 0, openings: 0 } };
  }
  if (property.rooms.length > 1000 || property.walls.length > 10000) errors.push('property exceeds supported room or wall limits');

  const roomIds = new Set();
  for (const [index, room] of property.rooms.entries()) {
    const label = `rooms[${index}]`;
    if (!room || typeof room.id !== 'string' || !room.id.trim()) {
      errors.push(`${label}.id must be a non-empty string`);
      continue;
    }
    if (roomIds.has(room.id)) errors.push(`${label}.id duplicates ${room.id}`);
    roomIds.add(room.id);
    const area = validatePolygon(room.boundary?.points, `${label} (${room.id})`, errors);
    if (area !== null && area > 10000) warnings.push(`${label}: unusually large room boundary; verify units and scale`);
    if (room.ceilingHeight !== undefined
        && (!Number.isFinite(room.ceilingHeight) || room.ceilingHeight <= 0 || room.ceilingHeight > 20)) {
      errors.push(`${label}.ceilingHeight must be greater than 0 and at most 20 metres`);
    }
  }

  const wallIds = new Set();
  let openingCount = 0;
  for (const [index, wall] of property.walls.entries()) {
    const label = `walls[${index}]`;
    if (!wall || typeof wall.id !== 'string' || !wall.id.trim()) {
      errors.push(`${label}.id must be a non-empty string`);
      continue;
    }
    if (wallIds.has(wall.id)) errors.push(`${label}.id duplicates ${wall.id}`);
    wallIds.add(wall.id);
    if (!isFinitePoint(wall.start) || !isFinitePoint(wall.end)) {
      errors.push(`${label}: start and end must be finite [x,z] points`);
      continue;
    }
    const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
    if (length <= EPSILON) errors.push(`${label}: wall length must be greater than zero`);
    if (!Number.isFinite(wall.thickness) || wall.thickness <= 0 || wall.thickness > 2) {
      errors.push(`${label}.thickness must be greater than 0 and at most 2 metres`);
    }
    if (!Number.isFinite(wall.height) || wall.height <= 0 || wall.height > 20) {
      errors.push(`${label}.height must be greater than 0 and at most 20 metres`);
    }
    if (wall.roomIds !== undefined
        && (!Array.isArray(wall.roomIds) || wall.roomIds.some((id) => !roomIds.has(id)))) {
      errors.push(`${label}.roomIds must reference known rooms`);
    }
    if (wall.openings !== undefined && !Array.isArray(wall.openings)) {
      errors.push(`${label}.openings must be an array`);
      continue;
    }
    for (const [openingIndex, opening] of (wall.openings ?? []).entries()) {
      openingCount += 1;
      const openingLabel = `${label}.openings[${openingIndex}]`;
      if (!opening || typeof opening.id !== 'string' || !opening.id.trim()) {
        errors.push(`${openingLabel}.id must be a non-empty string`);
        continue;
      }
      const values = [opening.offset, opening.width, opening.sillHeight ?? 0, opening.headHeight];
      if (!values.every(Number.isFinite)) {
        errors.push(`${openingLabel}: offset, width, sillHeight and headHeight must be finite`);
        continue;
      }
      if (opening.offset < 0 || opening.width <= 0 || opening.offset + opening.width > length + EPSILON) {
        errors.push(`${openingLabel}: horizontal span must fit within its host wall`);
      }
      if (opening.sillHeight < 0 || opening.headHeight <= opening.sillHeight
          || opening.headHeight > wall.height + EPSILON) {
        errors.push(`${openingLabel}: vertical span must fit within wall height`);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    metrics: { rooms: property.rooms.length, walls: property.walls.length, openings: openingCount }
  };
}
