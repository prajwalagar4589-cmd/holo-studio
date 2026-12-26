import { buildPropertyFromPlanRooms } from './buildPropertyFromPlanRooms.mjs';
import { validatePropertyGeometry } from './validatePropertyGeometry.mjs';

const PROPOSAL_SCHEMA = 'holo-property-reconstruction/0.1';
const EPSILON = 1e-6;

function centroid(points) {
  const x = points.reduce((sum, p) => sum + p[0], 0) / points.length;
  const z = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  return [x, z];
}

function polygonArea(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) / 2;
}

function roomBounds(points) {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/**
 * Deterministic local "AI-style" reconstruction over already-traced evidence.
 *
 * Honesty contract: this does NOT read raster pixels or detect rooms/labels.
 * It consumes the same traced room polygons + calibrated transform as
 * buildPropertyFromPlanRooms, then *proposes* (never auto-applies):
 *  - interior doors where rooms share a wall (centred, standard size),
 *  - windows on exterior walls longer than 2.2 m,
 *  - a straight stair flight + upper floor when the traced plan includes
 *    rooms explicitly tagged `floor: 1` (second storey), placed along the
 *    longest wall of the room that contains the stair foot annotation,
 *  - furniture suggestions by room name/area (sofa, bed, counter, vanity).
 * Every suggestion carries `evidence: 'ai_suggested'` provenance and the
 * caller must preview then accept (see acceptPropertyReconstruction).
 */
export function createPropertyReconstructionPreview(input, options = {}) {
  if (!input || typeof input !== 'object') throw new TypeError('reconstruction input must be an object');
  if (!input.transform) throw new TypeError('a calibrated plan transform is required');
  if (!Array.isArray(input.rooms) || input.rooms.length === 0) throw new TypeError('input.rooms must contain at least one traced room polygon');

  const doorWidth = options.doorWidth ?? 0.9;
  const doorHeadHeight = options.doorHeadHeight ?? 2.05;
  const windowMinWallLength = options.windowMinWallLength ?? 2.2;
  const floorHeight = options.floorHeight ?? 3.0;
  const ceilingHeight = options.ceilingHeight ?? 2.8;
  if (![doorWidth, doorHeadHeight, windowMinWallLength, floorHeight, ceilingHeight].every(Number.isFinite)
      || doorWidth <= 0 || floorHeight <= 0 || ceilingHeight <= 0) {
    throw new RangeError('reconstruction dimensions must be positive finite values');
  }

  // Normalise floor tags: rooms without a floor tag are ground floor.
  const storeyOf = (room) => (Number.isInteger(room.floor) ? room.floor : 0);
  const maxStorey = Math.max(...input.rooms.map(storeyOf));
  const byStorey = new Map();
  for (const room of input.rooms) {
    const storey = storeyOf(room);
    if (!byStorey.has(storey)) byStorey.set(storey, []);
    byStorey.get(storey).push(room);
  }

  const suggestions = [];
  let baseProperty = null;
  const allRooms = [];
  const allWalls = [];
  const allMaterials = new Map();

  // Build each storey with the deterministic traced-plan builder, then
  // offset elevations/wall bases for upper storeys.
  for (const storey of [...byStorey.keys()].sort((a, b) => a - b)) {
    const storeyInput = {
      id: `${input.id ?? 'ai-reconstruction'}-storey-${storey}`,
      name: `${input.name ?? 'AI reconstruction'} — floor ${storey + 1}`,
      transform: input.transform,
      entryRoomId: storey === 0 ? (input.entryRoomId ?? byStorey.get(0)[0].id) : byStorey.get(storey)[0].id,
      rooms: byStorey.get(storey),
    };
    const { property } = buildPropertyFromPlanRooms(storeyInput, {
      wallHeight: ceilingHeight,
      ceilingHeight,
    });
    const elevation = storey * floorHeight;
    for (const material of property.materials) allMaterials.set(material.id, material);
    for (const room of property.rooms) {
      room.floorElevation = elevation;
      room.floorId = `floor-${storey}`;
      allRooms.push(room);
    }
    for (const wall of property.walls) {
      // The per-storey builder reuses wall-1.. ids; namespace them per storey.
      wall.id = `s${storey}-${wall.id}`;
      wall.height = ceilingHeight;
      wall.baseElevation = elevation;
      allWalls.push(wall);
    }
    if (storey === 0) baseProperty = property;
  }

  // --- Doors: shared interior walls get a centred traversable door. ---
  let doorCount = 0;
  for (const wall of allWalls) {
    if ((wall.roomIds?.length ?? 0) < 2) continue;
    const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
    if (length < doorWidth + 0.4) continue;
    doorCount += 1;
    const door = {
      id: `ai-door-${doorCount}`,
      offset: (length - doorWidth) / 2,
      width: doorWidth,
      sillHeight: 0,
      headHeight: doorHeadHeight,
      type: 'door',
      traversable: true,
      isOpen: true,
      connectsRoomIds: [...wall.roomIds],
      evidence: 'ai_suggested',
      note: 'Suggested centred door on a shared wall; confirm position before relying on it.'
    };
    wall.openings.push(door);
    suggestions.push({ kind: 'door', id: door.id, wallId: wall.id, rooms: [...wall.roomIds], evidence: 'ai_suggested' });
  }

  // --- Windows: long exterior walls get a centred window. ---
  let windowCount = 0;
  for (const wall of allWalls) {
    if ((wall.roomIds?.length ?? 0) !== 1) continue;
    const length = Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1]);
    if (length < windowMinWallLength + 0.8) continue;
    windowCount += 1;
    const win = {
      id: `ai-window-${windowCount}`,
      offset: length / 2 - 0.8,
      width: 1.6,
      sillHeight: 0.9,
      headHeight: 2.2,
      type: 'window',
      traversable: false,
      evidence: 'ai_suggested',
      note: 'Suggested centred window on a long exterior wall.'
    };
    wall.openings.push(win);
    suggestions.push({ kind: 'window', id: win.id, wallId: wall.id, rooms: [...wall.roomIds], evidence: 'ai_suggested' });
  }

  // --- Stairs + floor declarations when a second storey was traced. ---
  const floors = [];
  for (let s = 0; s <= maxStorey; s += 1) floors.push({ id: `floor-${s}`, name: `Floor ${s + 1}`, elevation: s * floorHeight });
  const stairs = [];
  if (maxStorey >= 1) {
    const groundRooms = allRooms.filter((room) => (room.floorElevation ?? 0) === 0);
    const stairAnnotation = input.rooms.find((room) => room.stairFoot);
    const stairRoom = stairAnnotation
      ? groundRooms.find((room) => room.id === stairAnnotation.id) ?? groundRooms[0]
      : groundRooms[0];
    if (stairRoom) {
      // Run along the room's longest edge, inset by the width.
      const points = stairRoom.boundary.points;
      let best = null;
      for (let i = 0; i < points.length; i += 1) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (!best || len > best.len) best = { a, b, len };
      }
      const width = 1.0;
      const ux = (best.b[0] - best.a[0]) / best.len;
      const uz = (best.b[1] - best.a[1]) / best.len;
      const nx = -uz;
      const nz = ux;
      const inset = width / 2 + 0.1;
      const runLength = Math.max(1.5, best.len - 1.2);
      const start = [best.a[0] + ux * 0.6 + nx * inset, best.a[1] + uz * 0.6 + nz * inset];
      const end = [start[0] + ux * runLength, start[1] + uz * runLength];
      const steps = Math.max(8, Math.round(floorHeight / 0.2));
      const stair = {
        id: 'ai-main-stair',
        name: 'AI-suggested main stair',
        roomId: stairRoom.id,
        fromFloorId: 'floor-0',
        toFloorId: 'floor-1',
        run: { start, end, width },
        steps,
        toFloorElevation: floorHeight,
        evidence: 'ai_suggested',
        note: 'Straight flight fitted along the longest wall of the annotated room; verify headroom and landing void.'
      };
      stairs.push(stair);
      suggestions.push({ kind: 'stair', id: stair.id, roomId: stairRoom.id, evidence: 'ai_suggested' });
    }
  }

  // --- Furniture suggestions by room name keywords. ---
  const furniture = [];
  const furnitureFor = (room) => {
    const name = `${room.id} ${room.name}`.toLowerCase();
    const [cx, cz] = centroid(room.boundary.points);
    const bounds = roomBounds(room.boundary.points);
    const area = polygonArea(room.boundary.points);
    const base = room.floorElevation ?? 0;
    const suggest = (kind, size, color, dx = 0, dz = 0) => ({
      id: `ai-${kind}-${furniture.length + 1}`,
      roomId: room.id,
      kind,
      position: [cx + dx, base + size[1] / 2, cz + dz],
      size,
      materialColor: color,
      evidence: 'ai_suggested',
      note: 'Layout suggestion only; not detected furniture.'
    });
    if (/bath/.test(name)) return [suggest('vanity', [1.1, 0.9, 0.55], '#d8dfe0', (bounds.maxX - cx) * 0.6, 0)];
    if (/kitchen/.test(name)) return [suggest('counter', [Math.min(2.2, (bounds.maxX - bounds.minX) * 0.6), 0.96, 0.6], '#d4d0c7', 0, (bounds.minZ - cz) * 0.6)];
    if (/bed/.test(name)) return [suggest('bed', [2.0, 0.7, 1.8], '#c3b4a1')];
    if (/living|lounge/.test(name) && area >= 4) return [suggest('sofa', [2.2, 0.9, 0.9], '#647f88')];
    return [];
  };
  for (const room of allRooms) {
    for (const item of furnitureFor(room)) {
      furniture.push(item);
      suggestions.push({ kind: 'furniture', id: item.id, roomId: room.id, furnitureKind: item.kind, evidence: 'ai_suggested' });
    }
  }

  const property = {
    id: input.id ?? 'ai-reconstruction',
    name: input.name ?? 'AI reconstruction draft',
    units: 'm',
    entryRoomId: input.entryRoomId ?? baseProperty.entryRoomId,
    floors,
    rooms: allRooms,
    walls: allWalls,
    stairs,
    materials: [...allMaterials.values()],
    furniture,
    provenance: {
      status: 'ai_suggested',
      measuredDimensions: input.transform.evidenceStatus === 'measured',
      notes: 'Generated locally from user-traced room polygons. Doors, windows, stairs and furniture are approval-gated suggestions, not detections or survey measurements.'
    }
  };

  const validation = validatePropertyGeometry(property);
  return {
    schema: PROPOSAL_SCHEMA,
    id: `ai-reconstruction-${Date.now().toString(36)}`,
    summary: `Reconstruction proposal: ${allRooms.length} room(s) across ${floors.length} floor(s), ${doorCount} suggested door(s), ${windowCount} suggested window(s)${stairs.length ? `, ${stairs.length} stair flight(s)` : ''}, ${furniture.length} furniture suggestion(s). Preview only — nothing has been applied.`,
    property,
    suggestions,
    validation,
    applied: false
  };
}

/** Accept a preview: re-validate and return the property as a new draft. */
export function acceptPropertyReconstruction(preview) {
  if (!preview || preview.schema !== PROPOSAL_SCHEMA) throw new TypeError('preview must be a property reconstruction proposal');
  const validation = validatePropertyGeometry(preview.property);
  if (!validation.valid) throw new Error(`Reconstruction is invalid and cannot be accepted: ${validation.errors.join('; ')}`);
  return { property: structuredClone(preview.property), validation };
}
