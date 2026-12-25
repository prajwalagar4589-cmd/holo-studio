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
  else if (edit.type === 'configure') { p.scale = structuredClone(edit.scale); p.material = edit.material; }
  else throw new Error('Unsupported edit');
  return validateParts(next);
}

export function explodedPosition(part, index, count, exploded) {
  return [part.position[0], part.position[1] + (exploded ? ((count - 1) / 2 - index) * 0.85 : 0), part.position[2]];
}
