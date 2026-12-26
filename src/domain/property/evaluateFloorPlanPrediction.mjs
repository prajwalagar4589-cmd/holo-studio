/**
 * Track-B evaluation metrics for floor-plan reconstruction.
 *
 * Scores a PREDICTION against ground truth, where both use the same shapes:
 *   prediction = { rooms: [{id, name?, pixelBoundary | worldBoundary}],
 *                  openings?: [{id?, type, pixelStart?, pixelEnd?, worldStart?, worldEnd?, roomIds?}],
 *                  transform?, metersPerPixel? }
 *
 * Any room boundary is normalised to pixel coordinates (via the prediction's
 * own transform when only world coords are given). Metrics:
 *   - roomBoundaryErrorMeters: mean/max vertex distance after greedy matching
 *   - roomCountError / roomIoU: set overlap by pixel polygon IoU
 *   - wallLengthError: total wall length difference (from room edges, deduped)
 *   - openingDetection: greedy span matching -> precision/recall by type
 *   - connectivity: is every GT room reachable from the entry in the
 *     PREDICTED door graph (rooms matched by IoU)?
 *   - scaleError: |predicted ppm - gt ppm| / gt ppm  (when both known)
 *
 * Polygon IoU uses a fine raster grid (0.02 m cells in pixel space) —
 * deterministic and dependency-free; fine for the eval-scale plans here.
 */
import { buildPropertyNavigationGraph } from './navigationGraph.mjs';

const EPS = 1e-9;

// ---------------------------------------------------------------- geometry

function polygonArea(points) {
  let s = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
}

function pointInPolygon([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function rasterize(poly, cell) {
  const cells = new Set();
  if (poly.length < 3) return cells;
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const minX = Math.floor(Math.min(...xs) / cell), maxX = Math.ceil(Math.max(...xs) / cell);
  const minY = Math.floor(Math.min(...ys) / cell), maxY = Math.ceil(Math.max(...ys) / cell);
  for (let gx = minX; gx <= maxX; gx++) {
    for (let gy = minY; gy <= maxY; gy++) {
      const cx = (gx + 0.5) * cell, cy = (gy + 0.5) * cell;
      if (pointInPolygon([cx, cy], poly)) cells.add(`${gx},${gy}`);
    }
  }
  return cells;
}

function iou(a, b, cell = 4) {
  // cell in pixels (predictions are pixel-space here)
  const ra = rasterize(a, cell);
  const rb = rasterize(b, cell);
  let inter = 0;
  for (const c of ra) if (rb.has(c)) inter++;
  const union = ra.size + rb.size - inter;
  return union ? inter / union : 0;
}

const boundaryOf = (room) => room.pixelBoundary ?? room.worldBoundary ?? room.boundary?.points;
const spanOf = (o) => (o.pixelStart ? [o.pixelStart, o.pixelEnd] : [o.worldStart, o.worldEnd]);

function spanMidpoint([a, b]) {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}

function totalWallLength(rooms) {
  const seen = new Set();
  let total = 0;
  const key = (p) => `${Math.round(p[0] * 1e4)},${Math.round(p[1] * 1e4)}`;
  for (const room of rooms) {
    const pts = boundaryOf(room);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const k = [key(a), key(b)].sort().join('|');
      if (seen.has(k)) continue;
      seen.add(k);
      total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  }
  return total;
}

// ---------------------------------------------------------------- matching

/** Greedy best-IoU matching between GT rooms and predicted rooms (pixel space). */
export function matchRooms(gtRooms, predRooms, cellPx = 4) {
  const candidates = [];
  gtRooms.forEach((gt, gi) => {
    const gb = boundaryOf(gt);
    predRooms.forEach((pr, pi) => {
      const score = iou(gb, boundaryOf(pr), cellPx);
      if (score > 0) candidates.push({ gi, pi, iou: score });
    });
  });
  candidates.sort((a, b) => b.iou - a.iou);
  const usedG = new Set(), usedP = new Set();
  const pairs = [];
  for (const c of candidates) {
    if (usedG.has(c.gi) || usedP.has(c.pi)) continue;
    usedG.add(c.gi); usedP.add(c.pi);
    pairs.push({ gtIndex: c.gi, predIndex: c.pi, iou: c.iou });
  }
  return {
    pairs,
    unmatchedGt: gtRooms.map((_, i) => i).filter((i) => !usedG.has(i)),
    unmatchedPred: predRooms.map((_, i) => i).filter((i) => !usedP.has(i)),
  };
}

function vertexError(gtBoundary, predBoundary) {
  // Resample both polygons' vertices: distance from each GT vertex to nearest pred vertex.
  let sum = 0, max = 0;
  for (const g of gtBoundary) {
    let best = Infinity;
    for (const p of predBoundary) best = Math.min(best, Math.hypot(g[0] - p[0], g[1] - p[1]));
    sum += best;
    max = Math.max(max, best);
  }
  return { mean: sum / Math.max(1, gtBoundary.length), max };
}

// ---------------------------------------------------------------- main API

/**
 * Score a prediction against ground truth (a generated groundTruth object).
 * Both sides are expected in pixel coordinates; world-only predictions need a
 * transform with metersPerPixel + imageOrigin (metersPerPixel used to rescale).
 */
export function evaluateFloorPlanPrediction(groundTruth, prediction, options = {}) {
  const cellPx = options.cellPx ?? 4;
  const openingMatchTolerancePx = options.openingMatchTolerancePx ?? 40;
  const metersPerPixel = groundTruth.transform?.metersPerPixel ?? 1 / (groundTruth.pixelsPerMeter ?? 100);
  const toMeters = (px) => px * metersPerPixel;

  const gtRooms = groundTruth.rooms ?? [];
  const predRooms = prediction.rooms ?? [];

  // Normalise predicted boundaries to pixels when only world coords given.
  const normPredRooms = predRooms.map((r) => {
    if (r.pixelBoundary) return r;
    if (r.worldBoundary && prediction.transform?.metersPerPixel) {
      const mpp = prediction.transform.metersPerPixel;
      const origin = prediction.transform.imageOrigin ?? [0, 0];
      return {
        ...r,
        pixelBoundary: r.worldBoundary.map(([x, y]) => [origin[0] + x / mpp, origin[1] + y / mpp]),
      };
    }
    return r;
  });

  const { pairs, unmatchedGt, unmatchedPred } = matchRooms(gtRooms, normPredRooms, cellPx);

  const perRoom = pairs.map(({ gtIndex, predIndex, iou: score }) => {
    const verr = vertexError(boundaryOf(gtRooms[gtIndex]), boundaryOf(normPredRooms[predIndex]));
    return {
      gtRoomId: gtRooms[gtIndex].id,
      predRoomId: normPredRooms[predIndex].id,
      iou: score,
      boundaryErrorMeters: { mean: toMeters(verr.mean), max: toMeters(verr.max) },
    };
  });

  const meanBoundaryError = perRoom.length
    ? perRoom.reduce((s, r) => s + r.boundaryErrorMeters.mean, 0) / perRoom.length
    : null;
  const maxBoundaryError = perRoom.length
    ? Math.max(...perRoom.map((r) => r.boundaryErrorMeters.max))
    : null;
  const meanIou = perRoom.length
    ? perRoom.reduce((s, r) => s + r.iou, 0) / perRoom.length
    : 0;

  const gtWall = totalWallLength(gtRooms);
  const predWall = totalWallLength(normPredRooms);
  const wallLengthErrorMeters = Math.abs(gtWall - predWall) * metersPerPixel;

  // --- openings: greedy midpoint matching per type ---
  const gtOpenings = groundTruth.openings ?? [];
  const predOpenings = prediction.openings ?? [];
  const perType = {};
  for (const type of ['door', 'window']) {
    const gts = gtOpenings.filter((o) => o.type === type);
    const prs = predOpenings.filter((o) => o.type === type);
    const used = new Array(prs.length).fill(false);
    let matched = 0;
    const centerErrors = [];
    for (const g of gts) {
      const gm = spanMidpoint(spanOf(g));
      let bestIdx = -1, bestDist = Infinity;
      prs.forEach((p, i) => {
        if (used[i]) return;
        const pm = spanMidpoint(spanOf(p));
        const d = Math.hypot(gm[0] - pm[0], gm[1] - pm[1]);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      });
      if (bestIdx >= 0 && bestDist <= openingMatchTolerancePx) {
        used[bestIdx] = true;
        matched++;
        centerErrors.push(toMeters(bestDist));
      }
    }
    perType[type] = {
      groundTruth: gts.length,
      predicted: prs.length,
      matched,
      // No predictions of this type => no false positives; precision reads 1
      // and recall (0 when ground truth exists) carries the miss signal.
      precision: prs.length ? matched / prs.length : 1,
      recall: gts.length ? matched / gts.length : 1,
      meanCenterErrorMeters: centerErrors.length
        ? centerErrors.reduce((a, b) => a + b, 0) / centerErrors.length
        : null,
    };
  }

  // --- connectivity: predicted door graph over IoU-matched rooms ---
  const gtIndexByPredRoomId = new Map(
    pairs.map(({ gtIndex, predIndex }) => [normPredRooms[predIndex].id, gtRooms[gtIndex].id]),
  );
  const predProperty = {
    rooms: normPredRooms.map((r) => ({ id: r.id, name: r.name ?? r.id })),
    walls: (prediction.openings ?? [])
      .filter((o) => o.type === 'door' && o.roomIds?.length === 2)
      .map((o, i) => ({
        id: `pred-door-wall-${i}`,
        roomIds: o.roomIds,
        openings: [{ id: o.id ?? `pred-door-${i}`, traversable: true, isOpen: o.isOpen !== false, connectsRoomIds: o.roomIds }],
      })),
  };
  let connectivity = { allReachable: false, reachableCount: 0, gtRoomCount: gtRooms.length };
  try {
    const nav = buildPropertyNavigationGraph(predProperty);
    // Map predicted entry (first matched pred room standing in for GT entry) -> reachable GT ids.
    const entryPred = pairs.find(({ gtIndex }) => gtRooms[gtIndex].id === groundTruth.entryRoomId);
    if (entryPred) {
      const reachablePred = new Set(nav.reachableFrom(normPredRooms[entryPred.predIndex].id));
      const reachableGt = new Set(
        [...reachablePred].map((pid) => gtIndexByPredRoomId.get(pid)).filter(Boolean),
      );
      connectivity = {
        allReachable: reachableGt.size === gtRooms.length,
        reachableCount: reachableGt.size,
        gtRoomCount: gtRooms.length,
      };
    }
  } catch { /* connectivity stays not-all-reachable */ }

  // --- scale ---
  let scaleError = null;
  const predMpp = prediction.transform?.metersPerPixel ?? prediction.metersPerPixel;
  if (predMpp && metersPerPixel) scaleError = Math.abs(predMpp - metersPerPixel) / metersPerPixel;

  return {
    metrics: {
      roomCount: { groundTruth: gtRooms.length, predicted: predRooms.length, error: predRooms.length - gtRooms.length },
      matchedRooms: pairs.length,
      unmatchedGroundTruthRooms: unmatchedGt.map((i) => gtRooms[i].id),
      unmatchedPredictedRooms: unmatchedPred.map((i) => normPredRooms[i].id),
      meanRoomIoU: meanIou,
      roomBoundaryErrorMeters: { mean: meanBoundaryError, max: maxBoundaryError },
      wallLengthErrorMeters,
      openings: perType,
      connectivity,
      scaleErrorRelative: scaleError,
    },
    perRoom,
  };
}

/** Perfect-prediction report: rooms/openings taken straight from ground truth. */
export function perfectPredictionFromGroundTruth(groundTruth) {
  return {
    rooms: groundTruth.rooms.map((r) => ({ id: r.id, name: r.name, pixelBoundary: r.pixelBoundary })),
    openings: groundTruth.openings.map((o) => ({
      id: o.id,
      type: o.type,
      pixelStart: o.pixelStart,
      pixelEnd: o.pixelEnd,
      roomIds: o.roomIds,
      isOpen: o.isOpen,
    })),
    transform: groundTruth.transform,
  };
}
