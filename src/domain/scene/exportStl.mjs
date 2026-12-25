// Parametric STL export for canonical scenes.
//
// Scope (honest): exports the allowlisted solid primitives (box, plate,
// frustum, cylinder, shaft, sphere) as binary STL triangles. Hole and slot
// markers are CUT annotations, not solids, so they are reported in
// `skipped` instead of being silently dropped or exported as geometry.
// This is a handoff mesh for slicers/CAD review — not engineering
// certification, and it does not boolean-subtract holes.
//
// Units: scene units are carried through verbatim (callers calibrate with
// sceneExtent / a known dimension before trusting absolute sizes).

const MARKERS = new Set(['hole', 'slot']);
const SOLID = new Set(['box', 'plate', 'frustum', 'cylinder', 'shaft', 'sphere']);

function shapeOf(entity) {
  return entity.attributes?.shape ?? entity.attributes?.primitive ?? 'frustum';
}

export function isExportableShape(shape) {
  return SOLID.has(shape);
}

export function markerShapes() {
  return [...MARKERS];
}

// Build an orthonormal basis from a unit quaternion (column-major rotation
// applied to a local vertex). Pure math, renderer-independent.
function rotate([x, y, z], [qx, qy, qz, qw]) {
  const ix = qw * x + qy * z - qz * y;
  const iy = qw * y + qz * x - qx * z;
  const iz = qw * z + qx * y - qy * x;
  const iw = -qx * x - qy * y - qz * z;
  return [
    ix * qw + iw * -qx + iy * -qz - iz * -qy,
    iy * qw + iw * -qy + iz * -qx - ix * -qz,
    iz * qw + iw * -qz + ix * -qy - iy * -qx
  ];
}

function place(local, entity) {
  const s = entity.transform.scale;
  const scaled = [local[0] * s[0], local[1] * s[1], local[2] * s[2]];
  const r = rotate(scaled, entity.transform.rotation);
  const t = entity.transform.translation;
  return [r[0] + t[0], r[1] + t[1], r[2] + t[2]];
}

function pushTri(tris, a, b, c, entity) {
  tris.push([place(a, entity), place(b, entity), place(c, entity)]);
}

// Box-like solids (box, plate): [x,y,z] size, 12 triangles.
function addBox(tris, size, entity) {
  const [hx, hy, hz] = size.map((v) => v / 2);
  const C = [
    [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
    [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]
  ];
  const faces = [
    [0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7],
    [1, 5, 6, 2], [3, 2, 6, 7], [4, 5, 1, 0]
  ];
  for (const [a, b, c, d] of faces) { pushTri(tris, C[a], C[b], C[c], entity); pushTri(tris, C[a], C[c], C[d], entity); }
}

// Round solids about Y: frustum [topD, h, botD], cylinder/shaft [d, h, d].
function addRound(tris, size, entity, segments = 24) {
  const [topD, h, botD] = size;
  const rt = topD / 2, rb = botD / 2, hh = h / 2;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const T0 = [rt * Math.cos(a0), hh, rt * Math.sin(a0)];
    const T1 = [rt * Math.cos(a1), hh, rt * Math.sin(a1)];
    const B0 = [rb * Math.cos(a0), -hh, rb * Math.sin(a0)];
    const B1 = [rb * Math.cos(a1), -hh, rb * Math.sin(a1)];
    pushTri(tris, B0, B1, T1, entity);
    pushTri(tris, B0, T1, T0, entity);
    pushTri(tris, [0, hh, 0], T0, T1, entity);   // top cap fan
    pushTri(tris, [0, -hh, 0], B1, B0, entity);  // bottom cap fan
  }
}

// Sphere [d,d,d].
function addSphere(tris, size, entity, segments = 20, rings = 14) {
  const r = size[0] / 2;
  const pt = (theta, phi) => [
    r * Math.sin(theta) * Math.cos(phi),
    r * Math.cos(theta),
    r * Math.sin(theta) * Math.sin(phi)
  ];
  for (let i = 0; i < rings; i++) {
    const t0 = (i / rings) * Math.PI;
    const t1 = ((i + 1) / rings) * Math.PI;
    for (let j = 0; j < segments; j++) {
      const p0 = (j / segments) * Math.PI * 2;
      const p1 = ((j + 1) / segments) * Math.PI * 2;
      const A = pt(t0, p0), B = pt(t0, p1), C = pt(t1, p1), D = pt(t1, p0);
      if (i > 0) pushTri(tris, A, B, C, entity);
      if (i < rings - 1) pushTri(tris, A, C, D, entity);
    }
  }
}

function normalOf([a, b, c]) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

/**
 * Export the solid parts of a canonical scene to binary STL.
 * Returns { stl: ArrayBuffer, triangleCount, exported: [ids], skipped: [{id,name,shape,reason}] }.
 */
export function exportSceneToStl(scene, { includeHidden = false } = {}) {
  const parts = scene.entities.filter((e) => e.kind === 'part');
  const tris = [];
  const exported = [];
  const skipped = [];
  for (const part of parts) {
    const shape = shapeOf(part);
    const size = part.attributes?.legacySize;
    if (MARKERS.has(shape)) {
      skipped.push({ id: part.id, name: part.name, shape, reason: 'hole/slot marker — cut annotation, not solid geometry (export its host instead)' });
      continue;
    }
    if (!SOLID.has(shape)) {
      skipped.push({ id: part.id, name: part.name, shape, reason: `unsupported shape "${shape}"` });
      continue;
    }
    if (!Array.isArray(size) || size.length !== 3 || !size.every((v) => Number.isFinite(v) && v > 0)) {
      skipped.push({ id: part.id, name: part.name, shape, reason: 'missing or invalid legacySize' });
      continue;
    }
    const before = tris.length;
    if (shape === 'box' || shape === 'plate') addBox(tris, size, part);
    else if (shape === 'sphere') addSphere(tris, size, part);
    else addRound(tris, size, part);
    exported.push(part.id);
    void before;
  }
  const buffer = new ArrayBuffer(84 + tris.length * 50);
  const view = new DataView(buffer);
  view.setUint32(80, tris.length, true);
  tris.forEach((tri, i) => {
    const off = 84 + i * 50;
    const n = normalOf(tri);
    view.setFloat32(off, n[0], true); view.setFloat32(off + 4, n[1], true); view.setFloat32(off + 8, n[2], true);
    tri.forEach((v, k) => {
      view.setFloat32(off + 12 + k * 12, v[0], true);
      view.setFloat32(off + 16 + k * 12, v[1], true);
      view.setFloat32(off + 20 + k * 12, v[2], true);
    });
    view.setUint16(off + 48, 0, true);
  });
  // 80-byte header left as zeros (binary STL); triangle count at offset 80.
  return { stl: buffer, triangleCount: tris.length, exported, skipped };
}

/** ASCII STL for diff/inspection (slower; same geometry). */
export function exportSceneToAsciiStl(scene) {
  const { stl, triangleCount } = exportSceneToStl(scene);
  const view = new DataView(stl);
  const lines = ['solid holo-studio'];
  for (let i = 0; i < triangleCount; i++) {
    const off = 84 + i * 50;
    const n = [view.getFloat32(off, true), view.getFloat32(off + 4, true), view.getFloat32(off + 8, true)];
    lines.push(`  facet normal ${n[0]} ${n[1]} ${n[2]}`);
    lines.push('    outer loop');
    for (let k = 0; k < 3; k++) {
      lines.push(`      vertex ${view.getFloat32(off + 12 + k * 12, true)} ${view.getFloat32(off + 16 + k * 12, true)} ${view.getFloat32(off + 20 + k * 12, true)}`);
    }
    lines.push('    endloop');
    lines.push('  endfacet');
  }
  lines.push('endsolid holo-studio');
  return lines.join('\n');
}
