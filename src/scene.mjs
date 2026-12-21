export const pen = [
  { id: 'body', size: [0.28, 2.8, 0.28], position: [0, 0, 0], color: '#246b9c' },
  { id: 'refill', size: [0.09, 2.5, 0.09], position: [0, 0, 0], color: '#dce8ee' },
  { id: 'spring', size: [0.16, 0.35, 0.16], position: [0, -1.2, 0], color: '#e4b85a' },
  { id: 'tip', size: [0.18, 0.4, 0.18], position: [0, -1.6, 0], color: '#aab9c4' }
];

export function validateParts(parts) {
  if (!Array.isArray(parts) || parts.length === 0 || parts.length > 1000) throw new Error('Invalid parts');
  const ids = new Set();
  for (const p of parts) {
    if (!p || typeof p.id !== 'string' || !p.id || ids.has(p.id)) throw new Error('Invalid or duplicate ID');
    ids.add(p.id);
    for (const key of ['size', 'position']) {
      if (!Array.isArray(p[key]) || p[key].length !== 3 || !p[key].every(Number.isFinite)) throw new Error('Invalid vector');
    }
    if (p.size.some(n => n <= 0)) throw new Error('Size must be positive');
    if (typeof p.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Invalid color');
  }
  return parts;
}

// Return a new scene so callers can retain previous revisions for undo.
export function applyEdit(parts, edit) {
  validateParts(parts);
  const next = structuredClone(parts);
  if (edit?.type === 'add') next.push(structuredClone(edit.part));
  else if (edit?.type === 'move') {
    const part = next.find(p => p.id === edit.id);
    if (!part) throw new Error('Unknown part');
    part.position = structuredClone(edit.position);
  } else throw new Error('Unsupported edit');
  return validateParts(next);
}

export function explodedPosition(part, index, count, exploded) {
  return [part.position[0], part.position[1] + (exploded ? ((count - 1) / 2 - index) * 0.85 : 0), part.position[2]];
}
