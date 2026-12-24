import { Plane, Vector3 } from 'three';

const AXIS_NORMALS = Object.freeze({
  x: [1, 0, 0],
  y: [0, 1, 0],
  z: [0, 0, 1]
});

/** Create a world-space half-space cut. Positive offset retains the positive side of the chosen axis. */
export function createSectionPlane(axis, offset = 0) {
  const normal = AXIS_NORMALS[axis];
  if (!normal) throw new RangeError('Section axis must be x, y or z');
  if (!Number.isFinite(offset) || Math.abs(offset) > 10000) throw new RangeError('Section offset must be finite and within 10000 scene units');
  return new Plane(new Vector3(...normal), -offset);
}

/**
 * Apply a local clipping plane to every material under an imported asset.
 * Existing clipping planes are preserved and all material state is restored by the disposer.
 */
export function applyLocalSectionPlane(root, plane) {
  if (!root?.traverse || !(plane instanceof Plane)) throw new TypeError('A scene root and Three.js Plane are required');
  const originals = new Map();
  root.traverse(object => {
    if (!object.isMesh || !object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material || originals.has(material)) continue;
      const original = Array.isArray(material.clippingPlanes) ? [...material.clippingPlanes] : null;
      originals.set(material, original);
      material.clippingPlanes = [...(original ?? []), plane];
      material.needsUpdate = true;
    }
  });
  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    for (const [material, original] of originals) {
      material.clippingPlanes = original ? [...original] : null;
      material.needsUpdate = true;
    }
  };
}
