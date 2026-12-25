import { validateScene } from '../scene/validateScene.mjs';

function csvCell(value) {
  const raw = String(value ?? '');
  const firstNonWhitespace = raw.trimStart()[0];
  const safe = ['=', '+', '-', '@'].includes(firstNonWhitespace) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildInspectionReport(scene) {
  validateScene(scene);
  const entityById = new Map(scene.entities.map(entity => [entity.id, entity]));
  const annotations = scene.entities.filter(entity => entity.kind === 'annotation');
  const targetByAnnotationId = new Map(scene.relationships.filter(relationship => relationship.kind === 'references')
    .map(relationship => [relationship.from, relationship.to]));
  const rows = annotations.map(annotation => {
    const targetId = targetByAnnotationId.get(annotation.id);
    const target = entityById.get(targetId);
    const hierarchy = [];
    const seen = new Set();
    let current = target;
    while (current) {
      if (seen.has(current.id)) throw new Error(`Hierarchy cycle encountered while reporting annotation ${annotation.id}`);
      seen.add(current.id);
      hierarchy.unshift(current.name);
      current = current.parentId ? entityById.get(current.parentId) : null;
    }
    return {
      sceneId: scene.sceneId,
      sceneName: scene.name,
      component: target.name,
      componentId: target.id,
      hierarchyPath: hierarchy.join(' / '),
      partNumber: typeof target.attributes.partNumber === 'string' ? target.attributes.partNumber : '',
      material: typeof target.attributes.material === 'string' ? target.attributes.material : '',
      severity: annotation.attributes.severity,
      status: annotation.attributes.status,
      createdAt: annotation.attributes.createdAt,
      note: annotation.attributes.text,
      annotationId: annotation.id
    };
  });
  const severityOrder = { critical: 0, warning: 1, info: 2 };
  return rows.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]
    || a.createdAt.localeCompare(b.createdAt)
    || a.annotationId.localeCompare(b.annotationId));
}

export function serializeInspectionReportCsv(rows) {
  const header = [
    'Scene', 'Scene ID', 'Component', 'Component ID', 'Hierarchy path',
    'Part number', 'Material', 'Severity', 'Status', 'Created at', 'Note', 'Annotation ID'
  ];
  const records = rows.map(row => [
    row.sceneName, row.sceneId, row.component, row.componentId, row.hierarchyPath,
    row.partNumber, row.material, row.severity, row.status, row.createdAt, row.note, row.annotationId
  ]);
  return [header, ...records].map(record => record.map(csvCell).join(',')).join('\r\n') + '\r\n';
}


/** Filter inspection annotations without mutating the source scene entities. */
export function filterInspectionAnnotations(annotations, filters = {}) {
  if (!Array.isArray(annotations)) throw new TypeError('annotations must be an array');
  if (!filters || typeof filters !== 'object' || Array.isArray(filters)) throw new TypeError('filters must be an object');
  const severity = filters.severity ?? 'all';
  const status = filters.status ?? 'all';
  if (!['all', 'info', 'warning', 'critical'].includes(severity)) {
    throw new TypeError('Unsupported inspection severity filter');
  }
  if (!['all', 'open', 'resolved'].includes(status)) {
    throw new TypeError('Unsupported inspection status filter');
  }
  return annotations.filter(annotation => {
    const attributes = annotation?.attributes ?? {};
    return (severity === 'all' || attributes.severity === severity)
      && (status === 'all' || attributes.status === status);
  });
}
