import { validateScene } from '../scene/validateScene.mjs';

function csvCell(value) {
  const raw = String(value ?? '');
  const firstNonWhitespace = raw.trimStart()[0];
  const safe = ['=', '+', '-', '@'].includes(firstNonWhitespace) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Build a draft bill of materials from canonical part/fastener entities.
 * Identical part numbers are grouped only when component name and material match.
 * Entities without a part number remain separate rows so missing identifiers are visible.
 */
export function buildSceneBom(scene) {
  validateScene(scene);
  const entityById = new Map(scene.entities.map((entity) => [entity.id, entity]));
  const sourceNameById = new Map(scene.assets.map(asset => [asset.id, asset.name || asset.id]));
  const rowsByKey = new Map();

  for (const entity of scene.entities) {
    if (!['part', 'fastener'].includes(entity.kind)) continue;
    const rawPartNumber = entity.attributes.partNumber;
    if (rawPartNumber !== undefined && (typeof rawPartNumber !== 'string' || rawPartNumber.length > 128)) {
      throw new TypeError(`Part ${entity.id} has an invalid partNumber attribute`);
    }
    const partNumber = typeof rawPartNumber === 'string' ? rawPartNumber.trim() : '';
    const rawMaterial = entity.attributes.material;
    if (rawMaterial !== undefined && (typeof rawMaterial !== 'string' || rawMaterial.length > 128)) {
      throw new TypeError(`Part ${entity.id} has an invalid material attribute`);
    }
    const material = typeof rawMaterial === 'string' ? rawMaterial.trim() : '';
    const component = entity.name;
    const fastenerSpec = entity.kind === 'fastener' ? (entity.attributes.fastenerSpecification ?? {}) : {};
    const fastenerSpecKey = JSON.stringify(fastenerSpec);
    const fastenerSpecSources = (entity.attributeEvidence?.fastenerSpecification?.sourceRefs ?? []).map(id => sourceNameById.get(id) ?? id);
    const groupingKey = partNumber
      ? `part-number:${partNumber}|kind:${entity.kind}|component:${component}|material:${material}|fastener-spec:${fastenerSpecKey}`
      : `entity:${entity.id}`;
    let hierarchy = [];
    let current = entity;
    const seen = new Set();
    while (current) {
      if (seen.has(current.id)) throw new Error(`Hierarchy cycle encountered while building BOM at ${current.id}`);
      seen.add(current.id);
      hierarchy.unshift(current.name);
      current = current.parentId ? entityById.get(current.parentId) : null;
    }
    const hierarchyPath = hierarchy.join(' / ');
    const partNumberEvidence = entity.attributeEvidence?.partNumber?.status ?? 'unknown';
    const materialEvidence = entity.attributeEvidence?.material?.status ?? 'unknown';
    const partNumberSources = (entity.attributeEvidence?.partNumber?.sourceRefs ?? []).map(id => sourceNameById.get(id) ?? id);
    const materialSources = (entity.attributeEvidence?.material?.sourceRefs ?? []).map(id => sourceNameById.get(id) ?? id);
    let row = rowsByKey.get(groupingKey);
    if (!row) {
      row = {
        partNumber,
        component,
        quantity: 0,
        material,
        hierarchyPaths: [],
        entityIds: [],
        partNumberEvidence,
        materialEvidence,
        partNumberSources: [],
        materialSources: [],
        fastenerSpec,
        fastenerSpecSources: []
      };
      rowsByKey.set(groupingKey, row);
    }
    row.quantity += 1;
    if (!row.hierarchyPaths.includes(hierarchyPath)) row.hierarchyPaths.push(hierarchyPath);
    row.entityIds.push(entity.id);
    if (row.partNumberEvidence !== partNumberEvidence) row.partNumberEvidence = 'mixed';
    if (row.materialEvidence !== materialEvidence) row.materialEvidence = 'mixed';
    for (const source of partNumberSources) if (!row.partNumberSources.includes(source)) row.partNumberSources.push(source);
    for (const source of materialSources) if (!row.materialSources.includes(source)) row.materialSources.push(source);
    for (const source of fastenerSpecSources) if (!row.fastenerSpecSources.includes(source)) row.fastenerSpecSources.push(source);
  }

  return [...rowsByKey.values()].map((row) => ({
    ...row,
    hierarchyPath: row.hierarchyPaths.join(' ; '),
    fastenerStandard: row.fastenerSpec.standard ?? '',
    threadDesignation: row.fastenerSpec.threadDesignation ?? '',
    nominalDiameterMm: row.fastenerSpec.nominalDiameterMm ?? '',
    lengthMm: row.fastenerSpec.lengthMm ?? '',
    fastenerGrade: row.fastenerSpec.grade ?? '',
    fastenerFinish: row.fastenerSpec.finish ?? '',
    fastenerSpecSources: row.fastenerSpecSources,
    missingPartNumber: !row.partNumber,
    missingMaterial: !row.material
  }));
}

export function sceneBomSummary(rows) {
  return rows.reduce((summary, row) => ({
    lines: summary.lines + 1,
    quantity: summary.quantity + row.quantity,
    missingPartNumbers: summary.missingPartNumbers + (row.missingPartNumber ? 1 : 0),
    missingMaterials: summary.missingMaterials + (row.missingMaterial ? 1 : 0)
  }), { lines: 0, quantity: 0, missingPartNumbers: 0, missingMaterials: 0 });
}

export function serializeSceneBomCsv(rows) {
  const header = ['Part number', 'Component', 'Quantity', 'Material', 'Hierarchy path', 'Part number evidence', 'Material evidence', 'Fastener standard', 'Thread designation', 'Nominal diameter (mm)', 'Length (mm)', 'Fastener grade', 'Fastener finish', 'Fastener specification sources', 'Part number sources', 'Material sources', 'Entity IDs'];
  const records = rows.map((row) => [
    row.partNumber,
    row.component,
    row.quantity,
    row.material || 'Unspecified',
    row.hierarchyPath,
    row.partNumberEvidence,
    row.materialEvidence,
    row.fastenerStandard ?? '',
    row.threadDesignation ?? '',
    row.nominalDiameterMm ?? '',
    row.lengthMm ?? '',
    row.fastenerGrade ?? '',
    row.fastenerFinish ?? '',
    (row.fastenerSpecSources ?? []).join('; '),
    (row.partNumberSources ?? []).join('; '),
    (row.materialSources ?? []).join('; '),
    row.entityIds.join('; ')
  ]);
  return [header, ...records].map((record) => record.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
