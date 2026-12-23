/** Dispose loader-owned GPU resources once when an imported root is replaced or removed. */
export function disposeImportedAsset(root) {
  if (!root || root.userData?.__holoDisposed) return;
  root.userData.__holoDisposed = true;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const skeletons = new Set();

  root.traverse(object => {
    if (object.geometry?.dispose) geometries.add(object.geometry);
    if (object.material) {
      const list = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of list) if (material?.dispose) materials.add(material);
    }
    if (object.skeleton?.dispose) skeletons.add(object.skeleton);
  });

  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value && value.isTexture && typeof value.dispose === 'function') textures.add(value);
    }
  }
  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
  for (const skeleton of skeletons) skeleton.dispose();
}
