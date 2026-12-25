// Camera preset math (pure). Given scene bounds/centre, produce camera
// positions for standard views. Renderer just applies position + lookAt target.

export const VIEWS = ['Perspective', 'Front', 'Back', 'Left', 'Right', 'Top', 'Bottom'];

export function viewPosition(view, centre, dist) {
  const [cx, cy, cz] = centre;
  const d = Math.max(0.1, dist);
  switch (view) {
    case 'Front': return [cx, cy, cz + d];
    case 'Back': return [cx, cy, cz - d];
    case 'Left': return [cx - d, cy, cz];
    case 'Right': return [cx + d, cy, cz];
    case 'Top': return [cx, cy + d, cz + 1e-4];
    case 'Bottom': return [cx, cy - d, cz + 1e-4];
    case 'Perspective':
    default: return [cx + d * 0.62, cy + d * 0.34, cz + d * 0.72];
  }
}

/** Distance that frames a bounding sphere of `radius` at `fovDeg` with margin. */
export function fitDistance(radius, fovDeg = 42, margin = 1.35) {
  const r = Math.max(0.01, radius);
  const halfFov = (Math.max(5, Math.min(120, fovDeg)) * Math.PI) / 360;
  return (r / Math.tan(halfFov)) * margin;
}

export function boundsRadius(bounds) {
  if (!bounds) return 1;
  const size = bounds.size.map(v => Math.max(0.01, v));
  return 0.5 * Math.hypot(size[0], size[1], size[2]);
}

export function boundsCentre(bounds) {
  if (!bounds) return [0, 0, 0];
  return bounds.min.map((v, i) => (v + bounds.max[i]) / 2);
}
