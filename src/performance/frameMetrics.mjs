function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const index = Math.max(0, Math.ceil(p * sorted.length) - 1);
  return sorted[index];
}

/**
 * Rolling frame-time sampler. Feed monotonic timestamps (milliseconds) from
 * requestAnimationFrame or the renderer clock. It does not schedule frames.
 */
export function createFrameMetrics({ sampleLimit = 240 } = {}) {
  if (!Number.isInteger(sampleLimit) || sampleLimit < 2 || sampleLimit > 10000) {
    throw new RangeError('sampleLimit must be an integer between 2 and 10000');
  }
  let previous = null;
  let deltas = [];

  function snapshot() {
    if (deltas.length === 0) {
      return { samples: 0, fps: null, meanFrameTimeMs: null, p50FrameTimeMs: null, p95FrameTimeMs: null, p99FrameTimeMs: null };
    }
    const sorted = [...deltas].sort((a, b) => a - b);
    const mean = deltas.reduce((sum, value) => sum + value, 0) / deltas.length;
    return {
      samples: deltas.length,
      fps: 1000 / mean,
      meanFrameTimeMs: mean,
      p50FrameTimeMs: percentile(sorted, 0.50),
      p95FrameTimeMs: percentile(sorted, 0.95),
      p99FrameTimeMs: percentile(sorted, 0.99)
    };
  }

  return {
    record(timestampMs) {
      if (!Number.isFinite(timestampMs)) throw new TypeError('timestamp must be finite');
      if (previous !== null) {
        const delta = timestampMs - previous;
        if (delta <= 0) throw new RangeError('timestamps must be strictly increasing');
        deltas.push(delta);
        if (deltas.length > sampleLimit) deltas = deltas.slice(-sampleLimit);
      }
      previous = timestampMs;
      return snapshot();
    },
    snapshot,
    reset() {
      previous = null;
      deltas = [];
    }
  };
}
