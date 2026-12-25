import { buildSceneBom } from './sceneBom.mjs';

const FASTENER_FIELDS = ['standard', 'threadDesignation', 'nominalDiameterMm', 'lengthMm', 'grade', 'finish'];
const TRACKED_FIELDS = [
  ['kind', 'Component type'],
  ['quantity', 'Effective quantity'],
  ['component', 'Component name'],
  ['partNumber', 'Part number'],
  ['material', 'Physical material'],
  ['hierarchyPath', 'Assembly path'],
  ['partNumberEvidence', 'Part number evidence'],
  ['materialEvidence', 'Material evidence'],
  ['fastenerSpecification', 'Fastener specification'],
  ['fastenerSpecificationEvidence', 'Fastener specification evidence'],
  ['sourceEvidence', 'Linked source documents']
];

function hierarchyPath(entity, entityById) {
  const names = [];
  const seen = new Set();
  let current = entity;
  while (current) {
    if (seen.has(current.id)) throw new Error(`Hierarchy cycle encountered while comparing BOM at ${current.id}`);
    seen.add(current.id);
    names.unshift(current.name);
    current = current.parentId ? entityById.get(current.parentId) : null;
  }
  return names.join(' / ');
}

function effectiveQuantity(entity, entityById) {
  const quantity = entity.attributes.quantity ?? 1;
  let multiplier = 1;
  let ancestor = entity.parentId ? entityById.get(entity.parentId) : null;
  while (ancestor) {
    if (ancestor.kind === 'assembly') multiplier *= ancestor.attributes.quantity ?? 1;
    if (!Number.isSafeInteger(multiplier)) throw new RangeError('Nested assembly quantities exceed the safe integer range');
    ancestor = ancestor.parentId ? entityById.get(ancestor.parentId) : null;
  }
  const result = quantity * multiplier;
  if (!Number.isSafeInteger(result)) throw new RangeError('Effective BOM quantity exceeds the safe integer range');
  return result;
}

function sourceNames(refs, sourceNameById) {
  return [...new Set((refs ?? []).map(id => sourceNameById.get(id) ?? id))].sort();
}

function recordsByEntity(scene) {
  const rows = buildSceneBom(scene);
  const rowByEntityId = new Map();
  for (const row of rows) for (const id of row.entityIds) rowByEntityId.set(id, row);
  const entityById = new Map(scene.entities.map(entity => [entity.id, entity]));
  const sourceNameById = new Map(scene.assets.map(asset => [asset.id, asset.name || asset.id]));
  const records = new Map();
  for (const entity of scene.entities) {
    if (!['part', 'fastener'].includes(entity.kind)) continue;
    const evidence = entity.attributeEvidence ?? {};
    const spec = entity.attributes.fastenerSpecification ?? {};
    const record = {
      entityId: entity.id,
      kind: entity.kind,
      quantity: effectiveQuantity(entity, entityById),
      component: entity.name,
      partNumber: entity.attributes.partNumber ?? '',
      material: entity.attributes.material ?? '',
      hierarchyPath: hierarchyPath(entity, entityById),
      partNumberEvidence: evidence.partNumber?.status ?? 'unknown',
      materialEvidence: evidence.material?.status ?? 'unknown',
      fastenerSpecification: FASTENER_FIELDS.some(field => spec[field] !== undefined) ? Object.fromEntries(FASTENER_FIELDS.filter(field => spec[field] !== undefined).map(field => [field, spec[field]])) : {},
      fastenerSpecificationEvidence: evidence.fastenerSpecification?.status ?? 'unknown',
      sourceEvidence: {
        partNumber: sourceNames(evidence.partNumber?.sourceRefs, sourceNameById),
        material: sourceNames(evidence.material?.sourceRefs, sourceNameById),
        fastenerSpecification: sourceNames(evidence.fastenerSpecification?.sourceRefs, sourceNameById)
      }
    };
    records.set(entity.id, record);
  }
  return records;
}

function stable(value) {
  return JSON.stringify(value ?? null);
}

function csvCell(value) {
  const raw = String(value ?? '');
  const firstNonWhitespace = raw.trimStart()[0];
  const safe = ['=', '+', '-', '@'].includes(firstNonWhitespace) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Compare two validated scene snapshots at stable component-ID granularity.
 * Grouped BOM quantities are intentionally not used as identity: adding one
 * duplicate component must not make every existing member appear modified.
 */
export function buildBomRevisionDiff(previousScene, currentScene, options = {}) {
  const includeUnchanged = options.includeUnchanged === true;
  const previous = recordsByEntity(previousScene);
  const current = recordsByEntity(currentScene);
  const ids = [...new Set([...previous.keys(), ...current.keys()])].sort();
  const changes = [];
  for (const id of ids) {
    const before = previous.get(id) ?? null;
    const after = current.get(id) ?? null;
    let changeType;
    let changedFields = [];
    if (!before) {
      changeType = 'added';
      changedFields = TRACKED_FIELDS.map(([, label]) => label);
    } else if (!after) {
      changeType = 'removed';
      changedFields = TRACKED_FIELDS.map(([, label]) => label);
    } else {
      changedFields = TRACKED_FIELDS.filter(([key]) => stable(before[key]) !== stable(after[key])).map(([, label]) => label);
      changeType = changedFields.length ? 'modified' : 'unchanged';
    }
    if (includeUnchanged || changeType !== 'unchanged') {
      changes.push({ changeType, entityId: id, before, after, changedFields });
    }
  }
  return changes;
}

export function serializeBomRevisionDiffCsv(changes) {
  if (!Array.isArray(changes)) throw new TypeError('changes must be an array');
  const header = [
    'Change', 'Entity ID', 'Component type', 'Effective quantity before', 'Effective quantity after',
    'Component before', 'Component after',
    'Part number before', 'Part number after',
    'Material before', 'Material after',
    'Assembly path before', 'Assembly path after',
    'Fastener specification before', 'Fastener specification after',
    'Part number evidence before', 'Part number evidence after',
    'Material evidence before', 'Material evidence after',
    'Fastener specification evidence before', 'Fastener specification evidence after',
    'Source documents before', 'Source documents after',
    'Changed fields'
  ];
  const records = changes.map(change => {
    const before = change.before ?? {};
    const after = change.after ?? {};
    return [
      change.changeType,
      change.entityId,
      after.kind ?? before.kind ?? '',
      before.quantity,
      after.quantity,
      before.component,
      after.component,
      before.partNumber,
      after.partNumber,
      before.material,
      after.material,
      before.hierarchyPath,
      after.hierarchyPath,
      stable(before.fastenerSpecification ?? {}),
      stable(after.fastenerSpecification ?? {}),
      before.partNumberEvidence,
      after.partNumberEvidence,
      before.materialEvidence,
      after.materialEvidence,
      before.fastenerSpecificationEvidence,
      after.fastenerSpecificationEvidence,
      stable(before.sourceEvidence ?? {}),
      stable(after.sourceEvidence ?? {}),
      change.changedFields.join('; ')
    ];
  });
  return [header, ...records].map(record => record.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
