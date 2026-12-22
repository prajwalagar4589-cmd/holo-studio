import { mapPlanPointToWorld } from './planScaleCalibration.mjs';
import { validatePropertyGeometry } from './validatePropertyGeometry.mjs';

function projectToWall(point, wall) {
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const length = Math.hypot(dx, dz);
  const px = point[0] - wall.start[0];
  const pz = point[1] - wall.start[1];
  const t = (px * dx + pz * dz) / (length * length);
  const deviation = Math.abs(dx * pz - dz * px) / length;
  return { t, deviation, length };
}

/**
 * Apply user/AI-traced door and window spans to an existing plan-derived property.
 * Annotation endpoints are mapped from plan pixels to the host wall's metric axis.
 * The source property is cloned; all resulting openings are geometry-validated.
 */
export function applyPlanOpeningAnnotations(property, annotations, transform, options = {}) {
  const initial = validatePropertyGeometry(property);
  if (!initial.valid) throw new Error(`Source property is invalid: ${initial.errors.join('; ')}`);
  if (!Array.isArray(annotations)) throw new TypeError('annotations must be an array');
  const maxLineDeviationMeters = options.maxLineDeviationMeters ?? 0.05;
  if (!Number.isFinite(maxLineDeviationMeters) || maxLineDeviationMeters < 0) {
    throw new RangeError('maxLineDeviationMeters must be non-negative and finite');
  }
  const next = structuredClone(property);
  const walls = new Map(next.walls.map((wall) => [wall.id, wall]));
  const ids = new Set(next.walls.flatMap((wall) => (wall.openings ?? []).map((opening) => opening.id)));

  for (const annotation of annotations) {
    if (!annotation || typeof annotation.id !== 'string' || !annotation.id.trim() || ids.has(annotation.id)) {
      throw new TypeError('each opening annotation requires a unique non-empty ID');
    }
    if (!['door', 'window'].includes(annotation.type)) throw new TypeError('opening type must be door or window');
    const wall = walls.get(annotation.wallId);
    if (!wall) throw new Error(`Unknown host wall: ${String(annotation.wallId)}`);
    if (annotation.type === 'door' && (wall.roomIds ?? []).length !== 2) {
      throw new Error('a traversable interior door must connect exactly two rooms');
    }
    const start = mapPlanPointToWorld(annotation.pixelStart, transform);
    const end = mapPlanPointToWorld(annotation.pixelEnd, transform);
    const a = projectToWall(start, wall);
    const b = projectToWall(end, wall);
    if (a.deviation > maxLineDeviationMeters || b.deviation > maxLineDeviationMeters
        || a.t < 0 || b.t < 0 || a.t > 1 || b.t > 1) {
      throw new Error(`Opening ${annotation.id} does not lie within its host wall`);
    }
    const offset = Math.min(a.t, b.t) * a.length;
    const width = Math.abs(b.t - a.t) * a.length;
    if (width <= 0) throw new RangeError(`Opening ${annotation.id} has zero width`);
    const isDoor = annotation.type === 'door';
    const evidenceStatus = annotation.evidenceStatus ?? 'observed';
    if (!['measured', 'observed', 'inferred', 'ai_suggested', 'unknown'].includes(evidenceStatus)) {
      throw new TypeError(`Opening ${annotation.id} has an invalid evidence status`);
    }
    const opening = {
      id: annotation.id,
      type: annotation.type,
      offset,
      width,
      sillHeight: annotation.sillHeight ?? (isDoor ? 0 : 0.9),
      headHeight: annotation.headHeight ?? (isDoor ? 2.05 : 2.2),
      traversable: isDoor,
      isOpen: isDoor && annotation.isOpen === true,
      connectsRoomIds: isDoor ? [...wall.roomIds] : undefined,
      evidence: { status: evidenceStatus, notes: 'Opening span traced on source floor-plan evidence.' }
    };
    wall.openings ??= [];
    wall.openings.push(opening);
    wall.openings.sort((left, right) => left.offset - right.offset);
    for (let index = 1; index < wall.openings.length; index += 1) {
      const previous = wall.openings[index - 1];
      if (previous.offset + previous.width > wall.openings[index].offset + 1e-8) {
        throw new Error(`Opening ${annotation.id} overlaps another opening on wall ${wall.id}`);
      }
    }
    ids.add(annotation.id);
  }

  const validation = validatePropertyGeometry(next);
  if (!validation.valid) throw new Error(`Opening annotations produce invalid property geometry: ${validation.errors.join('; ')}`);
  return { property: next, validation };
}
