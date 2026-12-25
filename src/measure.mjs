// Distance measurement between two 3D points. Pure, renderer-independent.
export function distanceBetween(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== 3 || b.length !== 3
      || !a.every(Number.isFinite) || !b.every(Number.isFinite)) {
    throw new Error('Points must be [x,y,z] finite numbers');
  }
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

/** Per-axis deltas, handy for dimension readouts. */
export function deltaBetween(a, b) {
  distanceBetween(a, b); // validates
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
}
