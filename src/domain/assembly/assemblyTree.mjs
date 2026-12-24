/**
 * Build a stable, renderer-independent hierarchy from canonical scene entities.
 * Source order is preserved within each parent so the UI and BOM can agree.
 */
export function buildAssemblyTree(entities) {
  if (!Array.isArray(entities)) throw new TypeError('entities must be an array');
  if (entities.length > 100000) throw new RangeError('assembly hierarchy exceeds 100,000 entities');

  const nodes = new Map();
  for (const entity of entities) {
    if (!entity || typeof entity.id !== 'string' || !entity.id.trim()) {
      throw new TypeError('every assembly entity requires a non-empty ID');
    }
    if (nodes.has(entity.id)) throw new Error(`duplicate assembly entity ID: ${entity.id}`);
    nodes.set(entity.id, { entity, children: [] });
  }

  const roots = [];
  for (const entity of entities) {
    const node = nodes.get(entity.id);
    if (entity.parentId === undefined) {
      roots.push(node);
      continue;
    }
    const parent = nodes.get(entity.parentId);
    if (!parent) throw new Error(`entity ${entity.id} references missing parent ${entity.parentId}`);
    parent.children.push(node);
  }

  const visiting = new Set();
  const visited = new Set();
  function visit(node) {
    const id = node.entity.id;
    if (visiting.has(id)) throw new Error(`assembly hierarchy contains a cycle at ${id}`);
    if (visited.has(id)) throw new Error(`assembly entity ${id} is reachable through multiple parents`);
    visiting.add(id);
    for (const child of node.children) visit(child);
    visiting.delete(id);
    visited.add(id);
  }
  for (const root of roots) visit(root);
  if (visited.size !== nodes.size) {
    const unreachable = [...nodes.keys()].filter(id => !visited.has(id));
    throw new Error(`assembly hierarchy contains a cycle or unreachable entities: ${unreachable.join(', ')}`);
  }
  return roots;
}
