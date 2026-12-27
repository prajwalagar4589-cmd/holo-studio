import { hypercar, kestrel, f22 } from './vehicles.mjs';

export const pen = [
  { id: 'body', size: [0.28, 2.8, 0.28], position: [0, 0, 0], color: '#246b9c' },
  { id: 'refill', size: [0.09, 2.5, 0.09], position: [0, 0, 0], color: '#dce8ee' },
  { id: 'spring', size: [0.16, 0.35, 0.16], position: [0, -1.2, 0], color: '#e4b85a', material: 'Stainless steel' },
  { id: 'tip', size: [0.18, 0.4, 0.18], position: [0, -1.6, 0], color: '#aab9c4', material: 'Brass' }
];

export function validateParts(parts) {
  if (!Array.isArray(parts) || !parts.length || parts.length > 1000) throw new Error('Invalid parts');
  const ids = new Set();
  for (const p of parts) {
    if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id)) throw new Error('Invalid or duplicate ID');
    ids.add(p.id);
    for (const k of ['size', 'position']) if (!Array.isArray(p[k]) || p[k].length !== 3 || !p[k].every(Number.isFinite)) throw new Error('Invalid vector');
    if (p.size.some(n => n <= 0) || !/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Invalid part geometry or color');
    const shape = p.shape ?? 'frustum';
    if (!['frustum', 'cylinder', 'box', 'sphere', 'plate', 'shaft', 'hole', 'slot', 'shell', 'ball', 'loft', 'fin', 'hinge', 'torus', 'gear'].includes(shape)) throw new Error('Unknown primitive shape');
    if ((shape === 'cylinder' || shape === 'shaft' || shape === 'hole') && Math.abs(p.size[0] - p.size[2]) > 1e-9) throw new Error('Cylinder/shaft/hole diameter must match on both ends');
    // plate is a thin box [width, thickness, depth]: the thin axis must actually
    // be thin relative to the face, otherwise callers should use a plain box.
    if (shape === 'plate' && Math.min(p.size[0], p.size[2]) < 4 * p.size[1]) throw new Error('Plate must be thin: smallest face dimension must be at least 4x thickness');
    // slot is an elongated hole marker: [slot width, length, width] with length >= width.
    if (shape === 'slot' && Math.abs(p.size[0] - p.size[2]) > 1e-9) throw new Error('Slot width must match on x and z');
    if (shape === 'slot' && p.size[1] < p.size[0]) throw new Error('Slot length (y) must be at least its width');
    if (shape === 'sphere' && (Math.abs(p.size[0] - p.size[1]) > 1e-9 || Math.abs(p.size[1] - p.size[2]) > 1e-9)) throw new Error('Sphere dimensions must use one diameter on all axes');
    if (p.scale !== undefined && (!Array.isArray(p.scale) || p.scale.length !== 3 || !p.scale.every(n => Number.isFinite(n) && n > 0 && n <= 10))) throw new Error('Invalid scale');
    if (p.material !== undefined && !['ABS','Nylon','Polycarbonate','Aluminium','Stainless steel','Brass'].includes(p.material)) throw new Error('Unknown material');
  }
  return parts;
}

export function applyEdit(parts, edit) {
  validateParts(parts);
  const next = structuredClone(parts), p = next.find(x => x.id === edit?.id);
  if (edit?.type === 'add') next.push(structuredClone(edit.part));
  else if (!p) throw new Error('Unknown part');
  else if (edit.type === 'move') p.position = structuredClone(edit.position);
  else if (edit.type === 'color') p.color = edit.color;
  else if (edit.type === 'configure') { p.scale = structuredClone(edit.scale); p.material = edit.material; }
  else throw new Error('Unsupported edit');
  return validateParts(next);
}

export function explodedPosition(part, index, count, exploded) {
  return [part.position[0], part.position[1] + (exploded ? ((count - 1) / 2 - index) * 0.85 : 0), part.position[2]];
}

// Wireframe vehicle scenes restored from the project's own uploads
// (src/vehicles.mjs): hypercar, Kestrel jet, F-22 Raptor. Every part
// carries wireframe:true and a label; they validate like any scene.
export const SCENES = {
  pen: { name: 'Pen assembly (Milestone 1)', parts: pen },
  hypercar: { name: 'Hypercar wireframe', parts: hypercar() },
  kestrel: { name: 'Kestrel wireframe', parts: kestrel() },
  f22: { name: 'F-22 Raptor wireframe', parts: f22() },
};

export function partVolume(p) {
  if (p.shape === 'cylinder') return Math.PI * Math.pow(p.size[0] / 2, 2) * p.size[1];
  const base = p.size[0] * p.size[1] * p.size[2];
  return p.rounded ? base * 0.92 : base; // bevel removes a little volume
}

export function sceneStats(parts) {
  validateParts(parts);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let volume = 0, cx = 0, cy = 0, cz = 0;
  for (const p of parts) {
    const v = partVolume(p); volume += v;
    cx += p.position[0] * v; cy += p.position[1] * v; cz += p.position[2] * v;
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p.position[i] - p.size[i] / 2);
      max[i] = Math.max(max[i], p.position[i] + p.size[i] / 2);
    }
  }
  const overlaps = [];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const a = parts[i], b = parts[j];
    const hit = [0, 1, 2].every(k => Math.abs(a.position[k] - b.position[k]) < (a.size[k] + b.size[k]) / 2);
    if (hit) overlaps.push(`${a.id} overlaps ${b.id}`);
  }
  return {
    count: parts.length,
    dimensions: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
    min, max, volume,
    centerOfMass: volume > 0 ? [cx / volume, cy / volume, cz / volume] : [0, 0, 0],
    overlaps,
  };
}
