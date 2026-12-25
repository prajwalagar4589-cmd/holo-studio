import test from 'node:test';
import assert from 'node:assert/strict';
import { computeAssembledTransforms, computeExplodedTransforms } from '../src/domain/assembly/explodeTransforms.mjs';

const assembly = [
  { id: 'a', kind: 'assembly', transform: { translation: [0, 0, 0] } },
  { id: 'left', parentId: 'a', transform: { translation: [-1, 0, 0] } },
  { id: 'right', parentId: 'a', transform: { translation: [1, 0, 0] } },
  { id: 'center', parentId: 'a', transform: { translation: [0, 0, 0] } },
  { id: 'unrelated', parentId: 'other', transform: { translation: [0, 4, 0] } }
];

test('explode transforms affect only direct children and preserve original scene', () => {
  const before = structuredClone(assembly);
  const exploded = computeExplodedTransforms(assembly, 'a', 1);
  assert.equal(exploded.size, 3);
  assert.notDeepEqual(exploded.get('left'), [-1, 0, 0]);
  assert.deepEqual(assembly, before);
  assert.equal(exploded.has('unrelated'), false);
});

test('assemble transforms restore exact original translations', () => {
  const assembled = computeAssembledTransforms(assembly, 'a');
  assert.deepEqual(assembled.get('left'), [-1, 0, 0]);
  assert.deepEqual(assembled.get('right'), [1, 0, 0]);
});

test('repeated explode calculations are deterministic and non-accumulating', () => {
  const first = computeExplodedTransforms(assembly, 'a', 0.8);
  const second = computeExplodedTransforms(assembly, 'a', 0.8);
  assert.deepEqual([...first], [...second]);
  assert.deepEqual(assembly[1].transform.translation, [-1, 0, 0]);
});

test('rejects invalid distance and missing assembly', () => {
  assert.throws(() => computeExplodedTransforms(assembly, 'a', -1), /distance/);
  assert.throws(() => computeExplodedTransforms(assembly, 'missing'), /does not exist/);
});

test('rejects duplicate IDs and invalid translations', () => {
  assert.throws(() => computeExplodedTransforms([...assembly, assembly[1]], 'a'), /unique/);
  const bad = structuredClone(assembly);
  bad[1].transform.translation[0] = NaN;
  assert.throws(() => computeExplodedTransforms(bad, 'a'), /invalid translation/);
});
