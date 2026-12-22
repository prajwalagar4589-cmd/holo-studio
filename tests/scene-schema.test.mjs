import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateScene } from '../src/domain/scene/validateScene.mjs';

const valid = JSON.parse(readFileSync(new URL('./fixtures/scene-pen.valid.json', import.meta.url), 'utf8'));
const invalid = JSON.parse(readFileSync(new URL('./fixtures/scene-invalid.invalid.json', import.meta.url), 'utf8'));

test('valid canonical scene fixture passes', () => {
  assert.equal(validateScene(valid), valid);
});

test('intentionally invalid fixture is rejected', () => {
  assert.throws(() => validateScene(invalid), /units|duplicate ID|translation/);
});

test('rejects non-finite transforms', () => {
  const scene = structuredClone(valid);
  scene.entities[1].transform.translation[0] = Infinity;
  assert.throws(() => validateScene(scene), /non-finite/);
});

test('rejects unnormalised quaternions', () => {
  const scene = structuredClone(valid);
  scene.entities[1].transform.rotation = [0, 0, 0, 0];
  assert.throws(() => validateScene(scene), /normalized quaternion/);
});

test('rejects unresolved parent references', () => {
  const scene = structuredClone(valid);
  scene.entities[1].parentId = 'missing-parent';
  assert.throws(() => validateScene(scene), /parentId does not reference/);
});

test('rejects parent hierarchy cycles', () => {
  const scene = structuredClone(valid);
  scene.entities[0].parentId = scene.entities[1].id;
  scene.entities[1].parentId = scene.entities[0].id;
  assert.throws(() => validateScene(scene), /cycle/);
});

test('rejects relationships to missing entities', () => {
  const scene = structuredClone(valid);
  scene.relationships[0].to = 'missing-part';
  assert.throws(() => validateScene(scene), /unknown entity/);
});

test('rejects duplicate IDs across entity and relationship collections', () => {
  const scene = structuredClone(valid);
  scene.relationships[0].id = scene.entities[0].id;
  assert.throws(() => validateScene(scene), /duplicate ID/);
});
