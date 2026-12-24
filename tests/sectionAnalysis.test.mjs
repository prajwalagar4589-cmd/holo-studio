import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial, Plane, Vector3 } from 'three';
import { applyLocalSectionPlane, createSectionPlane } from '../src/sectionAnalysis.mjs';

test('creates an axis-aligned section plane at the requested offset', () => {
  const plane = createSectionPlane('x', 1.25);
  assert.ok(plane.normal.equals(new Vector3(1, 0, 0)));
  assert.equal(plane.constant, -1.25);
  assert.equal(plane.distanceToPoint(new Vector3(1.25, 0, 0)), 0);
});

test('rejects invalid section axes and unsafe offsets', () => {
  assert.throws(() => createSectionPlane('q', 0), /axis/);
  assert.throws(() => createSectionPlane('x', Infinity), /offset/);
  assert.throws(() => createSectionPlane('y', 10001), /offset/);
});

test('applies section plane to unique materials and restores original clipping state', () => {
  const root = new Group();
  const originalPlane = new Plane(new Vector3(0, 1, 0), 2);
  const material = new MeshBasicMaterial();
  material.clippingPlanes = [originalPlane];
  root.add(new Mesh(new BoxGeometry(), material));
  root.add(new Mesh(new BoxGeometry(), material));
  const section = createSectionPlane('z', 0.5);
  const restore = applyLocalSectionPlane(root, section);
  assert.equal(material.clippingPlanes.length, 2);
  assert.equal(material.clippingPlanes[0], originalPlane);
  assert.equal(material.clippingPlanes[1], section);
  restore();
  assert.deepEqual(material.clippingPlanes, [originalPlane]);
  restore();
  assert.deepEqual(material.clippingPlanes, [originalPlane]);
});

test('restores null clipping planes and supports material arrays', () => {
  const root = new Group();
  const first = new MeshBasicMaterial();
  const second = new MeshBasicMaterial();
  const mesh = new Mesh(new BoxGeometry(), [first, second]);
  root.add(mesh);
  const restore = applyLocalSectionPlane(root, createSectionPlane('y', -0.2));
  assert.equal(first.clippingPlanes.length, 1);
  assert.equal(second.clippingPlanes.length, 1);
  restore();
  assert.equal(first.clippingPlanes, null);
  assert.equal(second.clippingPlanes, null);
});
