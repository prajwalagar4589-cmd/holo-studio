import { InstancedMesh, Mesh, Matrix4, Vector3 } from 'three';

/**
 * Expand rendered mesh instances into world-space triangle buffers.
 * InstancedMesh stores per-instance matrices separately from matrixWorld;
 * omitting them silently under-counts repeated geometry in inspectors/BOMs.
 */
export function collectTriangleBuffers(root) {
  const positions = [];
  const indices = [];
  root.updateMatrixWorld(true);
  const rootInverse = root.matrixWorld.clone().invert();
  const point = new Vector3();
  const instanceMatrix = new Matrix4();
  root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry;
    const attribute = geometry.getAttribute('position');
    if (!attribute) return;
    const instanceCount = object instanceof InstancedMesh ? object.count : 1;
    const baseOffset = positions.length / 3;
    for (let instance = 0; instance < instanceCount; instance++) {
      const transform = rootInverse.clone().multiply(object.matrixWorld);
      if (object instanceof InstancedMesh) {
        object.getMatrixAt(instance, instanceMatrix);
        transform.multiply(instanceMatrix);
      }
      const offset = positions.length / 3;
      for (let vertex = 0; vertex < attribute.count; vertex++) {
        point.fromBufferAttribute(attribute, vertex).applyMatrix4(transform);
        positions.push(point.x, point.y, point.z);
      }
      if (geometry.index) {
        for (let index = 0; index < geometry.index.count; index++) {
          indices.push(offset + geometry.index.getX(index));
        }
      } else {
        for (let index = 0; index < attribute.count; index++) indices.push(offset + index);
      }
    }
    if (positions.length / 3 < baseOffset) throw new Error('Invalid imported mesh buffer expansion');
  });
  return { positions, indices };
}

/**
 * Collect one mesh's triangles in the imported asset-root coordinate system.
 * Parent and node transforms are included; the imported root's viewport-fit transform is excluded.
 * InstancedMesh copies are expanded so analysis reflects the selected component's full geometry.
 */
export function collectObjectTriangleBuffers(root, target) {
  if (!root || !(target instanceof Mesh)) throw new TypeError('A root and selected mesh are required');
  let belongsToRoot = false;
  root.traverse(object => { if (object === target) belongsToRoot = true; });
  if (!belongsToRoot) throw new Error('Selected mesh is not part of this imported asset');
  root.updateMatrixWorld(true);
  const attribute = target.geometry?.getAttribute?.('position');
  if (!attribute || attribute.count < 3) throw new Error('Selected mesh has no triangle positions');
  const positions = [];
  const indices = [];
  const rootInverse = root.matrixWorld.clone().invert();
  const baseTransform = rootInverse.clone().multiply(target.matrixWorld);
  const point = new Vector3();
  const instanceMatrix = new Matrix4();
  const instanceCount = target instanceof InstancedMesh ? target.count : 1;
  for (let instance = 0; instance < instanceCount; instance++) {
    const transform = baseTransform.clone();
    if (target instanceof InstancedMesh) {
      target.getMatrixAt(instance, instanceMatrix);
      transform.multiply(instanceMatrix);
    }
    const offset = positions.length / 3;
    for (let vertex = 0; vertex < attribute.count; vertex++) {
      point.fromBufferAttribute(attribute, vertex).applyMatrix4(transform);
      positions.push(point.x, point.y, point.z);
    }
    const geometryIndex = target.geometry.index;
    if (geometryIndex) {
      for (let index = 0; index < geometryIndex.count; index++) indices.push(offset + geometryIndex.getX(index));
    } else {
      for (let index = 0; index < attribute.count; index++) indices.push(offset + index);
    }
  }
  if (!indices.length || indices.length % 3 !== 0) throw new Error('Selected mesh has no valid triangles');
  return { positions, indices };
}

export function collectMeshStats(root) {
  let meshCount = 0, nodeCount = 0, vertexCount = 0, triangleCount = 0;
  root.traverse(object => {
    nodeCount++;
    if (!(object instanceof Mesh)) return;
    const geometry = object.geometry;
    const position = geometry.getAttribute('position');
    if (!position) return;
    const instances = object instanceof InstancedMesh ? object.count : 1;
    meshCount += instances;
    vertexCount += position.count * instances;
    triangleCount += (geometry.index ? geometry.index.count : position.count) / 3 * instances;
  });
  return { meshCount, nodeCount, vertexCount, triangleCount };
}
