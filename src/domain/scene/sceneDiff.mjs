/**
 * Deterministic, renderer-independent scene change report.
 * Values are copied so consumers can safely render or retain the report.
 */
function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
}

function equalValue(a, b) {
  return JSON.stringify(stableValue(a)) === JSON.stringify(stableValue(b));
}

function byId(items = []) {
  return new Map(items.map((item) => [item.id, item]));
}

function diffCollection(before = [], after = []) {
  const left = byId(before);
  const right = byId(after);
  const ids = [...new Set([...left.keys(), ...right.keys()])].sort();
  const added = [];
  const removed = [];
  const changed = [];

  for (const id of ids) {
    const oldValue = left.get(id);
    const newValue = right.get(id);
    if (!oldValue) {
      added.push(structuredClone(newValue));
    } else if (!newValue) {
      removed.push(structuredClone(oldValue));
    } else if (!equalValue(oldValue, newValue)) {
      const fields = [...new Set([...Object.keys(oldValue), ...Object.keys(newValue)])]
        .filter((key) => !equalValue(oldValue[key], newValue[key]))
        .sort();
      changed.push({
        id,
        fields,
        before: structuredClone(oldValue),
        after: structuredClone(newValue)
      });
    }
  }
  return { added, removed, changed };
}

/**
 * Compare two already validated canonical scenes. The result is stable across
 * object-key ordering and does not mutate either input.
 */
export function createSceneDiff(before, after) {
  if (!before || !after || !Array.isArray(before.entities) || !Array.isArray(after.entities)) {
    throw new TypeError('Both scenes must contain an entities array');
  }
  const collections = {
    entities: diffCollection(before.entities, after.entities),
    relationships: diffCollection(before.relationships, after.relationships),
    materials: diffCollection(before.materials, after.materials),
    assets: diffCollection(before.assets, after.assets)
  };
  const sceneFields = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((key) => !['entities', 'relationships', 'materials', 'assets'].includes(key))
    .filter((key) => !equalValue(before[key], after[key]))
    .sort();

  return {
    collections,
    sceneFields,
    counts: {
      entitiesAdded: collections.entities.added.length,
      entitiesRemoved: collections.entities.removed.length,
      entitiesChanged: collections.entities.changed.length,
      relationshipsChanged: collections.relationships.added.length
        + collections.relationships.removed.length + collections.relationships.changed.length,
      materialsChanged: collections.materials.added.length
        + collections.materials.removed.length + collections.materials.changed.length,
      assetsChanged: collections.assets.added.length
        + collections.assets.removed.length + collections.assets.changed.length
    }
  };
}

export function summarizeSceneDiff(diff) {
  if (!diff?.counts || !diff?.collections) throw new TypeError('A scene diff is required');
  const { entitiesAdded, entitiesRemoved, entitiesChanged, relationshipsChanged, materialsChanged, assetsChanged } = diff.counts;
  const parts = [];
  if (entitiesAdded) parts.push(`${entitiesAdded} added`);
  if (entitiesChanged) parts.push(`${entitiesChanged} changed`);
  if (entitiesRemoved) parts.push(`${entitiesRemoved} removed`);
  if (relationshipsChanged) parts.push(`${relationshipsChanged} relationship changes`);
  if (materialsChanged) parts.push(`${materialsChanged} material changes`);
  if (assetsChanged) parts.push(`${assetsChanged} asset changes`);
  if (diff.sceneFields.length) parts.push(`${diff.sceneFields.length} scene-level fields changed`);
  return parts.length ? parts.join(', ') : 'No scene changes';
}

/**
 * Guard an asynchronous AI preview against overwriting newer user edits.
 * Key order is ignored, but every semantic value must still match.
 */
export function assertSceneSnapshotCurrent(currentScene, baseSnapshot) {
  if (!currentScene || !baseSnapshot || !equalValue(currentScene, baseSnapshot)) {
    throw new Error('Scene changed since AI preview; generate a new draft before accepting it.');
  }
  return true;
}
