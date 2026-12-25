// Pure gesture logic fed by normalized hand landmarks (MediaPipe 21-point format).
// No DOM, camera, or framework code lives here so every rule is unit-testable.
// Landmark indices: 0 wrist, 4 thumb tip, 8 index tip, 9 middle MCP,
// 12 middle tip, 16 ring tip, 20 pinky tip.

// Feed normalized hand landmarks from a tracker. Pinch hysteresis prevents chatter.
export function createGestureMapper({ close = 0.045, open = 0.075 } = {}) {
  if (!Number.isFinite(close) || !Number.isFinite(open) || !(close > 0 && open > close)) throw new Error('Invalid thresholds');
  let pinched = false;
  return function map(landmarks) {
    if (!landmarks || !landmarks[4] || !landmarks[8]) { pinched = false; return null; }
    const a = landmarks[4], b = landmarks[8];
    if (![a.x,a.y,b.x,b.y].every(Number.isFinite)) { pinched = false; return null; }
    const distance = Math.hypot(a.x-b.x, a.y-b.y);
    if (!pinched && distance < close) { pinched = true; return 'pinch-start'; }
    if (pinched && distance > open) { pinched = false; return 'pinch-end'; }
    return null;
  };
}

const TIP_PAIRS = [[8, 6], [12, 10], [16, 14], [20, 18]]; // tip, pip per finger

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

function handScale(landmarks) {
  const scale = dist(landmarks[0], landmarks[9]);
  return scale > 0 && Number.isFinite(scale) ? scale : null;
}

function fingerExtended(landmarks, tip, pip, scale) {
  return dist(landmarks[tip], landmarks[0]) > dist(landmarks[pip], landmarks[0]) * 1.08
    && dist(landmarks[tip], landmarks[pip]) > scale * 0.18;
}

export function classifyHand(landmarks) {
  if (!landmarks || landmarks.length < 21) return 'none';
  const pts = [landmarks[4], landmarks[8], landmarks[0], landmarks[9]];
  if (!pts.every(p => p && [p.x, p.y].every(Number.isFinite))) return 'none';
  const scale = handScale(landmarks);
  if (!scale) return 'none';

  const pinchRatio = dist(landmarks[4], landmarks[8]) / scale;
  if (pinchRatio < 0.25) return 'pinch';

  const extended = TIP_PAIRS.map(([tip, pip]) => fingerExtended(landmarks, tip, pip, scale));
  const [index, middle, ring, pinky] = extended;
  if (index && !middle && !ring && !pinky) return 'point';
  if (index && middle && ring && pinky) return 'open';
  return 'other';
}

export function indexTipNDC(landmarks) {
  if (!landmarks || !landmarks[8]) return null;
  const { x, y } = landmarks[8];
  if (![x, y].every(Number.isFinite)) return null;
  // MediaPipe image coords are y-down; NDC for raycasting is y-up.
  return [Math.min(1, Math.max(-1, x * 2 - 1)), Math.min(1, Math.max(-1, 1 - y * 2))];
}

export function createLandmarkSmoother(alpha = 0.35) {
  if (!(alpha > 0 && alpha <= 1)) throw new Error('Invalid smoothing alpha');
  let prev = null;
  return function smooth(landmarks) {
    if (!landmarks) { prev = null; return null; }
    if (!prev || prev.length !== landmarks.length) {
      prev = landmarks.map(p => ({ ...p }));
      return prev.map(p => ({ ...p }));
    }
    prev = landmarks.map((p, i) => ({
      x: prev[i].x + (p.x - prev[i].x) * alpha,
      y: prev[i].y + (p.y - prev[i].y) * alpha,
      z: (prev[i].z ?? 0) + ((p.z ?? 0) - (prev[i].z ?? 0)) * alpha,
    }));
    return prev.map(p => ({ ...p }));
  };
}

// Stateful point -> select/pinch/open decoder with debounce and tracking-loss handling.
// Emits: 'point' (with ndc), 'select-candidate', 'pinch-start', 'pinch-move' (with ndc),
// 'pinch-end', 'open-hand', 'tracking-lost'.
export function createGestureSession({
  pinch,
  dwellMs = 450,
  openDebounceMs = 350,
  now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
} = {}) {
  const mapPinch = pinch ?? createGestureMapper();
  let mode = 'idle'; // idle | pointing | pinched
  let pointStartedAt = 0;
  let lastOpenAt = -Infinity;
  let wasPinched = false;

  function reset() {
    mode = 'idle';
    wasPinched = false;
    mapPinch(null);
  }

  return function feed(landmarks) {
    const t = now();
    const kind = classifyHand(landmarks);
    const ndc = kind === 'point' || kind === 'pinch' ? indexTipNDC(landmarks) : null;

    if (kind === 'none') {
      const lost = mode !== 'idle' || wasPinched;
      reset();
      return lost ? { type: 'tracking-lost' } : null;
    }

    if (kind === 'pinch') {
      const event = mapPinch(landmarks);
      if (event === 'pinch-end') { mode = 'idle'; wasPinched = false; return { type: 'pinch-end' }; }
      if (event === 'pinch-start' || !wasPinched) {
        mode = 'pinching'; wasPinched = true;
        return { type: 'pinch-start', ndc };
      }
      mode = 'pinching';
      return { type: 'pinch-move', ndc };
    }

    // Any non-pinch pose ends an active pinch explicitly.
    const pinchEvent = mapPinch(landmarks);
    if (pinchEvent === 'pinch-end' || wasPinched) {
      wasPinched = false;
      mode = 'idle';
      if (kind === 'point') { mode = 'pointing'; pointStartedAt = t; }
      return { type: 'pinch-end' };
    }

    if (kind === 'point') {
      if (mode !== 'pointing') { mode = 'pointing'; pointStartedAt = t; return { type: 'point', ndc }; }
      if (t - pointStartedAt >= dwellMs) {
        pointStartedAt = t; // re-arm so a held point does not spam selects
        return { type: 'select-candidate', ndc };
      }
      return { type: 'point', ndc };
    }

    if (kind === 'open') {
      mode = 'idle';
      if (t - lastOpenAt >= openDebounceMs) { lastOpenAt = t; return { type: 'open-hand' }; }
      return null;
    }

    mode = 'idle';
    return null;
  };
}


/**
 * Two-hand scale gesture: pinch with both hands, then move the hands apart/together.
 * The factor is relative to the distance at the moment both pinches become active.
 */
export function createTwoHandScaleSession({
  pinchRatioThreshold = 0.25,
  minHandDistance = 0.06,
  minScaleFactor = 0.25,
  maxScaleFactor = 4
} = {}) {
  let active = false;
  let waitingForRelease = false;
  let startDistance = 0;
  let lastFactor = 1;

  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const isPinching = (hand) => {
    if (!Array.isArray(hand) || hand.length < 10) return false;
    const points = [hand[0], hand[4], hand[8], hand[9]];
    if (!points.every(point => point && Number.isFinite(point.x) && Number.isFinite(point.y))) return false;
    const size = distance(hand[0], hand[9]);
    return size > 0 && Number.isFinite(size) && distance(hand[4], hand[8]) / size <= pinchRatioThreshold;
  };
  const palmCenter = (hand) => ({
    x: (hand[0].x + hand[9].x) / 2,
    y: (hand[0].y + hand[9].y) / 2
  });

  const session = (hands) => {
    const left = hands?.[0];
    const right = hands?.[1];
    const leftPinching = isPinching(left);
    const rightPinching = isPinching(right);
    const bothPinching = leftPinching && rightPinching;
    const anyPinching = leftPinching || rightPinching;

    if (waitingForRelease) {
      if (!anyPinching) {
        waitingForRelease = false;
        return { type: 'scale-ready' };
      }
      return { type: 'scale-wait-release' };
    }

    if (!active && bothPinching) {
      const currentDistance = distance(palmCenter(left), palmCenter(right));
      if (!Number.isFinite(currentDistance) || currentDistance < minHandDistance) return null;
      active = true;
      startDistance = currentDistance;
      lastFactor = 1;
      return { type: 'scale-start', factor: 1, distance: currentDistance };
    }

    if (active && bothPinching) {
      const currentDistance = distance(palmCenter(left), palmCenter(right));
      if (!Number.isFinite(currentDistance) || !(startDistance > 0)) return null;
      const factor = Math.max(minScaleFactor, Math.min(maxScaleFactor, currentDistance / startDistance));
      lastFactor = factor;
      return { type: 'scale-change', factor, distance: currentDistance };
    }

    if (active) {
      active = false;
      waitingForRelease = anyPinching;
      const factor = lastFactor;
      startDistance = 0;
      lastFactor = 1;
      return { type: 'scale-end', factor };
    }
    return null;
  };

  session.reset = () => {
    active = false;
    waitingForRelease = false;
    startDistance = 0;
    lastFactor = 1;
  };
  return session;
}

// Convert pinch edges into one explode toggle with cooldown. Lost tracking must not fire a delayed command.
export function createExplodeCommand({ mapper = createGestureMapper(), cooldownMs = 800, now = () => Date.now() } = {}) {
  if (!(cooldownMs >= 0)) throw new Error('Invalid cooldown');
  let lastToggle = -Infinity;
  return {
    ingest(landmarks) {
      const event = mapper(landmarks);
      if (event !== 'pinch-start') return null;
      const t = now();
      if (t - lastToggle < cooldownMs) return null;
      lastToggle = t;
      return 'toggle-explode';
    }
  };
}
