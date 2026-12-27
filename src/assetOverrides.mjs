const MAX_NODE_OVERRIDES = 5000;

function finiteVector(value, label, { positive = false, maxAbs = 1_000_000 } = {}) {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) {
    throw new Error(`Invalid imported-node ${label}`);
  }
  if (value.some(number => Math.abs(number) > maxAbs || (positive && number <= 0))) {
    throw new Error(`Imported-node ${label} is outside safe limits`);
  }
  return [...value];
}

/** Stable within a given asset file: a slash-separated child-index path from root. */
export function getObjectPath(root, object) {
  if (!root || !object || object === root) throw new Error('Cannot create a path for the asset root');
  const segments = [];
  let current = object;
  while (current && current !== root) {
    const parent = current.parent;
    if (!parent) throw new Error('Selected node is not part of this imported asset');
    const index = parent.children.indexOf(current);
    if (index < 0) throw new Error('Imported node hierarchy is inconsistent');
    segments.unshift(index);
    current = parent;
  }
  if (current !== root) throw new Error('Selected node is not part of this imported asset');
  return segments.join('/');
}

export function getObjectAtPath(root, path) {
  if (typeof path !== 'string' || !/^(0|[1-9]\d*)(\/(0|[1-9]\d*))*$/.test(path)) {
    throw new Error('Invalid imported-node path');
  }
  let current = root;
  for (const segment of path.split('/')) {
    const index = Number(segment);
    current = current?.children?.[index];
    if (!current) throw new Error('Saved imported-node path no longer exists in this asset');
  }
  return current;
}

export function validateNodeOverrides(value = []) {
  if (!Array.isArray(value) || value.length > MAX_NODE_OVERRIDES) {
    throw new Error('Invalid imported-node overrides');
  }
  const seen = new Set();
  return value.map(override => {
    if (!override || typeof override !== 'object' || Array.isArray(override)) {
      throw new Error('Invalid imported-node override');
    }
    const { path, visible, position, rotationDeg, scale } = override;
    if (typeof path !== 'string' || !/^(0|[1-9]\d*)(\/(0|[1-9]\d*))*$/.test(path) || seen.has(path)) {
      throw new Error('Invalid or duplicate imported-node path');
    }
    seen.add(path);
    const normalized = { path };
    if (visible !== undefined) {
      if (typeof visible !== 'boolean') throw new Error('Invalid imported-node visibility');
      normalized.visible = visible;
    }
    if (position !== undefined) normalized.position = finiteVector(position, 'position');
    if (rotationDeg !== undefined) normalized.rotationDeg = finiteVector(rotationDeg, 'rotation', { maxAbs: 36_000 });
    if (scale !== undefined) normalized.scale = finiteVector(scale, 'scale', { positive: true, maxAbs: 1000 });
    if (Object.keys(normalized).length === 1) throw new Error('Imported-node override contains no changes');
    return normalized;
  });
}

/** Capture source-local node state once per asset load for reset/undo. */
export function captureNodeBaseState(root) {
  const base = new Map();
  root.traverse(object => {
    if (object === root) return;
    base.set(getObjectPath(root, object), {
      visible: object.visible,
      position: object.position.toArray(),
      rotationDeg: [object.rotation.x, object.rotation.y, object.rotation.z].map(value => value * 180 / Math.PI),
      scale: object.scale.toArray()
    });
  });
  return base;
}

export function restoreNodeBaseState(root, path, baseState) {
  const object = getObjectAtPath(root, path);
  const base = baseState?.get(path);
  if (!base) throw new Error('Original imported-node transform is unavailable');
  object.visible = base.visible;
  object.position.set(...base.position);
  object.rotation.set(base.rotationDeg[0] * Math.PI / 180, base.rotationDeg[1] * Math.PI / 180, base.rotationDeg[2] * Math.PI / 180);
  object.scale.set(...base.scale);
  object.updateMatrix();
  root.updateMatrixWorld(true);
}

export function restoreAllNodeBaseState(root, baseState) {
  if (!(baseState instanceof Map)) throw new Error('Original imported-node state is unavailable');
  for (const [path, base] of baseState) {
    const object = getObjectAtPath(root, path);
    object.visible = base.visible;
    object.position.set(...base.position);
    object.rotation.set(base.rotationDeg[0] * Math.PI / 180, base.rotationDeg[1] * Math.PI / 180, base.rotationDeg[2] * Math.PI / 180);
    object.scale.set(...base.scale);
    object.updateMatrix();
  }
  root.updateMatrixWorld(true);
}

/** Apply only validated local node overrides after the asset has loaded successfully. */
export function applyNodeOverrides(root, overrides = []) {
  const validated = validateNodeOverrides(overrides);
  for (const override of validated) {
    const object = getObjectAtPath(root, override.path);
    if (override.visible !== undefined) object.visible = override.visible;
    if (override.position) object.position.set(...override.position);
    if (override.rotationDeg) object.rotation.set(...override.rotationDeg.map(value => value * Math.PI / 180));
    if (override.scale) object.scale.set(...override.scale);
    object.updateMatrix();
  }
  root.updateMatrixWorld(true);
  return root;
}

function sameVector(left, right) {
  return Array.isArray(left) && Array.isArray(right) && left.length === 3 && right.length === 3 &&
    left.every((value, index) => Math.abs(value - right[index]) <= 1e-10);
}

function mergeOneOverride(current, path, changes, base) {
  const merged = { ...(current ?? { path }), ...changes, path };
  for (const key of ['visible', 'position', 'rotationDeg', 'scale']) {
    if (merged[key] === undefined) continue;
    const unchanged = key === 'visible' ? merged[key] === base[key] : sameVector(merged[key], base[key]);
    if (unchanged) delete merged[key];
  }
  return Object.keys(merged).length === 1 ? null : merged;
}

/** Merge a single node edit while omitting values equal to the original source state. */
export function mergeNodeOverride(overrides, path, changes, baseState) {
  return mergeNodeOverrideBatch(overrides, [{ path, ...changes }], baseState);
}

/** Merge multiple visibility/transform edits in one pass (used by Isolate). */
export function mergeNodeOverrideBatch(overrides, changes, baseState) {
  const current = validateNodeOverrides(overrides);
  if (!Array.isArray(changes)) throw new TypeError('Imported-node changes must be an array');
  const byPath = new Map(current.map(override => [override.path, override]));
  for (const change of changes) {
    if (!change || typeof change !== 'object' || typeof change.path !== 'string') {
      throw new Error('Invalid imported-node change');
    }
    const base = baseState?.get(change.path);
    if (!base) throw new Error('Original imported-node transform is unavailable');
    const merged = mergeOneOverride(byPath.get(change.path), change.path,
      Object.fromEntries(Object.entries(change).filter(([key]) => key !== 'path')), base);
    if (merged) byPath.set(change.path, merged);
    else byPath.delete(change.path);
  }
  return validateNodeOverrides([...byPath.values()]);
}

/** Restore the source state, then apply one complete validated override snapshot. */
export function applyNodeOverrideSnapshot(root, baseState, overrides = []) {
  restoreAllNodeBaseState(root, baseState);
  return applyNodeOverrides(root, overrides);
}

export const ASSET_OVERRIDE_LIMITS = Object.freeze({ maxNodeOverrides: MAX_NODE_OVERRIDES });
