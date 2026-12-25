import test from 'node:test';
import assert from 'node:assert/strict';
import { armour, armourMetadata } from '../src/armour.mjs';
import { validateParts } from '../src/scene.mjs';

test('armour blockout is a valid selectable assembly', () => {
  assert.ok(armour.length >= 20);
  assert.equal(validateParts(armour).length, armour.length);
  assert.equal(new Set(armour.map(p => p.id)).size, armour.length);
});

test('every blockout component declares mm metadata and uncertainty', () => {
  for (const p of armour) {
    assert.equal(p.dimensions_mm.length, 3);
    assert.ok(p.dimensions_mm.every(n => Number.isFinite(n) && n > 0));
    assert.equal(p.dimension_status, 'estimated');
    assert.ok(p.source);
  }
});

test('metadata explicitly prevents false accuracy claims', () => {
  assert.equal(armourMetadata.height_mm, 1800);
  assert.match(armourMetadata.accuracy, /estimated/);
  assert.match(armourMetadata.disclaimer, /Not a movie-accurate/);
});
