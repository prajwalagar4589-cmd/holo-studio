export function createDoublePressDetector({ minIntervalMs = 80, maxIntervalMs = 450 } = {}) {
  if (!Number.isFinite(minIntervalMs) || !Number.isFinite(maxIntervalMs)
      || minIntervalMs < 0 || maxIntervalMs <= minIntervalMs) {
    throw new RangeError('Double-press timing bounds are invalid');
  }
  let firstPressAt = null;
  let lastRawPressAt = null;
  return {
    press(now = Date.now()) {
      if (!Number.isFinite(now)) throw new TypeError('Press time must be finite');
      // Ignore switch/key bounce without allowing the bounce to become a new first click.
      if (lastRawPressAt !== null && now - lastRawPressAt < minIntervalMs) return false;
      lastRawPressAt = now;
      if (firstPressAt === null || now - firstPressAt > maxIntervalMs) {
        firstPressAt = now;
        return false;
      }
      firstPressAt = null;
      return true;
    },
    reset() {
      firstPressAt = null;
      lastRawPressAt = null;
    }
  };
}
