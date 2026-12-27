import test from 'node:test';
import assert from 'node:assert/strict';
import { createReferenceApartment } from '../src/domain/property/referenceApartment.mjs';
import { createReferenceTwoStoreyHouse } from '../src/domain/property/referenceTwoStoreyHouse.mjs';
import { buildPropertyFromPlanRooms } from '../src/domain/property/buildPropertyFromPlanRooms.mjs';
import { inspectPropertyElement, listInspectableIds } from '../src/domain/property/inspectPropertyElement.mjs';

test('room card: dimensions computed from boundary, synthetic status is estimated', () => {
  const property = createReferenceApartment();
  const card = inspectPropertyElement(property, 'living');
  assert.equal(card.kind, 'room');
  assert.equal(card.title, 'Living room');
  const byLabel = Object.fromEntries(card.dimensions.map((d) => [d.label, d.value]));
  assert.equal(byLabel['Width (m)'], 5);
  assert.equal(byLabel['Depth (m)'], 4);
  assert.equal(byLabel['Floor area (m²)'], 20);
  assert.equal(byLabel['Ceiling height (m)'], 2.8);
  assert.equal(card.status, 'estimated');
  assert.equal(card.synthetic, true);
  assert.match(card.note, /Synthetic test fixture/);
});

test('wall card: length/height/thickness and connected rooms', () => {
  const property = createReferenceApartment();
  const card = inspectPropertyElement(property, 'outer-south');
  assert.equal(card.kind, 'wall');
  const byLabel = Object.fromEntries(card.dimensions.map((d) => [d.label, d.value]));
  assert.equal(byLabel['Length (m)'], 8);
  assert.equal(byLabel['Height (m)'], 2.8);
  assert.equal(byLabel['Thickness (m)'], 0.18);
  assert.match(card.details.join(' '), /living, kitchen/);
});

test('door card: width, sill/head, clear height, connection and open state', () => {
  const property = createReferenceApartment();
  const card = inspectPropertyElement(property, 'bathroom-door');
  assert.equal(card.kind, 'door');
  const byLabel = Object.fromEntries(card.dimensions.map((d) => [d.label, d.value]));
  assert.equal(byLabel['Width (m)'], 0.8);
  assert.equal(byLabel['Clear height (m)'], 2.0);
  assert.match(card.details.join(' '), /kitchen ↔ bathroom/);
  assert.match(card.details.join(' '), /Closed/);
});

test('window card: classified as window, not door', () => {
  const property = createReferenceApartment();
  const card = inspectPropertyElement(property, 'south-window');
  assert.equal(card.kind, 'window');
  assert.match(card.details.join(' '), /Fixed glazing/);
});

test('traced plan: inferred transform gives calibrated status', () => {
  const { property } = buildPropertyFromPlanRooms({
    id: 'traced-test',
    transform: { metersPerPixel: 0.01, imageOrigin: [0, 0], worldOrigin: [0, 0], rotationRadians: 0, evidenceStatus: 'inferred' },
    entryRoomId: 'room-a',
    rooms: [
      { id: 'room-a', name: 'Room A', pixelBoundary: [[0, 0], [500, 0], [500, 400], [0, 400]] },
      { id: 'room-b', name: 'Room B', pixelBoundary: [[500, 0], [900, 0], [900, 400], [500, 400]] },
    ],
  });
  const card = inspectPropertyElement(property, 'room-a');
  assert.equal(card.status, 'calibrated');
  assert.equal(card.title, 'Room A');
});

test('measured transform gives measured status', () => {
  const { property } = buildPropertyFromPlanRooms({
    id: 'traced-measured',
    transform: { metersPerPixel: 0.01, imageOrigin: [0, 0], worldOrigin: [0, 0], rotationRadians: 0, evidenceStatus: 'measured' },
    entryRoomId: 'room-a',
    rooms: [{ id: 'room-a', name: 'Room A', pixelBoundary: [[0, 0], [500, 0], [500, 400], [0, 400]] }],
  });
  assert.equal(inspectPropertyElement(property, 'room-a').status, 'measured');
});

test('element-level evidence overrides property status', () => {
  const property = createReferenceApartment();
  property.walls.find((w) => w.id === 'outer-south').openings[0].evidence = { status: 'observed' };
  const card = inspectPropertyElement(property, 'south-window');
  assert.equal(card.rawStatus, 'observed');
  assert.equal(card.status, 'calibrated');
});

test('unknown ids return null; listInspectableIds covers rooms, walls, openings', () => {
  const property = createReferenceTwoStoreyHouse();
  assert.equal(inspectPropertyElement(property, 'no-such-id'), null);
  assert.equal(inspectPropertyElement(null, 'living'), null);
  const ids = listInspectableIds(property);
  assert.ok(ids.includes('living'));
  assert.ok(ids.some((id) => id.includes('door') || id.includes('stair')));
  assert.ok(new Set(ids).size === ids.length);
});
