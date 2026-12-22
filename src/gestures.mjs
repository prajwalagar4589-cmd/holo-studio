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
