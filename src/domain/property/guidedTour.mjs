// Guided tour over the property navigation graph: an ordered room-to-room
// walk with captions. Pure logic — the viewport moves the camera; this
// module only decides where "next" is and what to say.

import { buildPropertyNavigationGraph } from './navigationGraph.mjs';

function roomCentre(room) {
  const points = room?.boundary?.points ?? [];
  if (!points.length) return [0, 0];
  const x = points.reduce((s, p) => s + p[0], 0) / points.length;
  const z = points.reduce((s, p) => s + p[1], 0) / points.length;
  return [x, z];
}

function captionFor(room, property) {
  const neighbours = (property?.walls ?? [])
    .flatMap((w) => (w.openings ?? []).filter((o) => (o.connectsRoomIds ?? []).includes(room.id)))
    .map((o) => o.id);
  const parts = [`${room.name ?? room.id}`];
  if (room.ceilingHeight) parts.push(`ceiling ${room.ceilingHeight.toFixed(2)} m`);
  if (neighbours.length) parts.push(`doors: ${neighbours.join(', ')}`);
  return parts.join(' · ');
}

/** BFS shortest room path over traversable openings. */
export function findTourPath(property, fromId, toId) {
  if (!property || !fromId || !toId) return [];
  const graph = buildPropertyNavigationGraph(property);
  if (!graph.nodes.some((n) => n.id === fromId) || !graph.nodes.some((n) => n.id === toId)) return [];
  if (fromId === toId) return [fromId];
  const adjacency = new Map(graph.nodes.map((n) => [n.id, []]));
  for (const edge of graph.edges) {
    adjacency.get(edge.from).push(edge.to);
    adjacency.get(edge.to).push(edge.from);
  }
  const previous = new Map([[fromId, null]]);
  const queue = [fromId];
  while (queue.length) {
    const current = queue.shift();
    for (const next of adjacency.get(current) ?? []) {
      if (!previous.has(next)) { previous.set(next, current); queue.push(next); }
    }
  }
  if (!previous.has(toId)) return [];
  const path = [];
  for (let at = toId; at != null; at = previous.get(at)) path.unshift(at);
  return path;
}

/**
 * Build an ordered tour: entry room first, then rooms in BFS discovery
 * order from the entry (deterministic). Each stop carries a caption.
 */
export function createGuidedTour(property) {
  if (!property || !Array.isArray(property.rooms) || property.rooms.length === 0) {
    throw new TypeError('property must contain at least one room');
  }
  const graph = buildPropertyNavigationGraph(property);
  const entryId = property.entryRoomId && graph.nodes.some((n) => n.id === property.entryRoomId)
    ? property.entryRoomId : property.rooms[0].id;
  const reachable = graph.reachableFrom(entryId);
  const orderedIds = [...reachable, ...property.rooms.map((r) => r.id).filter((id) => !reachable.includes(id))];
  const byId = new Map(property.rooms.map((r) => [r.id, r]));
  const stops = orderedIds.map((id) => {
    const room = byId.get(id);
    return {
      roomId: id,
      name: room?.name ?? id,
      centre: roomCentre(room),
      floorElevation: room?.floorElevation ?? 0,
      caption: captionFor(room ?? { id }, property),
    };
  });
  return { stops, entryRoomId: entryId };
}

export function tourCaptionForRoom(tour, index) {
  if (!tour || !Array.isArray(tour.stops) || !tour.stops.length) return '';
  const clamped = Math.max(0, Math.min(tour.stops.length - 1, index));
  return tour.stops[clamped].caption;
}
