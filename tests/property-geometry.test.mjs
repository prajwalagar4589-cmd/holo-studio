import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePropertyGeometry } from '../src/domain/property/validatePropertyGeometry.mjs';

const validProperty = {
  units: 'm',
  rooms: [
    { id: 'living', boundary: { points: [[0, 0], [5, 0], [5, 4], [0, 4]] }, ceilingHeight: 2.8 },
    { id: 'kitchen', boundary: { points: [[5, 0], [8, 0], [8, 4], [5, 4]] }, ceilingHeight: 2.8 }
  ],
  walls: [
    {
      id: 'wall-living-east', start: [5, 0], end: [5, 4], thickness: 0.15, height: 2.8,
      roomIds: ['living', 'kitchen'],
      openings: [{ id: 'opening-kitchen-pass', offset: 1, width: 1.2, sillHeight: 0, headHeight: 2.1 }]
    }
  ]
};

test('accepts valid metre-based room polygons, walls and openings', () => {
  const result = validatePropertyGeometry(validProperty);
  assert.equal(result.valid, true);
  assert.deepEqual(result.metrics, { rooms: 2, walls: 1, openings: 1, floors: 0, stairs: 0 });
});

test('rejects a self-intersecting room boundary', () => {
  const property = structuredClone(validProperty);
  property.rooms[0].boundary.points = [[0, 0], [4, 4], [0, 4], [4, 0]];
  const result = validatePropertyGeometry(property);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /self-intersects/);
});

test('rejects zero-area and repeated-edge polygons', () => {
  const property = structuredClone(validProperty);
  property.rooms[0].boundary.points = [[0, 0], [2, 0], [4, 0]];
  assert.match(validatePropertyGeometry(property).errors.join(' '), /area/);
});

test('rejects openings that extend beyond the host wall', () => {
  const property = structuredClone(validProperty);
  property.walls[0].openings[0].offset = 3.5;
  assert.match(validatePropertyGeometry(property).errors.join(' '), /fit within its host wall/);
});

test('rejects openings above the wall top', () => {
  const property = structuredClone(validProperty);
  property.walls[0].openings[0].headHeight = 3.2;
  assert.match(validatePropertyGeometry(property).errors.join(' '), /vertical span/);
});

test('rejects invalid wall dimensions and unresolved room references', () => {
  const property = structuredClone(validProperty);
  property.walls[0].thickness = 0;
  property.walls[0].roomIds = ['missing-room'];
  const result = validatePropertyGeometry(property);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(' '), /thickness/);
  assert.match(result.errors.join(' '), /known rooms/);
});

test('rejects unknown units instead of silently rescaling', () => {
  const property = structuredClone(validProperty);
  property.units = 'cm';
  assert.match(validatePropertyGeometry(property).errors.join(' '), /convert source units/);
});
