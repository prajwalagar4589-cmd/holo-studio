import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPropertyNavigationGraph } from '../src/domain/property/navigationGraph.mjs';

const property = {
  rooms: [{ id: 'entry' }, { id: 'living' }, { id: 'bedroom' }, { id: 'storage' }],
  walls: [
    { id: 'w1', openings: [{ id: 'door-entry', traversable: true, connectsRoomIds: ['entry', 'living'], width: 0.9 }] },
    { id: 'w2', openings: [{ id: 'door-bedroom', traversable: true, connectsRoomIds: ['living', 'bedroom'], width: 0.8 }] },
    { id: 'w3', openings: [{ id: 'window', traversable: false, connectsRoomIds: ['living', 'storage'], width: 1.2 }] }
  ]
};

test('creates room graph only from explicitly traversable openings', () => {
  const graph = buildPropertyNavigationGraph(property);
  assert.equal(graph.edges.length, 2);
  assert.deepEqual(graph.reachableFrom('entry').sort(), ['bedroom', 'entry', 'living']);
  assert.deepEqual(graph.isolatedRooms, ['storage']);
});

test('closed doors are excluded from free-walk connectivity', () => {
  const source = structuredClone(property);
  source.walls[0].openings[0].isOpen = false;
  const graph = buildPropertyNavigationGraph(source);
  assert.deepEqual(graph.reachableFrom('entry'), ['entry']);
});

test('warns when an opening has no valid pair of rooms', () => {
  const source = structuredClone(property);
  source.walls[0].openings[0].connectsRoomIds = ['entry'];
  const graph = buildPropertyNavigationGraph(source);
  assert.match(graph.warnings.join(' '), /exactly two connected rooms/);
});
