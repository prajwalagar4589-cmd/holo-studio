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


test('accepts explicit material and geometry asset references', () => {
  const scene = structuredClone(valid);
  scene.assets.push({
    id: 'asset-geometry-01',
    kind: 'geometry',
    uri: 'project-assets/pen-body.glb',
    mediaType: 'model/gltf-binary'
  });
  scene.materials.push({
    id: 'material-blue',
    name: 'Blue polymer',
    baseColor: '#246b9c',
    roughness: 0.55,
    metalness: 0,
    evidence: { status: 'observed', notes: 'Prototype display colour.' }
  });
  scene.entities[1].geometryRef = 'asset-geometry-01';
  scene.entities[1].materialRefs = ['material-blue'];
  assert.equal(validateScene(scene), scene);
});

test('rejects invalid material ranges and unresolved geometry references', () => {
  const badMaterial = structuredClone(valid);
  badMaterial.materials.push({
    id: 'material-bad',
    name: 'Bad material',
    baseColor: '#ffffff',
    roughness: 1.2,
    metalness: 0
  });
  assert.throws(() => validateScene(badMaterial), /roughness/);

  const badAssetRef = structuredClone(valid);
  badAssetRef.entities[1].geometryRef = 'missing-geometry';
  assert.throws(() => validateScene(badAssetRef), /must reference an asset/);
});

test('checks revision parent references', () => {
  const scene = structuredClone(valid);
  scene.revisions = [
    { id: 'revision-one', createdAt: '2026-12-22T00:00:00Z', operation: 'scene.create' },
    { id: 'revision-two', createdAt: '2026-12-22T00:01:00Z', operation: 'part.move', parentRevisionId: 'revision-one' }
  ];
  assert.equal(validateScene(scene), scene);

  const broken = structuredClone(valid);
  broken.revisions = [
    { id: 'revision-two', createdAt: '2026-12-22T00:01:00Z', operation: 'part.move', parentRevisionId: 'missing-revision' }
  ];
  assert.throws(() => validateScene(broken), /parentRevisionId is unresolved/);
});
