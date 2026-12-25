import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Texture } from 'three';
import { disposeImportedAsset } from '../src/assetLifecycle.mjs';

test('disposes shared geometry, materials and textures once per imported root', () => {
  const root = new Group();
  const geometry = new BoxGeometry();
  const texture = new Texture();
  const material = new MeshBasicMaterial({ map: texture });
  const first = new Mesh(geometry, material);
  const second = new Mesh(geometry, material);
  root.add(first, second);
  const disposed = { geometry: 0, material: 0, texture: 0 };
  geometry.addEventListener('dispose', () => disposed.geometry++);
  material.addEventListener('dispose', () => disposed.material++);
  texture.addEventListener('dispose', () => disposed.texture++);

  disposeImportedAsset(root);
  disposeImportedAsset(root);

  assert.deepEqual(disposed, { geometry: 1, material: 1, texture: 1 });
});

test('handles empty roots and material arrays safely', () => {
  const root = new Group();
  const geometry = new BoxGeometry();
  const first = new MeshBasicMaterial();
  const second = new MeshBasicMaterial();
  const mesh = new Mesh(geometry, [first, second]);
  root.add(mesh);
  let materialDisposals = 0;
  first.addEventListener('dispose', () => materialDisposals++);
  second.addEventListener('dispose', () => materialDisposals++);
  assert.doesNotThrow(() => disposeImportedAsset(null));
  disposeImportedAsset(root);
  assert.equal(materialDisposals, 2);
});
