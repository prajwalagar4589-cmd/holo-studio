function finiteVector(values, length, label) {
  if (!Array.isArray(values) && !ArrayBuffer.isView(values)) throw new TypeError(`${label} must be an array or typed array`);
  if (values.length !== length || !Array.from(values).every(Number.isFinite)) throw new TypeError(`${label} must contain ${length} finite values`);
}

function buildIndexedMesh(positions, indices, weldTolerance) {
  if ((!Array.isArray(positions) && !ArrayBuffer.isView(positions)) || positions.length < 9 || positions.length % 3 !== 0) {
    throw new TypeError('Positions must contain at least three XYZ vertices');
  }
  if (!Array.from(positions).every(Number.isFinite)) throw new TypeError('Positions must be finite');
  if (!Number.isFinite(weldTolerance) || weldTolerance < 0) throw new RangeError('Weld tolerance must be non-negative and finite');

  const originalIndices = indices == null ? Array.from({ length: positions.length / 3 }, (_, i) => i) : Array.from(indices);
  if (originalIndices.length < 3 || originalIndices.length % 3 !== 0 || !originalIndices.every(i => Number.isInteger(i) && i >= 0 && i < positions.length / 3)) {
    throw new TypeError('Indices must be valid triangle indices');
  }

  const keyToIndex = new Map();
  const weldedPositions = [];
  const remap = new Array(positions.length / 3);
  const quantize = value => {
    const q = Math.round(value / weldTolerance);
    if (!Number.isSafeInteger(q)) throw new RangeError('Weld tolerance is too small for coordinate magnitude');
    return q;
  };
  for (let i = 0; i < remap.length; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    const key = weldTolerance === 0 ? `${x}|${y}|${z}` : `${quantize(x)}|${quantize(y)}|${quantize(z)}`;
    let index = keyToIndex.get(key);
    if (index === undefined) {
      index = weldedPositions.length / 3;
      keyToIndex.set(key, index);
      weldedPositions.push(x, y, z);
    }
    remap[i] = index;
  }
  const weldedIndices = originalIndices.map(i => remap[i]);
  return { positions: weldedPositions, indices: weldedIndices };
}

/**
 * Analyse a triangulated part-local mesh. Coordinates use caller-defined scene units.
 * Volume is returned only for edge-closed meshes with consistent triangle winding.
 */
export function analyzeTriangleMesh({ positions, indices = null }, {
  mmPerUnit,
  scale = [1, 1, 1],
  densityGPerCm3,
  weldTolerance = 1e-8
} = {}) {
  if (!Number.isFinite(mmPerUnit) || mmPerUnit <= 0) throw new RangeError('Calibration must be positive');
  finiteVector(scale, 3, 'Scale');
  if (scale.some(v => v <= 0 || v > 1000)) throw new RangeError('Scale values must be positive and at most 1000');
  if (densityGPerCm3 !== undefined && (!Number.isFinite(densityGPerCm3) || densityGPerCm3 <= 0)) throw new RangeError('Density must be positive and finite');

  const mesh = buildIndexedMesh(positions, indices, weldTolerance);
  const [sx, sy, sz] = scale;
  const p = mesh.positions;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const transformed = new Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const v = [p[i] * sx, p[i + 1] * sy, p[i + 2] * sz];
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], v[axis]);
      max[axis] = Math.max(max[axis], v[axis]);
      transformed[i + axis] = v[axis];
    }
  }

  const edges = new Map();
  let areaSceneUnits2 = 0;
  const triangleVolumes = [];
  const componentParent = Array.from({ length: p.length / 3 }, (_, index) => index);
  const findComponent = index => {
    let root = index;
    while (componentParent[root] !== root) root = componentParent[root];
    while (componentParent[index] !== index) {
      const next = componentParent[index];
      componentParent[index] = root;
      index = next;
    }
    return root;
  };
  const joinComponents = (a, b) => {
    const rootA = findComponent(a), rootB = findComponent(b);
    if (rootA !== rootB) componentParent[rootB] = rootA;
  };
  let degenerateTriangles = 0;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const point = i => [transformed[i * 3], transformed[i * 3 + 1], transformed[i * 3 + 2]];
  const addEdge = (a, b) => {
    const lo = Math.min(a, b), hi = Math.max(a, b), key = `${lo}:${hi}`;
    const edge = edges.get(key) ?? { count: 0, directionBalance: 0 };
    edge.count++;
    edge.directionBalance += a < b ? 1 : -1;
    edges.set(key, edge);
  };

  for (let i = 0; i < mesh.indices.length; i += 3) {
    const ia = mesh.indices[i], ib = mesh.indices[i + 1], ic = mesh.indices[i + 2];
    if (ia === ib || ib === ic || ic === ia) { degenerateTriangles++; continue; }
    const a = point(ia), b = point(ib), c = point(ic);
    const ab = b.map((v, j) => v - a[j]), ac = c.map((v, j) => v - a[j]);
    const normal = cross(ab, ac);
    const doubleArea = Math.hypot(...normal);
    if (doubleArea <= 1e-14) { degenerateTriangles++; continue; }
    areaSceneUnits2 += doubleArea / 2;
    triangleVolumes.push({ vertex: ia, signedVolume: dot(a, cross(b, c)) / 6 });
    joinComponents(ia, ib); joinComponents(ib, ic);
    addEdge(ia, ib); addEdge(ib, ic); addEdge(ic, ia);
  }

  const edgeClosed = degenerateTriangles === 0 && edges.size > 0 && [...edges.values()].every(edge => edge.count === 2);
  const consistentWinding = edgeClosed && [...edges.values()].every(edge => edge.directionBalance === 0);
  const signedVolumeByComponent = new Map();
  for (const face of triangleVolumes) {
    const component = findComponent(face.vertex);
    signedVolumeByComponent.set(component, (signedVolumeByComponent.get(component) ?? 0) + face.signedVolume);
  }
  // Separate closed solids may legitimately use opposite winding conventions.
  // Sum each connected shell's absolute volume instead of allowing cancellation.
  const enclosedVolumeSceneUnits3 = [...signedVolumeByComponent.values()].reduce((sum, volume) => sum + Math.abs(volume), 0);
  const dimensions = max.map((v, i) => (v - min[i]) * mmPerUnit);
  const volumeMm3 = consistentWinding ? enclosedVolumeSceneUnits3 * mmPerUnit ** 3 : null;
  const surfaceAreaMm2 = areaSceneUnits2 * mmPerUnit ** 2;
  const warnings = [];
  if (!edgeClosed) warnings.push('Mesh is open, has non-manifold edges, or contains degenerate triangles; enclosed volume is unavailable.');
  else if (!consistentWinding) warnings.push('Triangle winding is inconsistent; enclosed volume is unavailable.');
  if (signedVolumeByComponent.size > 1) warnings.push('Disconnected closed shells are summed as separate solids; nested cavity relationships are not inferred and may be over-counted.');
  warnings.push('Self-intersections, internal cavities, vertex-manifoldness, shell orientation semantics and CAD tolerances are not checked.');

  return {
    vertexCount: p.length / 3,
    triangleCount: mesh.indices.length / 3,
    edgeCount: edges.size,
    edgeClosed,
    consistentWinding,
    dimensionsMm: dimensions,
    boundsMm: { min: min.map(v => v * mmPerUnit), max: max.map(v => v * mmPerUnit) },
    surfaceAreaMm2,
    volumeMm3,
    massGrams: volumeMm3 !== null && densityGPerCm3 !== undefined ? volumeMm3 / 1000 * densityGPerCm3 : null,
    warnings
  };
}
