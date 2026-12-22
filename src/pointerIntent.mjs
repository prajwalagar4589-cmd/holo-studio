export function isClickMovement(start, end, maxDistance = 5) {
  if (!Array.isArray(start) || !Array.isArray(end) || start.length !== 2 || end.length !== 2 ||
      ![...start, ...end].every(Number.isFinite)) {
    throw new TypeError('Pointer coordinates must be finite 2D points');
  }
  if (!Number.isFinite(maxDistance) || maxDistance < 0) {
    throw new RangeError('Maximum click movement must be a non-negative finite number');
  }
  return Math.hypot(end[0] - start[0], end[1] - start[1]) <= maxDistance;
}
