export function createDoublePressDetector({ minIntervalMs = 80, maxIntervalMs = 450 } = {}) {
  if (!Number.isFinite(minIntervalMs) || !Number.isFinite(maxIntervalMs)
      || minIntervalMs < 0 || maxIntervalMs <= minIntervalMs) {
    throw new RangeError('Double-press timing bounds are invalid');
  }
  let firstPressAt = null;
  return {
    press(now = Date.now()) {
      if (!Number.isFinite(now)) throw new TypeError('Press time must be finite');
      if (firstPressAt === null || now - firstPressAt > maxIntervalMs || now - firstPressAt < minIntervalMs) {
        firstPressAt = now;
        return false;
      }
      firstPressAt = null;
      return true;
    },
    reset() { firstPressAt = null; }
  };
}
