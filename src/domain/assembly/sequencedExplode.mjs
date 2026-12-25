// Assembly-sequence positioning for canonical scenes: parts move from their
// exploded offset to their assembled translation, one timeline window each,
// in entity order. Pure — complements explodeTransforms.mjs (which computes
// the exploded endpoints); this interpolates between them over `sequence` 0..1.

/**
 * Blend exploded -> assembled positions for `parts` (canonical entities).
 * Returns a Map<entityId, [x,y,z]>. sequence 0 = exploded, 1 = assembled.
 */
export function sequencedPositions(parts, explodedMap, sequence) {
  const out = new Map();
  const clamped = Math.max(0, Math.min(1, sequence || 0));
  const count = parts.length;
  parts.forEach((part, index) => {
    const assembled = part.transform.translation;
    const exploded = explodedMap?.get(part.id) ?? assembled;
    if (count <= 1) { out.set(part.id, [...assembled]); return; }
    const windowSize = 1 / count;
    const start = (index / count) * (1 - windowSize);
    const local = Math.max(0, Math.min(1, (clamped - start) / windowSize));
    out.set(part.id, [0, 1, 2].map((a) => exploded[a] + (assembled[a] - exploded[a]) * local));
  });
  return out;
}
