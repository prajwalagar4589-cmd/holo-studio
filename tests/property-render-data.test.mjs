import test from 'node:test';
import assert from 'node:assert/strict';
import { createReferenceApartment } from '../src/domain/property/referenceApartment.mjs';
import { buildPropertyRenderData } from '../src/domain/property/buildPropertyRenderData.mjs';

test('builds coloured floor and ceiling polygons from semantic room data', () => {
  const data = buildPropertyRenderData(createReferenceApartment());
  assert.equal(data.floors.length, 4);
  assert.equal(data.ceilings.length, 4);
  assert.deepEqual(data.floors[0].points[0], [0, 0, 0]);
  assert.equal(data.floors[0].materialId, 'oak-floor');
  assert.equal(data.materials.find((material) => material.id === 'oak-floor').baseColor, '#b88755');
});

test('splits wall panels around openings and preserves window/closed-door semantics', () => {
  const data = buildPropertyRenderData(createReferenceApartment());
  assert.ok(data.panels.some((panel) => panel.kind === 'window' && panel.materialId === 'window-glass' && panel.openingId === 'south-window'));
  assert.ok(data.panels.some((panel) => panel.kind === 'door' && panel.semanticId === 'kitchen-bathroom-partition' && panel.openingId === 'bathroom-door'));
  assert.ok(data.panels.some((panel) => panel.semanticId === 'outer-south' && panel.kind === 'wall'));
});

test('includes optional AI-suggested furniture with provenance and can omit it', () => {
  const property = createReferenceApartment();
  const withFurniture = buildPropertyRenderData(property);
  const withoutFurniture = buildPropertyRenderData(property, { includeFurniture: false });
  assert.equal(withFurniture.furniture.length, 5);
  assert.equal(withFurniture.furniture[0].evidence, 'ai_suggested');
  assert.equal(withoutFurniture.furniture.length, 0);
});

test('does not mutate source property and reports missing material definitions', () => {
  const property = createReferenceApartment();
  const before = structuredClone(property);
  property.rooms[0].floorMaterialId = 'missing-material';
  const data = buildPropertyRenderData(property);
  assert.deepEqual(property, { ...before, rooms: [{ ...before.rooms[0], floorMaterialId: 'missing-material' }, ...before.rooms.slice(1)] });
  assert.ok(data.warnings.some((warning) => warning.includes('missing-material')));
});

test('rejects invalid room polygons, wall dimensions, overlapping openings and furniture sizes', () => {
  const badRoom = createReferenceApartment();
  badRoom.rooms[0].boundary.points = [[0, 0], [1, 1]];
  assert.throws(() => buildPropertyRenderData(badRoom), /floor polygon/);

  const badWall = createReferenceApartment();
  badWall.walls[0].thickness = 0;
  assert.throws(() => buildPropertyRenderData(badWall), /invalid dimensions/);

  const badOpening = createReferenceApartment();
  badOpening.walls[0].openings = [
    { offset: 1, width: 1, sillHeight: 0, headHeight: 2 },
    { offset: 1.5, width: 1, sillHeight: 0, headHeight: 2 }
  ];
  assert.throws(() => buildPropertyRenderData(badOpening), /invalid or overlapping opening/);

  const badFurniture = createReferenceApartment();
  badFurniture.furniture[0].size[1] = -1;
  assert.throws(() => buildPropertyRenderData(badFurniture), /invalid position or size/);
});
