// Guidance for chest/collar-mounted cameras. This is a framing aid, not a gesture classifier.
const DEFAULT_MARGIN = 0.055;
const DEFAULT_MIN_SPAN = 0.065;

export function getCameraFramingStatus(hands, { margin = DEFAULT_MARGIN, minSpan = DEFAULT_MIN_SPAN } = {}) {
  if (!Array.isArray(hands) || !Number.isFinite(margin) || margin < 0 || margin >= 0.25 || !Number.isFinite(minSpan) || minSpan <= 0 || minSpan >= 1) {
    throw new RangeError('Invalid camera framing inputs');
  }
  const visible = hands.filter(hand => Array.isArray(hand) && hand.length >= 21 && hand.every(point =>
    point && Number.isFinite(point.x) && Number.isFinite(point.y)
  ));
  if (!visible.length) return { state: 'none', message: 'Show a hand in the camera view.', handCount: 0 };

  const points = visible.flat();
  const minX = Math.min(...points.map(point => point.x));
  const maxX = Math.max(...points.map(point => point.x));
  const minY = Math.min(...points.map(point => point.y));
  const maxY = Math.max(...points.map(point => point.y));
  if (minX < margin || maxX > 1 - margin || minY < margin || maxY > 1 - margin) {
    return { state: 'edge', message: 'Hands are near the frame edge — move them inward or tilt the camera.', handCount: visible.length };
  }
  if (Math.max(maxX - minX, maxY - minY) < minSpan) {
    return { state: 'small', message: 'Hands look distant or too small — bring them slightly closer.', handCount: visible.length };
  }
  return {
    state: 'good',
    message: visible.length > 1 ? 'Both hands are visible and comfortably framed.' : 'One hand is visible and comfortably framed.',
    handCount: visible.length
  };
}
