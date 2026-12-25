/**
 * Deterministic, non-destructive explode-view transforms for one assembly level.
 * Offsets are derived from the original child translations on every call; they
 * are never accumulated into saved scene transforms.
 */
export function computeExplodedTransforms(entities, assemblyId, distance = 0.75) {
  if (!Array.isArray(entities)) throw new TypeError('entities must be an array');
  if (typeof assemblyId !== 'string' || !assemblyId) throw new TypeError('assemblyId is required');
  if (!Number.isFinite(distance) || distance < 0 || distance > 100) {
    throw new RangeError('distance must be finite and between 0 and 100');
  }

  const ids = new Set();
  for (const entity of entities) {
    if (!entity || typeof entity.id !== 'string' || !entity.id || ids.has(entity.id)) {
      throw new TypeError('entities must have unique non-empty IDs');
    }
    ids.add(entity.id);
    const t = entity.transform?.translation;
    if (!Array.isArray(t) || t.length !== 3 || !t.every(Number.isFinite)) {
      throw new TypeError(`entity ${entity.id} has an invalid translation`);
    }
  }
  if (!ids.has(assemblyId)) throw new Error('assembly does not exist');

  const children = entities.filter((entity) => entity.parentId === assemblyId);
  if (children.length === 0) return new Map();

  const center = [0, 1, 2].map((axis) =>
    children.reduce((sum, entity) => sum + entity.transform.translation[axis], 0) / children.length
  );

  const result = new Map();
  children.forEach((entity, index) => {
    const origin = entity.transform.translation;
    let direction = origin.map((value, axis) => value - center[axis]);
    let magnitude = Math.hypot(...direction);

    // Symmetric assemblies can place a component exactly at the centroid.
    // A deterministic fallback keeps every child independently inspectable.
    if (magnitude < 1e-9) {
      direction = [0, 0, 0];
      direction[index % 3] = index % 2 === 0 ? 1 : -1;
      magnitude = 1;
    }
    const offset = direction.map((value) => (value / magnitude) * distance);
    result.set(entity.id, origin.map((value, axis) => value + offset[axis]));
  });
  return result;
}

/** Return original translations for an exact, non-accumulating reassembly. */
export function computeAssembledTransforms(entities, assemblyId) {
  if (!Array.isArray(entities)) throw new TypeError('entities must be an array');
  if (!entities.some((entity) => entity?.id === assemblyId)) throw new Error('assembly does not exist');
  return new Map(
    entities
      .filter((entity) => entity.parentId === assemblyId)
      .map((entity) => [entity.id, [...entity.transform.translation]])
  );
}
