import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeTriangleMesh } from '../src/meshAnalysis.mjs';

const cubePositions = [
  0,0,0, 1,0,0, 1,1,0, 0,1,0,
  0,0,1, 1,0,1, 1,1,1, 0,1,1
];
const cubeIndices = [
  0,2,1, 0,3,2,
  4,5,6, 4,6,7,
  0,1,5, 0,5,4,
  3,7,6, 3,6,2,
  0,4,7, 0,7,3,
  1,2,6, 1,6,5
];

test('closed cube reports calibrated bounds, area, volume and mass', () => {
  const result = analyzeTriangleMesh({ positions: cubePositions, indices: cubeIndices }, { mmPerUnit: 10, densityGPerCm3: 2.7 });
  assert.equal(result.edgeClosed, true);
  assert.equal(result.consistentWinding, true);
  assert.deepEqual(result.dimensionsMm, [10, 10, 10]);
  assert.ok(Math.abs(result.surfaceAreaMm2 - 600) < 1e-9);
  assert.ok(Math.abs(result.volumeMm3 - 1000) < 1e-9);
  assert.ok(Math.abs(result.massGrams - 2.7) < 1e-9);
});

test('anisotropic scale changes bounds, area and volume correctly', () => {
  const result = analyzeTriangleMesh({ positions: cubePositions, indices: cubeIndices }, { mmPerUnit: 1, scale: [2, 3, 4] });
  assert.deepEqual(result.dimensionsMm, [2, 3, 4]);
  assert.ok(Math.abs(result.volumeMm3 - 24) < 1e-9);
  assert.ok(Math.abs(result.surfaceAreaMm2 - 52) < 1e-9);
  assert.equal(result.massGrams, null);
});

test('non-indexed triangles are welded by repeated vertex coordinates', () => {
  const expanded = [];
  for (const i of cubeIndices) expanded.push(...cubePositions.slice(i * 3, i * 3 + 3));
  const result = analyzeTriangleMesh({ positions: expanded }, { mmPerUnit: 1 });
  assert.equal(result.edgeClosed, true);
  assert.equal(result.consistentWinding, true);
  assert.ok(Math.abs(result.volumeMm3 - 1) < 1e-9);
});

test('open triangle reports surface area but withholds volume and mass', () => {
  const result = analyzeTriangleMesh({ positions: [0,0,0, 1,0,0, 0,1,0] }, { mmPerUnit: 10, densityGPerCm3: 1.2 });
  assert.equal(result.edgeClosed, false);
  assert.equal(result.volumeMm3, null);
  assert.equal(result.massGrams, null);
  assert.ok(Math.abs(result.surfaceAreaMm2 - 50) < 1e-9);
  assert.ok(result.warnings.length >= 2);
});

test('inconsistent triangle winding withholds enclosed volume', () => {
  const bad = [...cubeIndices];
  [bad[0], bad[1]] = [bad[1], bad[0]];
  const result = analyzeTriangleMesh({ positions: cubePositions, indices: bad }, { mmPerUnit: 1 });
  assert.equal(result.edgeClosed, true);
  assert.equal(result.consistentWinding, false);
  assert.equal(result.volumeMm3, null);
});

test('globally reversed winding still yields a positive enclosed volume', () => {
  const inward = [];
  for (let i = 0; i < cubeIndices.length; i += 3) inward.push(cubeIndices[i], cubeIndices[i + 2], cubeIndices[i + 1]);
  const result = analyzeTriangleMesh({ positions: cubePositions, indices: inward }, { mmPerUnit: 1 });
  assert.equal(result.consistentWinding, true);
  assert.ok(Math.abs(result.volumeMm3 - 1) < 1e-9);
});

test('non-manifold edge multiplicity withholds volume', () => {
  const positions = [...cubePositions, 0.5,0.5,2];
  const indices = [...cubeIndices, 4,6,8];
  const result = analyzeTriangleMesh({ positions, indices }, { mmPerUnit: 1 });
  assert.equal(result.edgeClosed, false);
  assert.equal(result.volumeMm3, null);
});

test('degenerate triangles withhold enclosed volume', () => {
  const result = analyzeTriangleMesh({ positions: [0,0,0, 1,0,0, 2,0,0] }, { mmPerUnit: 1 });
  assert.equal(result.edgeClosed, false);
  assert.equal(result.volumeMm3, null);
  assert.equal(result.surfaceAreaMm2, 0);
});

test('rejects invalid positions, indices, scale, calibration and density', () => {
  assert.throws(() => analyzeTriangleMesh({ positions: [0,0,0] }, { mmPerUnit: 1 }), /three XYZ/);
  assert.throws(() => analyzeTriangleMesh({ positions: cubePositions, indices: [0,1,99] }, { mmPerUnit: 1 }), /valid triangle indices/);
  assert.throws(() => analyzeTriangleMesh({ positions: cubePositions }, { mmPerUnit: 0 }), /Calibration/);
  assert.throws(() => analyzeTriangleMesh({ positions: cubePositions }, { mmPerUnit: 1, scale: [1,0,1] }), /Scale values/);
  assert.throws(() => analyzeTriangleMesh({ positions: cubePositions }, { mmPerUnit: 1, densityGPerCm3: -1 }), /Density/);
  assert.throws(() => analyzeTriangleMesh({ positions: cubePositions, indices: cubeIndices }, { mmPerUnit: 1, weldTolerance: 1e-30 }), /Weld tolerance/);
});

test('analysis does not mutate supplied geometry buffers', () => {
  const positions = new Float32Array(cubePositions), indices = new Uint16Array(cubeIndices);
  const beforePositions = [...positions], beforeIndices = [...indices];
  analyzeTriangleMesh({ positions, indices }, { mmPerUnit: 1 });
  assert.deepEqual([...positions], beforePositions);
  assert.deepEqual([...indices], beforeIndices);
});


test('sums disconnected closed solids even when their winding conventions differ', () => {
  const offset = 3;
  const secondCubePositions = cubePositions.map((value, index) => value + (index % 3 === 0 ? offset : 0));
  const positions = [...cubePositions, ...secondCubePositions];
  const reversedSecondCube = [];
  for (let i = 0; i < cubeIndices.length; i += 3) {
    reversedSecondCube.push(
      cubeIndices[i] + 8,
      cubeIndices[i + 2] + 8,
      cubeIndices[i + 1] + 8
    );
  }
  const result = analyzeTriangleMesh({
    positions,
    indices: [...cubeIndices, ...reversedSecondCube]
  }, { mmPerUnit: 1, densityGPerCm3: 2.7 });

  assert.equal(result.edgeClosed, true);
  assert.equal(result.consistentWinding, true);
  assert.ok(Math.abs(result.volumeMm3 - 2) < 1e-9);
  assert.ok(Math.abs(result.massGrams - 0.0054) < 1e-9);
  assert.ok(result.warnings.some(warning => /Disconnected closed shells/.test(warning)));
});
