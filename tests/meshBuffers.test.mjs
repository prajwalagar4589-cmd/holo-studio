import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three';
import { collectMeshStats, collectTriangleBuffers } from '../src/meshBuffers.mjs';
import { analyzeTriangleMesh } from '../src/meshAnalysis.mjs';

test('expands each InstancedMesh transform into geometry metrics', () => {
  const root = new Group();
  // Imported root transforms are visual viewport fitting, not source geometry units.
  root.position.set(100, -20, 7);
  root.scale.setScalar(3);
  const assembly = new Group();
  assembly.position.set(10, 0, 0);
  const geometry = new BoxGeometry(1, 1, 1);
  const mesh = new InstancedMesh(geometry, new MeshBasicMaterial(), 2);
  mesh.setMatrixAt(0, new Matrix4().makeTranslation(0, 0, 0));
  mesh.setMatrixAt(1, new Matrix4().makeTranslation(3, 0, 0));
  mesh.instanceMatrix.needsUpdate = true;
  assembly.add(mesh);
  root.add(assembly);

  const stats = collectMeshStats(root);
  assert.equal(stats.meshCount, 2);
  assert.equal(stats.nodeCount, 3);
  assert.equal(stats.vertexCount, geometry.getAttribute('position').count * 2);
  assert.equal(stats.triangleCount, geometry.index.count / 3 * 2);

  const buffers = collectTriangleBuffers(root);
  assert.equal(buffers.positions.length / 3, stats.vertexCount);
  assert.equal(buffers.indices.length / 3, stats.triangleCount);
  const analysis = analyzeTriangleMesh(buffers, { mmPerUnit: 1 });
  assert.equal(analysis.triangleCount, stats.triangleCount);
  assert.deepEqual(analysis.boundsMm.min, [9.5, -0.5, -0.5]);
  assert.deepEqual(analysis.boundsMm.max, [13.5, 0.5, 0.5]);
  assert.ok(Math.abs(analysis.volumeMm3 - 2) < 1e-8);
});

test('keeps ordinary mesh statistics unchanged', () => {
  const root = new Group();
  root.add(new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), 0));
  const stats = collectMeshStats(root);
  assert.equal(stats.meshCount, 0);
  assert.equal(stats.vertexCount, 0);
  assert.equal(stats.triangleCount, 0);
});
