/**
 * Build a deterministic room-connectivity graph from semantic wall openings.
 * An opening is traversable only when explicitly marked traversable and not closed.
 * Geometry and room IDs must be validated before calling this function.
 */
export function buildPropertyNavigationGraph(property) {
  if (!property || !Array.isArray(property.rooms) || !Array.isArray(property.walls)) {
    throw new TypeError('property must contain rooms and walls arrays');
  }
  const nodes = new Map(property.rooms.map((room) => [room.id, { id: room.id, name: room.name ?? room.id }]));
  const edges = [];
  const warnings = [];

  for (const wall of property.walls) {
    for (const opening of wall.openings ?? []) {
      if (opening.traversable !== true || opening.isOpen === false) continue;
      const roomIds = opening.connectsRoomIds ?? wall.roomIds;
      if (!Array.isArray(roomIds) || roomIds.length !== 2 || roomIds[0] === roomIds[1]) {
        warnings.push(`Opening ${opening.id} does not identify exactly two connected rooms`);
        continue;
      }
      const [from, to] = roomIds;
      if (!nodes.has(from) || !nodes.has(to)) {
        warnings.push(`Opening ${opening.id} references an unknown room`);
        continue;
      }
      edges.push({ id: opening.id, wallId: wall.id, from, to, width: opening.width });
    }
  }

  const adjacency = new Map([...nodes.keys()].map((id) => [id, []]));
  for (const edge of edges) {
    adjacency.get(edge.from).push(edge.to);
    adjacency.get(edge.to).push(edge.from);
  }
  const reachableFrom = (startId) => {
    if (!nodes.has(startId)) return [];
    const visited = new Set([startId]);
    const queue = [startId];
    while (queue.length) {
      const current = queue.shift();
      for (const next of adjacency.get(current)) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return [...visited];
  };

  const isolatedRooms = [...nodes.keys()].filter((id) => adjacency.get(id).length === 0);
  return {
    nodes: [...nodes.values()],
    edges,
    warnings,
    isolatedRooms,
    reachableFrom
  };
}
