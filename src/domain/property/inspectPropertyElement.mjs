// Click-to-inspect model for the real-estate viewport.
//
// Given a semantic element id (wall, opening/door/window, room) and the
// property it belongs to, produce the card a buyer sees: measured
// dimensions plus an honest evidence status. Status resolution, most
// specific first:
//   1. the element's own evidence/provenance (opening.evidence.status,
//      room.boundaryEvidence.status, wall.evidence.status)
//   2. the property's plan transform evidenceStatus
//   3. the property provenance status
// Mapped to the three buyer-facing labels: measured / calibrated /
// estimated. Synthetic fixtures are always labelled estimated with a
// "synthetic test data" note — never presented as a real property.

const STATUS_MAP = {
  measured: 'measured',
  // Traced/observed geometry registered through a plan transform: a scale
  // has been applied, but no user-known dimension confirmed it.
  observed: 'calibrated',
  inferred: 'calibrated',
  ai_suggested: 'estimated',
  synthetic_test_fixture: 'estimated',
  unknown: 'estimated',
};

const STATUS_NOTES = {
  measured: 'Scale confirmed by user-known dimensions measured on the source plan.',
  calibrated: 'Traced from supplied evidence and registered with the plan transform; scale not confirmed by a known dimension.',
  estimated: 'Approximate — inferred, suggested, or synthetic test data. Do not rely on these dimensions for purchase or construction.',
};

function statusOf(raw) {
  return STATUS_MAP[raw] ?? 'estimated';
}

function wallLength(wall) {
  return Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
}

function polygonArea(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const [x1, z1] = points[i];
    const [x2, z2] = points[(i + 1) % points.length];
    sum += x1 * z2 - x2 * z1;
  }
  return Math.abs(sum) / 2;
}

function boundingSize(points) {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  return [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)];
}

function propertyStatus(property) {
  return property?.provenance?.status ?? property?.transform?.evidenceStatus ?? 'unknown';
}

function resolveStatus(property, elementRawStatus) {
  const raw = elementRawStatus ?? propertyStatus(property);
  const status = statusOf(raw);
  const synthetic = property?.provenance?.status === 'synthetic_test_fixture' || raw === 'synthetic_test_fixture';
  return {
    status,
    rawStatus: raw,
    note: synthetic
      ? 'Synthetic test fixture — not a real property. Dimensions are illustrative only.'
      : STATUS_NOTES[status],
    synthetic,
  };
}

function roomCard(property, room) {
  const points = room.boundary?.points ?? [];
  const width = points.length ? boundingSize(points)[0] : 0;
  const depth = points.length ? boundingSize(points)[1] : 0;
  const ceilings = room.ceilingHeight ? [room.ceilingHeight] : [];
  const resolved = resolveStatus(property, room.boundaryEvidence?.status);
  return {
    kind: 'room',
    id: room.id,
    title: room.name ?? room.id,
    dimensions: [
      { label: 'Width (m)', value: width },
      { label: 'Depth (m)', value: depth },
      { label: 'Floor area (m²)', value: points.length >= 3 ? polygonArea(points) : 0 },
      ...(ceilings.length ? [{ label: 'Ceiling height (m)', value: room.ceilingHeight }] : []),
    ],
    ...resolved,
    details: [
      ...(room.floorElevation ? [`Floor elevation ${room.floorElevation.toFixed(2)} m`] : []),
      ...(property.entryRoomId === room.id ? ['Entry room'] : []),
    ],
  };
}

function wallCard(property, wall) {
  const resolved = resolveStatus(property, wall.evidence?.status ?? wall.provenance?.status);
  return {
    kind: 'wall',
    id: wall.id,
    title: `Wall ${wall.id}`,
    dimensions: [
      { label: 'Length (m)', value: wallLength(wall) },
      { label: 'Height (m)', value: wall.height },
      { label: 'Thickness (m)', value: wall.thickness },
    ],
    ...resolved,
    details: [
      `Connects: ${(wall.roomIds ?? []).join(', ') || '—'}`,
      `${(wall.openings ?? []).length} opening(s)`,
    ],
  };
}

function openingCard(property, wall, opening) {
  const isDoor = opening.type === 'door' || (opening.connectsRoomIds && opening.type !== 'window');
  const resolved = resolveStatus(property, opening.evidence?.status ?? opening.provenance?.status);
  return {
    kind: isDoor ? 'door' : 'window',
    id: opening.id,
    title: `${isDoor ? 'Door' : 'Window'} ${opening.id}`,
    dimensions: [
      { label: 'Width (m)', value: opening.width },
      { label: 'Sill height (m)', value: opening.sillHeight ?? 0 },
      { label: 'Head height (m)', value: opening.headHeight },
      { label: 'Clear height (m)', value: (opening.headHeight ?? 0) - (opening.sillHeight ?? 0) },
    ],
    ...resolved,
    details: [
      `In wall ${wall.id}`,
      opening.connectsRoomIds ? `Connects: ${opening.connectsRoomIds.join(' ↔ ')}` : '',
      isDoor ? (opening.isOpen === false ? 'Closed — click the door panel to open it' : 'Open') : 'Fixed glazing',
    ].filter(Boolean),
  };
}

/**
 * Inspect one semantic element of a property.
 * @param property semantic property (see referenceApartment / buildPropertyFromPlanRooms)
 * @param selectionId wall id, opening id, or room id
 * @returns card {kind, id, title, dimensions[{label,value}], status, rawStatus, note, synthetic, details} or null
 */
export function inspectPropertyElement(property, selectionId) {
  if (!property || typeof selectionId !== 'string' || !selectionId) return null;
  const room = (property.rooms ?? []).find((r) => r.id === selectionId);
  if (room) return roomCard(property, room);
  for (const wall of property.walls ?? []) {
    if (wall.id === selectionId) return wallCard(property, wall);
    const opening = (wall.openings ?? []).find((o) => o.id === selectionId);
    if (opening) return openingCard(property, wall, opening);
  }
  return null;
}

/** All inspectable ids of a property: rooms, walls, openings. */
export function listInspectableIds(property) {
  if (!property) return [];
  const ids = [];
  for (const room of property.rooms ?? []) ids.push(room.id);
  for (const wall of property.walls ?? []) {
    ids.push(wall.id);
    for (const opening of wall.openings ?? []) ids.push(opening.id);
  }
  return ids;
}
