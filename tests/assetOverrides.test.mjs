import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { applyNodeOverrides, getObjectAtPath, getObjectPath, validateNodeOverrides } from '../src/assetOverrides.mjs';

test('stable child-index paths resolve imported nodes through nested groups', () => {
  const root = new Group();
  const assembly = new Group();
  const bracket = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  bracket.name = 'Bracket';
  assembly.add(bracket);
  root.add(assembly);
  const path = getObjectPath(root, bracket);
  assert.equal(path, '0/0');
  assert.equal(getObjectAtPath(root, path), bracket);
});

test('applies visibility, position, degree rotation and scale overrides', () => {
  const root = new Group();
  const node = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  root.add(node);
  applyNodeOverrides(root, [{
    path: '0',
    visible: false,
    position: [1, 2, 3],
    rotationDeg: [0, 0, 90],
    scale: [2, 3, 4]
  }]);
  assert.equal(node.visible, false);
  assert.deepEqual(node.position.toArray(), [1, 2, 3]);
  assert.ok(Math.abs(node.rotation.z - Math.PI / 2) < 1e-12);
  assert.deepEqual(node.scale.toArray(), [2, 3, 4]);
});

test('rejects duplicate, missing, unsafe and empty overrides', () => {
  assert.throws(() => validateNodeOverrides([{ path: '0', visible: true }, { path: '0', visible: false }]), /duplicate/);
  assert.throws(() => validateNodeOverrides([{ path: '../0', visible: true }]), /path/);
  assert.throws(() => validateNodeOverrides([{ path: '0', scale: [1, 0, 1] }]), /scale/);
  assert.throws(() => validateNodeOverrides([{ path: '0' }]), /no changes/);
  assert.throws(() => applyNodeOverrides(new Group(), [{ path: '5', visible: false }]), /no longer exists/);
});
