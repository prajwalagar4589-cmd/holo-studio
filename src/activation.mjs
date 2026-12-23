export function createDoublePressDetector({ minIntervalMs = 80, maxIntervalMs = 450 } = {}) {
  let lastPressAt = null;
  return {
    press(now = Date.now()) {
      if (lastPressAt === null || now - lastPressAt > maxIntervalMs || now - lastPressAt < minIntervalMs) {
        lastPressAt = now;
        return false;
      }
      lastPressAt = null;
      return true;
    },
    reset() {
      lastPressAt = null;
    }
  };
}

export function toggleActivationMode(mode) {
  if (mode === 'standby') return 'active';
  if (mode === 'active') return 'standby';
  throw new Error(`Unknown activation mode: ${mode}`);
}
