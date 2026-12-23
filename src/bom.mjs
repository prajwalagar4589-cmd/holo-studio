import { getObjectPath } from './assetOverrides.mjs';

/** Build a source-hierarchy mesh schedule. InstancedMesh contributes its effective instance quantity. */
export function buildImportedBom(root) {
  const rows = [];
  root.traverse(object => {
    if (!object.isMesh) return;
    const position = object.geometry?.getAttribute?.('position');
    if (!position) return;
    const quantity = object.isInstancedMesh ? object.count : 1;
    const indexCount = object.geometry.index?.count ?? position.count;
    rows.push({
      path: getObjectPath(root, object),
      component: object.name || object.type || 'Unnamed mesh',
      quantity,
      vertices: position.count * quantity,
      triangles: Math.floor(indexCount / 3) * quantity,
      visible: object.visible,
      instanced: Boolean(object.isInstancedMesh)
    });
  });
  return rows;
}

export function importedBomTotals(rows) {
  return rows.reduce((totals, row) => ({
    components: totals.components + 1,
    quantity: totals.quantity + row.quantity,
    vertices: totals.vertices + row.vertices,
    triangles: totals.triangles + row.triangles
  }), { components: 0, quantity: 0, vertices: 0, triangles: 0 });
}

function csvCell(value) {
  const raw = String(value ?? '');
  const firstNonWhitespace = raw.trimStart()[0];
  const safe = ['=', '+', '-', '@'].includes(firstNonWhitespace) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function serializeImportedBomCsv(rows, material = 'Unspecified') {
  const header = ['Component', 'Hierarchy path', 'Quantity', 'Vertices', 'Triangles', 'Visibility', 'Material (user-selected)'];
  const records = rows.map(row => [
    row.component,
    row.path,
    row.quantity,
    row.vertices,
    row.triangles,
    row.visible ? 'Visible' : 'Hidden',
    material || 'Unspecified'
  ]);
  return [header, ...records].map(record => record.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
