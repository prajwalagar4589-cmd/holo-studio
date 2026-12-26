/**
 * Deterministic synthetic floor-plan generator with ground truth.
 *
 * Generates rectangular floor plans: an outer rectangle subdivided by a
 * recursive BSP (binary space partition) into axis-aligned rooms, with
 * dimensioned rooms sized plausibly per room type. Every output carries
 * perfect ground-truth in both metric (metres) and pixel coordinates, in
 * exactly the input formats consumed by the existing pipeline:
 *   - `buildPropertyFromPlanRooms`  (rooms[] {id,name,pixelBoundary} + transform)
 *   - `applyPlanOpeningAnnotations` (openings[] {id,type,wallId,pixelStart,pixelEnd})
 * plus measurements for `buildPropertyFromTracedPlan`.
 *
 * This is synthetic test data with NO real-property licence concerns. It is
 * the foundation for (a) training a future segmentation model, (b) a
 * classical-CV baseline, and (c) the Track-B evaluation harness. It does NOT
 * render images; rendering to raster is a separate, later module.
 *
 * Coordinate convention (matches planScaleCalibration):
 *   - World: x-right, z-forward, metres. Plan origin at (0,0) outer corner.
 *   - Pixel: x-right, y-down, imageOrigin = [marginPx, marginPx], rotation 0.
 */

// ---------------------------------------------------------------- utilities

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round6 = (v) => Math.round(v * 1e6) / 1e6;
const pt = (p) => [round6(p[0]), round6(p[1])];

function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Room type pools by target area band. BSP leaves are labelled by sampling
// with weights favouring living areas; bathrooms stay small.
const ROOM_POOL = [
  { type: 'living', name: 'Living room', weight: 3, minW: 3.2, minD: 3.0, minA: 12 },
  { type: 'kitchen', name: 'Kitchen', weight: 2, minW: 2.4, minD: 2.4, minA: 7 },
  { type: 'bedroom', name: 'Bedroom', weight: 2, minW: 2.6, minD: 2.6, minA: 9 },
  { type: 'bathroom', name: 'Bathroom', weight: 1.5, minW: 1.6, minD: 1.8, minA: 3.5 },
  { type: 'hallway', name: 'Hallway', weight: 1, minW: 1.2, minD: 1.2, minA: 2 },
  { type: 'study', name: 'Study', weight: 1, minW: 2.2, minD: 2.2, minA: 6 },
];

function pickRoomType(rng) {
  const total = ROOM_POOL.reduce((s, r) => s + r.weight, 0);
  let roll = rng() * total;
  for (const candidate of ROOM_POOL) {
    roll -= candidate.weight;
    if (roll <= 0) return candidate;
  }
  return ROOM_POOL[0];
}

// ---------------------------------------------------------------- BSP layout

/**
 * Recursively split a rectangle [x, z, w, d] into leaves. Split positions are
 * clamped so both children keep a minimum span, biasing toward rooms that
 * satisfy plausible minimum dimensions.
 */
function splitRect(rect, depth, maxDepth, rng, leaves) {
  const [, , w, d] = rect;
  const canSplitW = w >= 4.4;
  const canSplitD = d >= 4.4;
  if (depth >= maxDepth || (!canSplitW && !canSplitD) || rng() < 0.18) {
    leaves.push(rect);
    return;
  }
  let vertical;
  if (canSplitW && canSplitD) vertical = rng() < w / (w + d);
  else vertical = canSplitW;
  const span = vertical ? w : d;
  const minSpan = 2.2;
  const lo = Math.max(minSpan, span * 0.3);
  const hi = Math.min(span - minSpan, span * 0.7);
  if (hi <= lo) {
    leaves.push(rect);
    return;
  }
  const cut = range(rng, lo, hi);
  if (vertical) {
    splitRect([rect[0], rect[1], cut, d], depth + 1, maxDepth, rng, leaves);
    splitRect([rect[0] + cut, rect[1], w - cut, d], depth + 1, maxDepth, rng, leaves);
  } else {
    splitRect([rect[0], rect[1], w, cut], depth + 1, maxDepth, rng, leaves);
    splitRect([rect[0], rect[1] + cut, w, d - cut], depth + 1, maxDepth, rng, leaves);
  }
}

// ---------------------------------------------------------------- adjacency

/** Shared wall segments between two axis-aligned rectangles (world coords). */
function sharedSegments(a, b) {
  const segments = [];
  const aRight = a[0] + a[2], aBottom = a[1] + a[3];
  const bRight = b[0] + b[2], bBottom = b[1] + b[3];
  // vertical shared edge: a's right == b's left (or vice versa)
  const overlapZ = [Math.max(a[1], b[1]), Math.min(aBottom, bBottom)];
  if (overlapZ[1] - overlapZ[0] > 1e-6) {
    if (Math.abs(aRight - b[0]) < 1e-6) segments.push({ start: [aRight, overlapZ[0]], end: [aRight, overlapZ[1]] });
    else if (Math.abs(bRight - a[0]) < 1e-6) segments.push({ start: [bRight, overlapZ[0]], end: [bRight, overlapZ[1]] });
  }
  // horizontal shared edge
  const overlapX = [Math.max(a[0], b[0]), Math.min(aRight, bRight)];
  if (overlapX[1] - overlapX[0] > 1e-6) {
    if (Math.abs(aBottom - b[1]) < 1e-6) segments.push({ start: [overlapX[0], aBottom], end: [overlapX[1], aBottom] });
    else if (Math.abs(bBottom - a[1]) < 1e-6) segments.push({ start: [overlapX[0], bBottom], end: [overlapX[1], bBottom] });
  }
  return segments;
}

// ---------------------------------------------------------------- openings

function chooseSpan(rng, length, width, margin) {
  if (length - 2 * margin - width <= 0) return null;
  const offset = range(rng, margin, length - margin - width);
  return { offset, width };
}

function tryDoorSpan(rng, length) {
  for (const width of [range(rng, 0.85, 1.0), range(rng, 0.75, 0.9), 0.7]) {
    const span = chooseSpan(rng, length, width, 0.3);
    if (span) return span;
  }
  return null;
}

/** Place interior doors so the room graph is connected (spanning tree, longest edges first). */
function placeDoors(rng, rooms, adjacency, entryRoomId) {
  const doors = [];
  const usedSegments = new Set();
  const segKey = (seg) => `${seg.start}|${seg.end}`;
  const visited = new Set([entryRoomId]);
  let progress = true;
  while (progress && visited.size < rooms.length) {
    progress = false;
    // Candidate edges from visited to unvisited, longest first.
    const candidates = [];
    for (const id of visited) {
      for (const edge of adjacency.get(id) ?? []) {
        if (!visited.has(edge.other)) candidates.push({ from: id, ...edge });
      }
    }
    candidates.sort((x, y) => y.length - x.length);
    for (const cand of candidates) {
      if (visited.has(cand.other)) continue;
      const key = segKey(cand.segment);
      if (usedSegments.has(key)) continue;
      const span = tryDoorSpan(rng, cand.length);
      if (!span) continue;
      usedSegments.add(key);
      doors.push({
        type: 'door',
        hostWall: { a: cand.from, b: cand.other, segment: cand.segment },
        offsetAlongSegment: span.offset,
        width: span.width,
      });
      visited.add(cand.other);
      progress = true;
    }
  }
  if (visited.size < rooms.length) {
    throw new Error(`generator could not connect all rooms (connected ${visited.size}/${rooms.length}); widen the plan or raise roomCount`);
  }
  // Occasionally add an extra door between already-connected neighbours on a fresh segment.
  if (rng() < 0.45) {
    const all = [];
    for (const [id, edges] of adjacency) for (const e of edges) if (id < e.other) all.push({ id, ...e });
    all.sort(() => rng() - 0.5);
    for (const extra of all) {
      const key = segKey(extra.segment);
      if (usedSegments.has(key)) continue;
      const span = tryDoorSpan(rng, extra.length);
      if (!span) continue;
      usedSegments.add(key);
      doors.push({
        type: 'door',
        hostWall: { a: extra.id, b: extra.other, segment: extra.segment },
        offsetAlongSegment: span.offset,
        width: span.width,
      });
      break;
    }
  }
  return doors;
}

function placeWindows(rng, outerW, outerD, leaves) {
  const windows = [];
  const sides = [
    { name: 'south', horizontal: true, fixed: 0, from: 0, to: outerW },
    { name: 'north', horizontal: true, fixed: outerD, from: 0, to: outerW },
    { name: 'west', horizontal: false, fixed: 0, from: 0, to: outerD },
    { east: undefined, name: 'east', horizontal: false, fixed: outerW, from: 0, to: outerD },
  ];
  for (const side of sides) {
    const length = side.to - side.from;
    if (length < 2.4 || rng() < 0.25) continue;
    const count = length >= 6 && rng() < 0.5 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const width = range(rng, 1.0, 2.0);
      const margin = 0.6;
      const span = chooseSpan(rng, length, width, margin);
      if (!span) continue;
      const along = side.from + span.offset;
      const start = side.horizontal ? [along, side.fixed] : [side.fixed, along];
      const end = side.horizontal ? [along + width, side.fixed] : [side.fixed, along + width];
      // Which room(s) touch this span? Use the outer-boundary rooms.
      const roomIds = leaves
        .filter((leaf) => {
          const mid = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
          const eps = 1e-6;
          return mid[0] >= leaf.rect[0] - eps && mid[0] <= leaf.rect[0] + leaf.rect[2] + eps
            && mid[1] >= leaf.rect[1] - eps && mid[1] <= leaf.rect[1] + leaf.rect[3] + eps;
        })
        .map((leaf) => leaf.room.id);
      windows.push({ type: 'window', roomIds, side: side.name, worldStart: start, worldEnd: end, width });
    }
  }
  return windows;
}

// ---------------------------------------------------------------- main API

/**
 * Generate one synthetic floor plan.
 *
 * @param {object} [options]
 * @param {number} [options.seed=1]                 deterministic PRNG seed
 * @param {number} [options.roomCount=4]            target leaves (BSP depth adapts)
 * @param {number} [options.outerWidthMeters]       default 6–11 m
 * @param {number} [options.outerDepthMeters]       default 5–9 m
 * @param {number} [options.pixelsPerMeter=100]     render scale of the plan image
 * @param {number} [options.marginPx=40]            image margin around the plan
 * @param {string} [options.split='train']          dataset split label recorded in provenance
 * @param {string} [options.splitId]                stable id (defaults to synth-<seed>)
 * @returns {object} { groundTruth, builderInput, openingAnnotations, measurements, transform, imageSize }
 */
function generateOnce(options = {}) {
  const seed = options.seed ?? 1;
  const rng = mulberry32(seed);
  const split = options.split ?? 'train';
  const splitId = options.splitId ?? `synth-${seed}`;
  const targetRooms = Math.max(2, Math.min(9, Math.round(options.roomCount ?? 4)));
  const maxDepth = Math.max(1, Math.ceil(Math.log2(targetRooms)) + 1);
  const outerW = options.outerWidthMeters ?? range(rng, 6, 11);
  const outerD = options.outerDepthMeters ?? range(rng, 5, 9);
  const pixelsPerMeter = options.pixelsPerMeter ?? 100;
  const marginPx = options.marginPx ?? 40;

  const leavesRects = [];
  splitRect([0, 0, outerW, outerD], 0, maxDepth, rng, leavesRects);
  if (leavesRects.length < 2) throw new Error('generator produced fewer than two rooms; widen the outer rectangle');

  // Label leaves by area band with probability weights (small rooms rarely
  // become living rooms; large rooms rarely become bathrooms).
  const leaves = leavesRects.map((rect) => {
    const area = rect[2] * rect[3];
    const narrow = Math.min(rect[2], rect[3]);
    const table = [
      { type: 'bathroom', weight: area < 6 ? 4 : area < 9 ? 1.5 : 0.3 },
      { type: 'hallway', weight: narrow < 1.8 ? 3 : rng() < 0.3 ? 0.6 : 0.15 },
      { type: 'kitchen', weight: area >= 7 && area < 16 ? 2.2 : area >= 16 ? 1.2 : 0.4 },
      { type: 'bedroom', weight: area >= 9 ? 2.2 : 0.5 },
      { type: 'study', weight: area >= 6 && area < 13 ? 1.2 : 0.3 },
      { type: 'living', weight: area >= 14 ? 3 : area >= 10 ? 1.2 : 0.2 },
    ];
    const total = table.reduce((s, r) => s + r.weight, 0);
    let roll = rng() * total;
    let chosen = ROOM_POOL.find((r) => r.type === 'bedroom');
    for (const row of table) {
      roll -= row.weight;
      if (roll <= 0) { chosen = ROOM_POOL.find((r) => r.type === row.type); break; }
    }
    return { rect, type: chosen };
  });

  // Unique ids: bathroom -> bathroom, bathroom-2, ...; living #1 preferred as entry.
  const counters = new Map();
  for (const leaf of leaves) {
    const base = leaf.type.type === 'living' ? 'living' : leaf.type.type;
    const n = (counters.get(base) ?? 0) + 1;
    counters.set(base, n);
    leaf.room = {
      id: n === 1 ? base : `${base}-${n}`,
      name: n === 1 ? leaf.type.name : `${leaf.type.name} ${n}`,
      type: leaf.type.type,
      rect: leaf.rect,
    };
  }
  const entry = leaves.find((l) => l.room.type === 'living') ?? leaves[0];
  const entryRoomId = entry.room.id;

  // Adjacency from shared segments.
  const adjacency = new Map(leaves.map((l) => [l.room.id, []]));
  const sharedByPair = new Map();
  for (let i = 0; i < leaves.length; i++) {
    for (let j = i + 1; j < leaves.length; j++) {
      const segs = sharedSegments(leaves[i].rect, leaves[j].rect);
      if (!segs.length) continue;
      const key = [leaves[i].room.id, leaves[j].room.id].sort().join('|');
      sharedByPair.set(key, segs);
      for (const seg of segs) {
        const length = Math.hypot(seg.end[0] - seg.start[0], seg.end[1] - seg.start[1]);
        adjacency.get(leaves[i].room.id).push({ other: leaves[j].room.id, segment: seg, length });
        adjacency.get(leaves[j].room.id).push({ other: leaves[i].room.id, segment: seg, length });
      }
    }
  }

  const doorSpecs = placeDoors(rng, leaves.map((l) => l.room), adjacency, entryRoomId);
  const windowSpecs = placeWindows(rng, outerW, outerD, leaves);

  // ---- pixel mapping helpers (imageOrigin = margin, rotation 0) ----
  const toPixel = ([x, z]) => [round6(marginPx + x * pixelsPerMeter), round6(marginPx + z * pixelsPerMeter)];
  const imageSize = {
    width: Math.ceil(marginPx * 2 + outerW * pixelsPerMeter),
    height: Math.ceil(marginPx * 2 + outerD * pixelsPerMeter),
  };

  const rooms = leaves.map((leaf) => {
    const [x, z, w, d] = leaf.rect;
    const worldBoundary = [[x, z], [x + w, z], [x + w, z + d], [x, z + d]].map(pt);
    return {
      id: leaf.room.id,
      name: leaf.room.name,
      type: leaf.room.type,
      worldBoundary,
      pixelBoundary: worldBoundary.map(toPixel),
      dimensionsMeters: { width: round6(w), depth: round6(d), areaM2: round6(w * d) },
    };
  });

  const spanPoints = (start, end, offset, width) => {
    const dx = end[0] - start[0], dz = end[1] - start[1];
    const len = Math.hypot(dx, dz);
    const ux = dx / len, uz = dz / len;
    const s = [start[0] + ux * offset, start[1] + uz * offset];
    const e = [start[0] + ux * (offset + width), start[1] + uz * (offset + width)];
    return [pt(s), pt(e)];
  };

  const openings = [];
  doorSpecs.forEach((spec, i) => {
    const { segment } = spec.hostWall;
    const [ws, we] = spanPoints(segment.start, segment.end, spec.offsetAlongSegment, spec.width);
    openings.push({
      id: `door-${i + 1}`,
      type: 'door',
      roomIds: [spec.hostWall.a, spec.hostWall.b].sort(),
      worldStart: ws,
      worldEnd: we,
      pixelStart: toPixel(ws),
      pixelEnd: toPixel(we),
      widthMeters: round6(spec.width),
      traversable: true,
      isOpen: true,
    });
  });
  windowSpecs.forEach((spec, i) => {
    openings.push({
      id: `window-${i + 1}`,
      type: 'window',
      roomIds: [...spec.roomIds].sort(),
      side: spec.side,
      worldStart: pt(spec.worldStart),
      worldEnd: pt(spec.worldEnd),
      pixelStart: toPixel(spec.worldStart),
      pixelEnd: toPixel(spec.worldEnd),
      widthMeters: round6(spec.width),
      traversable: false,
    });
  });

  const transform = {
    metersPerPixel: 1 / pixelsPerMeter,
    imageOrigin: [marginPx, marginPx],
    worldOrigin: [0, 0],
    rotationRadians: 0,
    coordinateConvention: 'image-x-right-y-down_to_world-x-right-z-forward',
    evidenceStatus: 'measured',
    scaleSource: 'synthetic_generator',
  };

  // Two known dimensions along the outer walls (as a user would trace).
  // pixelDistance must equal the distance between the ROUNDED pixel
  // endpoints, otherwise calibratePlanScaleFromMeasurements drifts by the
  // rounding error and a naive <1e-9 scale check fails.
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const measA = { pixelStart: toPixel([0, 0]), pixelEnd: toPixel([outerW, 0]), knownLengthMeters: round6(outerW) };
  const measB = { pixelStart: toPixel([outerW, 0]), pixelEnd: toPixel([outerW, outerD]), knownLengthMeters: round6(outerD) };
  const measurements = [
    { ...measA, pixelDistance: dist(measA.pixelStart, measA.pixelEnd) },
    { ...measB, pixelDistance: dist(measB.pixelStart, measB.pixelEnd) },
  ];

  const builderInput = {
    id: splitId,
    name: `Synthetic floor plan ${splitId}`,
    entryRoomId,
    rooms: rooms.map((r) => ({ id: r.id, name: r.name, pixelBoundary: r.pixelBoundary })),
    transform,
  };

  // Opening annotations WITHOUT wallId: wall ids are assigned by the builder,
  // so consumers resolve host walls after building (see groundTruth.hostWalls
  // hint + tools/syntheticDataset.mjs). pixel spans are ready to use as-is.
  // NOTE on doors: applyPlanOpeningAnnotations treats a door as closed unless
  // isOpen === true, and buildPropertyNavigationGraph only traverses open
  // doors. Ground-truth doors are therefore marked open so the generated
  // plan's navigation graph is fully connected from the entry room. A real
  // model/UI draft may legitimately predict closed doors; the eval harness
  // scores connectivity the same way either way.
  const openingAnnotations = openings.map((o) => ({
    id: o.id,
    type: o.type,
    pixelStart: o.pixelStart,
    pixelEnd: o.pixelEnd,
    widthMeters: o.widthMeters,
    roomIds: o.roomIds,
    ...(o.type === 'door' ? { isOpen: true } : {}),
  }));

  const groundTruth = {
    schemaVersion: 1,
    id: splitId,
    seed,
    split,
    generatedBy: 'holo-studio synthetic floor-plan generator (src/domain/property/syntheticPlanGenerator.mjs)',
    units: 'm',
    imageSize,
    pixelsPerMeter,
    outerSizeMeters: { width: round6(outerW), depth: round6(outerD) },
    entryRoomId,
    rooms,
    openings,
    measurements,
    transform,
    provenance: {
      status: 'synthetic_ground_truth',
      measuredDimensions: false,
      licence: 'CC0-equivalent: procedurally generated, no source data',
      notes: 'Synthetic layout for model training/evaluation only. Not a real property.',
    },
    builderInput,
    openingAnnotations,
  };

  return { groundTruth, builderInput, openingAnnotations, measurements, transform, imageSize };
}

/**
 * Generate one synthetic floor plan. Deterministic per (seed, options).
 * A small fraction of raw BSP layouts have a room whose only shared edge is
 * too short for a door; those are retried with derived seeds (seed*7919+k)
 * so callers still get a valid, fully-connected ground truth. The accepted
 * seed is recorded in groundTruth.seed so output stays reproducible.
 */
export function generateSyntheticFloorPlan(options = {}) {
  const baseSeed = options.seed ?? 1;
  let lastError;
  for (let attempt = 0; attempt < 12; attempt++) {
    try {
      return generateOnce({ ...options, seed: attempt === 0 ? baseSeed : baseSeed * 7919 + attempt });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}
