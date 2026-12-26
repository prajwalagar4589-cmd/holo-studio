// Code-generated powered-armor suit: smooth lofted/lathed surfaces built
// from cross-section profiles — NOT glued primitives, NOT a copied
// Marvel mesh. Original procedural geometry following the user's
// blueprint proportions (broad pauldrons, tapered torso, layered
// reactor, plated limbs), rendered as a blue hologram.
//
// Sections (clickable / individually explodable in the UI):
//   head, reactor, torso, arm-left, arm-right, leg-left, leg-right
// Each section is one (or a few) smooth THREE.BufferGeometry meshes
// grouped under a named THREE.Group; explode offsets move whole groups.

import * as THREE from 'three';

export type SuitSectionId = 'head' | 'reactor' | 'torso' | 'arm-left' | 'arm-right' | 'leg-left' | 'leg-right';

export const SUIT_SECTIONS: { id: SuitSectionId; label: string; icon: string }[] = [
  { id: 'head', label: 'Helmet & head', icon: '⬢' },
  { id: 'reactor', label: 'Arc reactor', icon: '◎' },
  { id: 'torso', label: 'Torso & pelvis', icon: '▣' },
  { id: 'arm-left', label: 'Left arm', icon: '◈' },
  { id: 'arm-right', label: 'Right arm', icon: '◈' },
  { id: 'leg-left', label: 'Left leg', icon: '◆' },
  { id: 'leg-right', label: 'Right leg', icon: '◆' },
];

const SHELL = new THREE.Color('#2e6ea8');
const LIGHT = new THREE.Color('#79b8e8');
const MID = new THREE.Color('#4c8ec4');
const JOINT_C = new THREE.Color('#173f61');
const GLOW = new THREE.Color('#d9f4ff');
const TRIM = new THREE.Color('#9fe2ff');
const SEAM = new THREE.Color('#0d2f52');

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Loft a closed ellipse cross-section along Y through profile stations.
 *  stations: [y, rx, rz, cx?, cz?][] — interpolated with Catmull-Rom-ish smoothing via cosine blending. */
function loftGeometry(stations: [number, number, number, number?, number?][], radial = 40, capEnds = true): THREE.BufferGeometry {
  const pts: [number, number, number, number, number][] = stations.map((s) => [s[0], s[1], s[2], s[3] ?? 0, s[4] ?? 0]);
  const rings: THREE.Vector3[][] = [];
  const SEG = 220; // dense vertical sampling for smoothness
  const ringAt = (t: number) => {
    // find segment
    let i = 0;
    while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
    const a = pts[i], b = pts[i + 1];
    const f = Math.max(0, Math.min(1, (t - a[0]) / Math.max(1e-9, b[0] - a[0])));
    const s = smoothstep(0, 1, f);
    const lerp = (u: number, v: number) => u + (v - u) * s;
    return { y: t, rx: lerp(a[1], b[1]), rz: lerp(a[2], b[2]), cx: lerp(a[3], b[3]), cz: lerp(a[4], b[4]) };
  };
  const y0 = pts[0][0], y1 = pts[pts.length - 1][0];
  for (let j = 0; j <= SEG; j++) {
    const y = y0 + ((y1 - y0) * j) / SEG;
    const { rx, rz, cx, cz } = ringAt(y);
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i < radial; i++) {
      const a = (i / radial) * Math.PI * 2;
      // slightly flattened front/back gives a sculpted, less "tube" feel
      const flat = 1 - 0.12 * Math.pow(Math.abs(Math.sin(a)), 3) * Math.max(0, Math.cos(a));
      ring.push(new THREE.Vector3(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz * (a > Math.PI / 2 && a < (3 * Math.PI) / 2 ? 1 : flat)));
    }
    rings.push(ring);
  }
  const positions: number[] = [];
  const indices: number[] = [];
  rings.forEach((ring) => ring.forEach((v) => positions.push(v.x, v.y, v.z)));
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * radial + i;
      const b = j * radial + ((i + 1) % radial);
      const c = (j + 1) * radial + i;
      const d = (j + 1) * radial + ((i + 1) % radial);
      indices.push(a, c, b, b, c, d);
    }
  }
  if (capEnds) {
    const topC = rings[rings.length - 1].reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / radial);
    const botC = rings[0].reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / radial);
    const topIdx = positions.length / 3;
    positions.push(topC.x, topC.y, topC.z);
    const botIdx = positions.length / 3;
    positions.push(botC.x, botC.y, botC.z);
    const last = rings.length - 1;
    for (let i = 0; i < radial; i++) {
      indices.push(topIdx, last * radial + i, last * radial + ((i + 1) % radial));
      indices.push(botIdx, (i + 1) % radial, i);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function latheGeometry(profile: [number, number][], segments = 48): THREE.BufferGeometry {
  // profile: [radius, y][] bottom→top; revolve around Y.
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y));
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, 0)));
  const sampled = curve.getPoints(120).map((v) => new THREE.Vector2(Math.max(0.0001, v.x), v.y));
  return new THREE.LatheGeometry(sampled, segments);
}

function ellipsoid(rx: number, ry: number, rz: number, w = 40, h = 28): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, w, h);
  g.scale(rx, ry, rz);
  return g;
}

/** Thin torus ring following a loft's cross-section (panel seam line). */
function seamRing(rx: number, rz: number, y: number, cx = 0, cz = 0): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * rx * 1.012, Math.sin(a) * rz * 1.012, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = new THREE.TubeGeometry(curve, 72, 0.0045, 6, true);
  geo.rotateX(0); // tube lies in XY plane around Z; rotate to XZ plane
  geo.rotateX(Math.PI / 2);
  geo.translate(cx, y, cz);
  return geo;
}

function mesh(geo: THREE.BufferGeometry, color: THREE.Color, name: string, pos: [number, number, number] = [0, 0, 0]): THREE.Mesh {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color, roughness: 0.38, metalness: 0.35,
    emissive: new THREE.Color('#0a2c4f'), emissiveIntensity: 0.35,
    transparent: true, opacity: 0.92,
  }));
  m.name = name;
  m.position.set(...pos);
  m.userData.section = name;
  return m;
}

// ---------- Head: lathed helmet shell + faceplate + eyes ----------
function buildHead(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'head';
  g.userData.section = 'head';
  const shell = mesh(latheGeometry([
    [0.040, 1.545], [0.094, 1.565], [0.126, 1.625], [0.137, 1.70], [0.140, 1.775],
    [0.130, 1.845], [0.098, 1.895], [0.050, 1.925], [0.012, 1.935],
  ]), LIGHT, 'head-helmet');
  shell.scale.set(0.93, 1, 1.08);
  g.add(shell);
  const face = mesh(ellipsoid(0.098, 0.140, 0.058), MID, 'head-faceplate', [0, 1.715, 0.108]);
  g.add(face);
  // Tear-slot cheek rails: short, tucked into the faceplate sides low by the jaw
  for (const s of [-1, 1]) {
    const cheekRail = mesh(ellipsoid(0.011, 0.055, 0.018), MID, s < 0 ? 'head-cheek-rail-left' : 'head-cheek-rail-right', [s * 0.094, 1.675, 0.104]);
    cheekRail.rotation.z = -s * 0.08;
    cheekRail.rotation.y = s * 0.40;
    g.add(cheekRail);
  }
  // Forehead plate + brow bar + chin vent slits (blueprint face detailing)
  const forehead = mesh(ellipsoid(0.082, 0.045, 0.035), LIGHT, 'head-forehead', [0, 1.820, 0.105]);
  g.add(forehead);
  const brow = mesh(new THREE.BoxGeometry(0.16, 0.020, 0.035), JOINT_C, 'head-brow', [0, 1.775, 0.140]);
  brow.rotation.x = -0.18;
  g.add(brow);
  // Angled brow ridges over each eye (stern face read) + mouthplate grille:
  // dark inset plate with a trim frame and vertical slits below the chin vents.
  for (const s of [-1, 1]) {
    const ridge = mesh(ellipsoid(0.052, 0.016, 0.020), LIGHT, s < 0 ? 'head-brow-left' : 'head-brow-right', [s * 0.052, 1.768, 0.152]);
    ridge.rotation.z = -s * 0.35;
    ridge.rotation.x = -0.25;
    g.add(ridge);
  }
  const mouthplate = mesh(ellipsoid(0.052, 0.036, 0.022), JOINT_C, 'head-mouthplate', [0, 1.650, 0.130]);
  mouthplate.rotation.x = 0.20;
  g.add(mouthplate);
  for (let vi = -1; vi <= 1; vi++) {
    const slit = mesh(new THREE.BoxGeometry(0.007, 0.024, 0.008), JOINT_C, `head-mouth-slit-${vi + 1}`, [vi * 0.020, 1.650, 0.146]);
    slit.rotation.x = 0.20;
    g.add(slit);
  }
  const jaw = mesh(ellipsoid(0.088, 0.058, 0.078), LIGHT, 'head-jaw', [0, 1.602, 0.052]);
  g.add(jaw);
  // Jaw hinge discs at the ears + chin bar under the mouthplate
  for (const s of [-1, 1]) {
    const hinge = mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 32), JOINT_C, s < 0 ? 'head-jaw-hinge-left' : 'head-jaw-hinge-right', [s * 0.122, 1.705, 0.010]);
    hinge.rotation.z = Math.PI / 2;
    g.add(hinge);
    const hingeCap = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.010, 24), TRIM, s < 0 ? 'head-jaw-hinge-cap-left' : 'head-jaw-hinge-cap-right', [s * 0.133, 1.705, 0.010]);
    hingeCap.rotation.z = Math.PI / 2;
    g.add(hingeCap);
  }
  const chinBar = mesh(ellipsoid(0.070, 0.022, 0.030), MID, 'head-chin-bar', [0, 1.625, 0.118]);
  chinBar.rotation.x = 0.25;
  g.add(chinBar);
  for (let vi = -1; vi <= 1; vi++) {
    const vent = mesh(new THREE.BoxGeometry(0.012, 0.035, 0.012), JOINT_C, `head-chin-vent-${vi + 1}`, [vi * 0.032, 1.625, 0.148]);
    g.add(vent);
  }
  const neckRing = mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.045, 40), MID, 'head-neck-ring', [0, 1.555, 0]);
  g.add(neckRing);
  for (const s of [-1, 1]) {
    const cheek = mesh(ellipsoid(0.038, 0.075, 0.055), MID, s < 0 ? 'head-cheek-left' : 'head-cheek-right', [s * 0.10, 1.685, 0.06]);
    g.add(cheek);
    const ear = mesh(ellipsoid(0.028, 0.05, 0.055), MID, s < 0 ? 'head-ear-left' : 'head-ear-right', [s * 0.118, 1.73, 0]);
    g.add(ear);
    // Angled eye lens set in a dark Tear-slot housing, inner corner low
    const eyeHousing = mesh(ellipsoid(0.040, 0.020, 0.012), JOINT_C, s < 0 ? 'head-eye-housing-left' : 'head-eye-housing-right', [s * 0.052, 1.747, 0.158]);
    eyeHousing.rotation.z = -s * 0.18;
    eyeHousing.rotation.y = s * 0.25;
    g.add(eyeHousing);
    const eye = mesh(ellipsoid(0.034, 0.010, 0.009), GLOW, s < 0 ? 'head-eye-left' : 'head-eye-right', [s * 0.052, 1.745, 0.163]);
    eye.rotation.z = -s * 0.18;
    eye.rotation.y = s * 0.25;
    (eye.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#bfeaff');
    (eye.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2;
    g.add(eye);
  }
  const crest = mesh(ellipsoid(0.012, 0.028, 0.105), TRIM, 'head-crest', [0, 1.885, -0.035]);
  crest.rotation.x = 0.18;
  g.add(crest);
  // Swept side fins behind the ears (helmet silhouette depth)
  for (const s of [-1, 1]) {
    const fin = mesh(ellipsoid(0.014, 0.055, 0.085), MID, s < 0 ? 'head-side-fin-left' : 'head-side-fin-right', [s * 0.118, 1.760, -0.055]);
    fin.rotation.x = -0.35;
    fin.rotation.z = s * 0.15;
    g.add(fin);
  }
  const neck = mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.12, 32), JOINT_C, 'head-neck', [0, 1.52, 0]);
  g.add(neck);
  return g;
}

// ---------- Torso: one continuous loft pelvis→chest + pecs ----------
function buildTorso(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'torso';
  g.userData.section = 'torso';
  const stations: [number, number, number][] = [
    [0.845, 0.105, 0.088],
    [0.90, 0.182, 0.122],
    [0.965, 0.198, 0.126],   // pelvis
    [1.045, 0.150, 0.102],   // waist pinch (tighter V taper)
    [1.13, 0.148, 0.104],    // lower abs
    [1.215, 0.156, 0.110],   // mid abs
    [1.305, 0.178, 0.121],   // upper abs
    [1.385, 0.240, 0.150],   // lower chest flare
    [1.47, 0.290, 0.170],    // chest (heroic width)
    [1.555, 0.278, 0.160],   // upper chest
    [1.625, 0.205, 0.128],   // clavicle taper
    [1.665, 0.112, 0.082],   // neck base
  ];
  const body = mesh(loftGeometry(stations, 48), SHELL, 'torso-body');
  g.add(body);
  // Horizontal panel seams at abs/chest breaks (blueprint segmentation)
  for (const [sy, srx, srz] of [[1.13, 0.148, 0.104], [1.215, 0.156, 0.110], [1.305, 0.178, 0.121], [1.385, 0.240, 0.150]] as const) {
    g.add(mesh(seamRing(srx, srz, sy), SEAM, `torso-seam-${sy}`));
  }
  // Shoulder yoke cap + trapezius slope into the neck
  const yoke = mesh(ellipsoid(0.24, 0.055, 0.115), SHELL, 'torso-yoke', [0, 1.625, -0.005]);
  g.add(yoke);
  for (const s of [-1, 1]) {
    // Sculpted pec: sunk into the chest loft, angled down-inward like plate
    const pec = mesh(ellipsoid(0.118, 0.082, 0.030), MID, s < 0 ? 'torso-pec-left' : 'torso-pec-right', [s * 0.132, 1.518, 0.122]);
    pec.rotation.z = -s * 0.22;
    pec.rotation.y = s * 0.18;
    g.add(pec);
    // Segmented ab plates (3 stacked) instead of one slab — six-pack read
    for (let ai = 0; ai < 3; ai++) {
      const ay = 1.335 - ai * 0.105;
      const abPlate = mesh(ellipsoid(0.064, 0.044, 0.016), MID, `torso-ab-${s < 0 ? 'left' : 'right'}-${ai + 1}`, [s * 0.066, ay, 0.094 - ai * 0.004]);
      abPlate.rotation.x = -0.06;
      g.add(abPlate);
    }
    // Oblique plate sweeping waist→hip
    const oblique = mesh(ellipsoid(0.055, 0.110, 0.022), SHELL, s < 0 ? 'torso-oblique-left' : 'torso-oblique-right', [s * 0.140, 1.120, 0.075]);
    oblique.rotation.z = s * 0.45;
    oblique.rotation.y = s * 0.35;
    g.add(oblique);
    // Hip skirt / fauld: flared plate over the thigh joint
    const fauld = mesh(ellipsoid(0.082, 0.072, 0.062), MID, s < 0 ? 'torso-fauld-left' : 'torso-fauld-right', [s * 0.146, 0.942, 0.010]);
    fauld.rotation.z = s * 0.18;
    g.add(fauld);
  }
  // Sternum ridge between the pecs + segmented core plate below the reactor
  const sternum = mesh(ellipsoid(0.024, 0.095, 0.014), MID, 'torso-sternum', [0, 1.505, 0.150]);
  g.add(sternum);
  for (let ci = 0; ci < 2; ci++) {
    const seg = mesh(ellipsoid(0.082, 0.042, 0.022), ci === 0 ? MID : SHELL, `torso-core-seg-${ci + 1}`, [0, 1.385 - ci * 0.095, 0.148 - ci * 0.006]);
    g.add(seg);
  }
  const cod = mesh(ellipsoid(0.072, 0.100, 0.040), MID, 'torso-codpiece', [0, 0.925, 0.092]);
  cod.rotation.x = 0.15;
  g.add(cod);
  // Pelvic belt band
  const belt = mesh(seamRing(0.190, 0.124, 0.985), MID, 'torso-belt');
  belt.scale.set(1, 1.6, 1);
  g.add(belt);
  return g;
}

// ---------- Reactor: layered discs proud of the chest ----------
function buildReactor(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'reactor';
  g.userData.section = 'reactor';
  const housing = mesh(new THREE.CylinderGeometry(0.108, 0.118, 0.038, 48), JOINT_C, 'reactor-housing', [0, 1.445, 0.178]);
  housing.rotation.x = Math.PI / 2;
  g.add(housing);
  const bezel = mesh(new THREE.TorusGeometry(0.096, 0.012, 16, 64), MID, 'reactor-bezel', [0, 1.445, 0.196]);
  g.add(bezel);
  const ring = mesh(new THREE.TorusGeometry(0.082, 0.016, 20, 64), TRIM, 'reactor-ring', [0, 1.445, 0.202]);
  g.add(ring);
  const core = mesh(ellipsoid(0.054, 0.054, 0.026), GLOW, 'reactor-core', [0, 1.445, 0.208]);
  (core.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#cfeeff');
  (core.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.4;
  g.add(core);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const node = mesh(ellipsoid(0.016, 0.016, 0.010), GLOW, `reactor-node-${i}`, [Math.cos(a) * 0.082, 1.445 + Math.sin(a) * 0.082, 0.205]);
    (node.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#9fdcff');
    (node.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.4;
    g.add(node);
  }
  return g;
}

// ---------- Arm: continuous loft shoulder→wrist + pauldron dome ----------
function buildArm(side: number, tag: 'left' | 'right'): THREE.Group {
  const g = new THREE.Group();
  g.name = `arm-${tag}`;
  g.userData.section = `arm-${tag}`;
  // Slight outward hang (blueprint stance): shoulder x < wrist x
  const armX = (y: number) => (0.375 + Math.max(0, 1.50 - y) * 0.045) * side;
  const sx = armX(1.5);
  // Flattened, swept-back pauldron cap (not a ball): squashed dome tilted
  // slightly back, with a thinner lammelar plate band beneath.
  const pauldron = mesh(ellipsoid(0.134, 0.082, 0.126), LIGHT, `arm-${tag}-pauldron`, [sx, 1.558, -0.008]);
  pauldron.rotation.x = 0.14;
  g.add(pauldron);
  const pauldronPlate = mesh(ellipsoid(0.136, 0.036, 0.128), MID, `arm-${tag}-pauldron-plate`, [sx, 1.504, -0.004]);
  g.add(pauldronPlate);
  // Lower lamellar band — second thinner plate under the first
  const pauldronBand = mesh(ellipsoid(0.130, 0.026, 0.122), SHELL, `arm-${tag}-pauldron-band`, [sx, 1.470, -0.002]);
  g.add(pauldronBand);
  const pauldronRim = mesh(new THREE.TorusGeometry(0.126, 0.007, 12, 48), TRIM, `arm-${tag}-pauldron-rim`, [sx, 1.446, -0.002]);
  pauldronRim.rotation.x = Math.PI / 2;
  pauldronRim.scale.set(1, 1.06, 1);
  g.add(pauldronRim);
  // Shoulder ball joint visible under the pauldron
  const shoulderBall = mesh(ellipsoid(0.072, 0.072, 0.072), JOINT_C, `arm-${tag}-shoulder-ball`, [sx, 1.500, 0]);
  g.add(shoulderBall);
  const shoulderRing = mesh(new THREE.TorusGeometry(0.075, 0.009, 12, 40), TRIM, `arm-${tag}-shoulder-ring`, [sx, 1.500, 0]);
  shoulderRing.rotation.x = Math.PI / 2;
  g.add(shoulderRing);
  // Accordion flex rings between pauldron and bicep
  for (let ri = 0; ri < 3; ri++) {
    const ry = 1.455 - ri * 0.028;
    const flex = mesh(new THREE.TorusGeometry(0.080 - ri * 0.003, 0.007, 10, 36), JOINT_C, `arm-${tag}-shoulder-flex-${ri + 1}`, [armX(ry), ry, 0]);
    flex.rotation.x = Math.PI / 2;
    g.add(flex);
  }
  const deltoidLight = mesh(ellipsoid(0.015, 0.015, 0.009), GLOW, `arm-${tag}-deltoid-light`, [sx + 0.105 * side, 1.568, 0.065]);
  (deltoidLight.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#9fdcff');
  (deltoidLight.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.5;
  g.add(deltoidLight);
  const limb = mesh(loftGeometry([
    [1.50, 0.082, 0.082, armX(1.50)],
    [1.40, 0.087, 0.087, armX(1.40)],
    [1.30, 0.079, 0.079, armX(1.30)],   // bicep
    [1.20, 0.067, 0.067, armX(1.20)],
    [1.12, 0.059, 0.059, armX(1.12)],   // elbow pinch
    [1.02, 0.070, 0.064, armX(1.02)],   // forearm gauntlet bulk
    [0.90, 0.075, 0.068, armX(0.90)],
    [0.79, 0.063, 0.059, armX(0.79)],   // taper to wrist
    [0.71, 0.052, 0.050, armX(0.71)],   // wrist
  ], 40), SHELL, `arm-${tag}-limb`);
  g.add(limb);
  // Panel seams at bicep/elbow/gauntlet breaks
  for (const [sy, sr] of [[1.40, 0.087], [1.12, 0.059], [0.90, 0.075]] as const) {
    g.add(mesh(seamRing(sr, sr, sy, armX(sy)), SEAM, `arm-${tag}-seam-${sy}`));
  }
  // Plates sunk flush into the limb loft so they read as armour panels,
  // not stuck-on blobs. Extended gauntlet runs forearm→wrist.
  const bicep = mesh(ellipsoid(0.060, 0.125, 0.020), MID, `arm-${tag}-bicep`, [armX(1.310), 1.310, 0.042]);
  g.add(bicep);
  const tricep = mesh(ellipsoid(0.052, 0.115, 0.016), MID, `arm-${tag}-tricep`, [armX(1.310), 1.310, -0.042]);
  g.add(tricep);
  // Elbow hinge: side discs + rear pin cap at the pinch station
  const elbowY = 1.12;
  const elbowX = armX(elbowY);
  for (const sd of [-1, 1]) {
    const disc = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 28), SHELL, `arm-${tag}-elbow-disc-${sd < 0 ? 'in' : 'out'}`, [elbowX + sd * 0.034, elbowY, 0]);
    disc.rotation.z = Math.PI / 2;
    g.add(disc);
    const cap = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.005, 20), TRIM, `arm-${tag}-elbow-cap-${sd < 0 ? 'in' : 'out'}`, [elbowX + sd * 0.040, elbowY, 0]);
    cap.rotation.z = Math.PI / 2;
    g.add(cap);
  }
  const elbowPin = mesh(ellipsoid(0.030, 0.026, 0.020), LIGHT, `arm-${tag}-elbow-pin`, [elbowX, elbowY, -0.045]);
  g.add(elbowPin);
  const gauntlet = mesh(ellipsoid(0.056, 0.155, 0.028), MID, `arm-${tag}-gauntlet`, [armX(0.900) + 0.010 * side, 0.900, 0.018]);
  g.add(gauntlet);
  const gauntletSeam = mesh(seamRing(0.072, 0.066, 0.815, armX(0.815)), SEAM, `arm-${tag}-gauntlet-seam`);
  g.add(gauntletSeam);
  // Flared gauntlet cuff opening toward the wrist + outer forearm ridge
  const cuff = mesh(new THREE.CylinderGeometry(0.064, 0.055, 0.050, 40), LIGHT, `arm-${tag}-cuff`, [armX(0.775), 0.775, 0.010]);
  g.add(cuff);
  const cuffRim = mesh(new THREE.TorusGeometry(0.065, 0.007, 10, 40), TRIM, `arm-${tag}-cuff-rim`, [armX(0.745), 0.745, 0.012]);
  cuffRim.rotation.x = Math.PI / 2;
  g.add(cuffRim);
  const forearmRidge = mesh(ellipsoid(0.018, 0.125, 0.020), LIGHT, `arm-${tag}-forearm-ridge`, [armX(0.950) + 0.048 * side, 0.950, 0.026]);
  forearmRidge.rotation.z = -0.06 * side;
  g.add(forearmRidge);
  // Natural forearm bend: below the elbow the limb line tips slightly
  // forward/inward so the arm reads relaxed, not a straight tube.
  const bendZ = (y: number) => Math.max(0, 1.12 - y) * 0.10;
  const wristX = armX(0.615);
  const wristZ = 0.008 + bendZ(0.615);
  // Wrist hinge: short pivot cylinder rotated to the bend axis + trim ring
  const wristPivot = mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.070, 28), JOINT_C, `arm-${tag}-wrist-pivot`, [armX(0.695), 0.695, 0.008 + bendZ(0.695)]);
  wristPivot.rotation.z = Math.PI / 2;
  wristPivot.rotation.y = 0.12 * side;
  g.add(wristPivot);
  const wristCollar = mesh(new THREE.TorusGeometry(0.052, 0.008, 10, 36), MID, `arm-${tag}-wrist-collar`, [armX(0.675), 0.675, 0.008 + bendZ(0.675)]);
  wristCollar.rotation.x = Math.PI / 2;
  wristCollar.rotation.y = 0.10 * side;
  g.add(wristCollar);
  // Tapered fist: narrower than the limb loft end, fingers block below
  const hand = mesh(ellipsoid(0.047, 0.085, 0.055), MID, `arm-${tag}-hand`, [wristX, 0.615, wristZ]);
  hand.rotation.z = 0.08 * side;
  g.add(hand);
  const knuckles = mesh(ellipsoid(0.042, 0.028, 0.028), LIGHT, `arm-${tag}-knuckles`, [wristX, 0.552, wristZ + 0.022]);
  g.add(knuckles);
  // Finger blocks: four short tapered segments curling below the knuckles
  for (let fi = 0; fi < 4; fi++) {
    const fx = wristX + (fi - 1.5) * 0.024 * (side === 0 ? 1 : 1);
    const finger = mesh(ellipsoid(0.010, 0.016, 0.011), MID, `arm-${tag}-finger-${fi + 1}`, [fx, 0.532, wristZ + 0.028]);
    finger.rotation.x = 0.35;
    g.add(finger);
    const knuckleSeg = mesh(ellipsoid(0.011, 0.012, 0.012), LIGHT, `arm-${tag}-knuckle-${fi + 1}`, [fx, 0.544, wristZ + 0.034]);
    g.add(knuckleSeg);
  }
  // Thumb block on the inner side of the fist
  const thumb = mesh(ellipsoid(0.015, 0.038, 0.016), MID, `arm-${tag}-thumb`, [wristX - 0.043 * side, 0.580, wristZ + 0.033]);
  thumb.rotation.z = 0.5 * side;
  thumb.rotation.x = 0.3;
  g.add(thumb);
  const repulsor = mesh(ellipsoid(0.030, 0.030, 0.014), GLOW, `arm-${tag}-repulsor`, [wristX, 0.592, wristZ + 0.050]);
  (repulsor.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#ffd9a0');
  (repulsor.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6;
  g.add(repulsor);
  return g;
}

// ---------- Leg: continuous loft hip→ankle + knee guard + boot ----------
function buildLeg(side: number, tag: 'left' | 'right'): THREE.Group {
  const g = new THREE.Group();
  g.name = `leg-${tag}`;
  g.userData.section = `leg-${tag}`;
  const legX = (y: number) => (0.165 + Math.max(0, 0.93 - y) * 0.02) * side;
  const x = legX(0.93);
  const limb = mesh(loftGeometry([
    [0.93, 0.098, 0.098, legX(0.93)],
    [0.84, 0.109, 0.103, legX(0.84)],   // thigh bulk
    [0.72, 0.101, 0.098, legX(0.72)],
    [0.60, 0.084, 0.084, legX(0.60)],
    [0.515, 0.069, 0.069, legX(0.515)],  // knee pinch
    [0.44, 0.082, 0.086, legX(0.44)],   // calf bulk (rear-weighted)
    [0.32, 0.074, 0.077, legX(0.32)],
    [0.20, 0.059, 0.061, legX(0.20)],
    [0.12, 0.048, 0.050, legX(0.12)],   // ankle
  ], 40), SHELL, `leg-${tag}-limb`);
  g.add(limb);
  for (const [sy, sr] of [[0.84, 0.109], [0.515, 0.069], [0.32, 0.074]] as const) {
    g.add(mesh(seamRing(sr, sr, sy, legX(sy)), SEAM, `leg-${tag}-seam-${sy}`));
  }
  // Plates sunk into the leg loft (thigh riser + shin ramp, not blobs)
  const quad = mesh(ellipsoid(0.078, 0.175, 0.026), MID, `leg-${tag}-quad`, [legX(0.73), 0.73, 0.058]);
  g.add(quad);
  const hamstring = mesh(ellipsoid(0.066, 0.145, 0.020), MID, `leg-${tag}-hamstring`, [legX(0.73), 0.73, -0.076]);
  g.add(hamstring);
  // Knee hinge: side discs + front pin at the pinch station
  const kneeY = 0.515;
  const kneeX = legX(kneeY);
  const kneeGuard = mesh(ellipsoid(0.060, 0.085, 0.024), LIGHT, `leg-${tag}-knee-guard`, [kneeX, 0.50, 0.046]);
  g.add(kneeGuard);
  for (const sd of [-1, 1]) {
    const disc = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 28), SHELL, `leg-${tag}-knee-disc-${sd < 0 ? 'in' : 'out'}`, [kneeX + sd * 0.041, kneeY, 0]);
    disc.rotation.z = Math.PI / 2;
    g.add(disc);
    const cap = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.005, 20), TRIM, `leg-${tag}-knee-cap-${sd < 0 ? 'in' : 'out'}`, [kneeX + sd * 0.048, kneeY, 0]);
    cap.rotation.z = Math.PI / 2;
    g.add(cap);
  }
  const kneePin = mesh(ellipsoid(0.034, 0.030, 0.024), MID, `leg-${tag}-knee-pin`, [kneeX, kneeY, -0.050]);
  g.add(kneePin);
  // Hip flex rings under the fauld at the thigh top
  for (let ri = 0; ri < 2; ri++) {
    const ry = 0.900 - ri * 0.030;
    const flex = mesh(new THREE.TorusGeometry(0.096 - ri * 0.004, 0.007, 10, 36), JOINT_C, `leg-${tag}-hip-flex-${ri + 1}`, [legX(ry), ry, 0]);
    flex.rotation.x = Math.PI / 2;
    g.add(flex);
  }
  const shinGuard = mesh(ellipsoid(0.058, 0.150, 0.022), MID, `leg-${tag}-shin-guard`, [legX(0.30), 0.30, 0.042]);
  g.add(shinGuard);
  const footX = legX(0.055);
  // Longer, lower boot with a tapered toe cap (same tone = one boot read)
  const foot = mesh(ellipsoid(0.062, 0.038, 0.145), MID, `leg-${tag}-foot`, [footX, 0.050, 0.065]);
  g.add(foot);
  const toe = mesh(ellipsoid(0.056, 0.032, 0.060), MID, `leg-${tag}-toe`, [footX, 0.050, 0.180]);
  g.add(toe);
  // Boot cuff ring + heel plate + shin-to-boot transition wedge
  const bootCuff = mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.040, 40), LIGHT, `leg-${tag}-boot-cuff`, [legX(0.130), 0.130, 0.010]);
  g.add(bootCuff);
  const heel = mesh(ellipsoid(0.055, 0.040, 0.045), SHELL, `leg-${tag}-heel`, [footX, 0.055, -0.070]);
  g.add(heel);
  const ankleWedge = mesh(ellipsoid(0.052, 0.075, 0.055), MID, `leg-${tag}-ankle-wedge`, [legX(0.135), 0.135, 0.035]);
  g.add(ankleWedge);
  // Ankle hinge: side discs at the boot pivot
  const ankleY = 0.115;
  const ankleX = legX(ankleY);
  for (const sd of [-1, 1]) {
    const disc = mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.012, 24), JOINT_C, `leg-${tag}-ankle-disc-${sd < 0 ? 'in' : 'out'}`, [ankleX + sd * 0.052, ankleY, 0.010]);
    disc.rotation.z = Math.PI / 2;
    g.add(disc);
    const cap = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.007, 18), TRIM, `leg-${tag}-ankle-cap-${sd < 0 ? 'in' : 'out'}`, [ankleX + sd * 0.060, ankleY, 0.010]);
    cap.rotation.z = Math.PI / 2;
    g.add(cap);
  }
  const achilles = mesh(ellipsoid(0.028, 0.070, 0.020), LIGHT, `leg-${tag}-achilles`, [ankleX, 0.145, -0.052]);
  g.add(achilles);
  // Outer thigh ridge running hip→knee
  const thighRidge = mesh(ellipsoid(0.018, 0.170, 0.030), LIGHT, `leg-${tag}-thigh-ridge`, [legX(0.73) + 0.080 * side, 0.73, 0.010]);
  thighRidge.rotation.z = -0.04 * side;
  g.add(thighRidge);
  return g;
}

// ---------- Systems: exoskeleton frame, flight control, life support ----------
// Extra named subgroups attached to the section groups so the UI can
// toggle them and so section explode/solo still carries them along.
export type SuitSystemId = 'exoskeleton' | 'flight' | 'lifesupport';

export const SUIT_SYSTEMS: { id: SuitSystemId; label: string; icon: string; blurb: string }[] = [
  { id: 'exoskeleton', label: 'Exoskeleton & hydraulics', icon: '⚙', blurb: 'Steel load frame, microhydraulic pistons at every joint, ground-load spine/leg actuators, zero-lag pressure sensors' },
  { id: 'flight', label: 'Flight & aerodynamics', icon: '➤', blurb: 'Boot repulsors (primary thrust), palm stabilizers, articulated back/calf/shoulder air flaps, gold-titanium anti-icing skin' },
  { id: 'lifesupport', label: 'Life support & sealing', icon: '♥', blurb: 'Hermetic pressure seals, thermal/impact gel liner, auxiliary reserve cell keeping optics alive without the reactor' },
];

const STEEL = new THREE.Color('#8d9aa8');
const STEEL_DARK = new THREE.Color('#3d4a57');
const GOLD = new THREE.Color('#d8a93c');
const SEAL = new THREE.Color('#ff8c42');

/** Hydraulic piston: barrel + chrome rod + end clevis, built along +Y then
 *  positioned/rotated by the caller via lookAt-style quaternion. */
function piston(len: number, r: number, name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const barrel = mesh(new THREE.CylinderGeometry(r, r * 1.08, len * 0.55, 20), STEEL_DARK, `${name}-barrel`, [0, -len * 0.22, 0]);
  g.add(barrel);
  const rod = mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, len * 0.55, 16), STEEL, `${name}-rod`, [0, len * 0.28, 0]);
  g.add(rod);
  const eyeTop = mesh(ellipsoid(r * 0.9, r * 0.7, r * 0.9), STEEL, `${name}-eye-top`, [0, len * 0.5, 0]);
  g.add(eyeTop);
  const eyeBot = mesh(ellipsoid(r * 0.9, r * 0.7, r * 0.9), STEEL, `${name}-eye-bot`, [0, -len * 0.5, 0]);
  g.add(eyeBot);
  return g;
}

function placePiston(g: THREE.Group, from: [number, number, number], to: [number, number, number]) {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  g.position.copy(mid);
  const dir = b.clone().sub(a).normalize();
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
}

/** Glowing actuator coil wrapped around a joint axis. */
function actuatorCoil(r: number, name: string, pos: [number, number, number], axis: 'x' | 'y' = 'x'): THREE.Mesh {
  const coil = mesh(new THREE.TorusGeometry(r, 0.008, 10, 36), GOLD, name, pos);
  if (axis === 'x') coil.rotation.y = Math.PI / 2;
  return coil;
}

/** Exoskeleton: load-bearing steel frame + hydraulic pistons + actuator
 *  motors + sensor nodes. Attached per-section; toggled as one system. */
function buildExoskeleton(): { perSection: Map<SuitSectionId, THREE.Group> } {
  const perSection = new Map<SuitSectionId, THREE.Group>();
  const mk = (id: SuitSectionId) => { const g = new THREE.Group(); g.name = `system-exoskeleton-${id}`; perSection.set(id, g); return g; };

  // Torso: spine load column (seen through back), chest cross-brace,
  // waist 360° hub ring, side lift actuators hip↔ribcage
  const torso = mk('torso');
  const spine = mesh(new THREE.CylinderGeometry(0.030, 0.034, 0.72, 20), STEEL_DARK, 'exo-spine-column', [0, 1.28, -0.150]);
  torso.add(spine);
  for (let i = 0; i < 5; i++) {
    torso.add(mesh(new THREE.TorusGeometry(0.042, 0.010, 10, 28), STEEL, `exo-spine-ring-${i + 1}`, [0, 1.00 + i * 0.14, -0.150]));
  }
  torso.children.forEach((c) => { if (c instanceof THREE.Mesh && c.name.startsWith('exo-spine-ring')) c.rotation.x = Math.PI / 2; });
  const brace = mesh(ellipsoid(0.200, 0.028, 0.045), STEEL_DARK, 'exo-chest-brace', [0, 1.470, -0.140]);
  torso.add(brace);
  const waistHub = mesh(new THREE.CylinderGeometry(0.150, 0.150, 0.045, 40), STEEL_DARK, 'exo-waist-hub', [0, 1.045, 0]);
  torso.add(waistHub);
  const waistRing = mesh(new THREE.TorusGeometry(0.150, 0.009, 10, 48), GOLD, 'exo-waist-ring', [0, 1.045, 0]);
  waistRing.rotation.x = Math.PI / 2;
  torso.add(waistRing);
  for (const s of [-1, 1]) {
    const lift = piston(0.30, 0.020, `exo-lift-piston-${s < 0 ? 'left' : 'right'}`);
    placePiston(lift, [s * 0.150, 0.950, -0.060], [s * 0.190, 1.240, -0.090]);
    torso.add(lift);
    torso.add(actuatorCoil(0.045, `exo-hip-motor-${s < 0 ? 'left' : 'right'}`, [s * 0.165, 0.965, 0]));
  }

  // Arms: upper-arm hydraulic along bicep, elbow piston, forearm piston,
  // 360° shoulder servo motor with gold coil, wrist motor, sensor nodes
  for (const [side, tag] of [[-1, 'left'], [1, 'right']] as const) {
    const arm = mk(`arm-${tag}` as SuitSectionId);
    const ax = (y: number) => (0.375 + Math.max(0, 1.50 - y) * 0.045) * side;
    const shoulderMotor = mesh(new THREE.CylinderGeometry(0.050, 0.050, 0.040, 28), STEEL_DARK, `exo-shoulder-motor-${tag}`, [ax(1.50) + 0.075 * side, 1.500, 0]);
    shoulderMotor.rotation.z = Math.PI / 2;
    arm.add(shoulderMotor);
    arm.add(actuatorCoil(0.044, `exo-shoulder-coil-${tag}`, [ax(1.50) + 0.082 * side, 1.500, 0]));
    const bicepPiston = piston(0.26, 0.018, `exo-bicep-piston-${tag}`);
    placePiston(bicepPiston, [ax(1.42) - 0.030 * side, 1.42, -0.070], [ax(1.18) - 0.028 * side, 1.18, -0.062]);
    arm.add(bicepPiston);
    const elbowMotor = mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.034, 24), STEEL_DARK, `exo-elbow-motor-${tag}`, [ax(1.12) + 0.055 * side, 1.120, 0]);
    elbowMotor.rotation.z = Math.PI / 2;
    arm.add(elbowMotor);
    const forePiston = piston(0.28, 0.017, `exo-forearm-piston-${tag}`);
    placePiston(forePiston, [ax(1.08) - 0.026 * side, 1.08, -0.058], [ax(0.82) - 0.024 * side, 0.82, -0.052]);
    arm.add(forePiston);
    const wristMotor = mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.028, 24), STEEL_DARK, `exo-wrist-motor-${tag}`, [ax(0.695) + 0.045 * side, 0.695, 0.008 + Math.max(0, 1.12 - 0.695) * 0.10]);
    wristMotor.rotation.z = Math.PI / 2;
    arm.add(wristMotor);
    // Pressure/kinetic sensor nodes (gold dots) at muscle groups
    for (const [sy, sz] of [[1.30, 0.075], [0.95, 0.060]] as const) {
      const node = mesh(ellipsoid(0.012, 0.012, 0.008), GOLD, `exo-sensor-${tag}-${sy}`, [ax(sy), sy, sz]);
      arm.add(node);
    }
  }

  // Legs: thigh + shin hydraulics, knee motor, ground-load ankle actuator,
  // heel-to-toe load strut (weight routed to the ground, not the pilot)
  for (const [side, tag] of [[-1, 'left'], [1, 'right']] as const) {
    const leg = mk(`leg-${tag}` as SuitSectionId);
    const lx = (y: number) => (0.165 + Math.max(0, 0.93 - y) * 0.02) * side;
    const thighPiston = piston(0.34, 0.021, `exo-thigh-piston-${tag}`);
    placePiston(thighPiston, [lx(0.88) - 0.035 * side, 0.88, -0.085], [lx(0.56) - 0.028 * side, 0.56, -0.070]);
    leg.add(thighPiston);
    const kneeMotor = mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.036, 28), STEEL_DARK, `exo-knee-motor-${tag}`, [lx(0.515) + 0.062 * side, 0.515, 0]);
    kneeMotor.rotation.z = Math.PI / 2;
    leg.add(kneeMotor);
    leg.add(actuatorCoil(0.040, `exo-knee-coil-${tag}`, [lx(0.515) + 0.064 * side, 0.515, 0]));
    const shinPiston = piston(0.30, 0.018, `exo-shin-piston-${tag}`);
    placePiston(shinPiston, [lx(0.48) - 0.030 * side, 0.48, -0.080], [lx(0.18) - 0.026 * side, 0.18, -0.060]);
    leg.add(shinPiston);
    const ankleStrut = piston(0.16, 0.015, `exo-ankle-load-strut-${tag}`);
    placePiston(ankleStrut, [lx(0.20), 0.20, -0.045], [lx(0.055), 0.055, -0.070]);
    leg.add(ankleStrut);
    for (const [sy, sz] of [[0.75, 0.085], [0.35, 0.065]] as const) {
      const node = mesh(ellipsoid(0.012, 0.012, 0.008), GOLD, `exo-sensor-${tag}-${sy}`, [lx(sy), sy, sz]);
      leg.add(node);
    }
  }

  // Head: articulated neck hub (multi-axis) + optic sensor nodes
  const head = mk('head');
  const neckHub = mesh(new THREE.CylinderGeometry(0.078, 0.082, 0.040, 32), STEEL_DARK, 'exo-neck-hub', [0, 1.548, 0]);
  head.add(neckHub);
  const neckRing = mesh(new THREE.TorusGeometry(0.080, 0.008, 10, 36), GOLD, 'exo-neck-ring', [0, 1.548, 0]);
  neckRing.rotation.x = Math.PI / 2;
  head.add(neckRing);
  for (const s of [-1, 1]) {
    const optic = mesh(ellipsoid(0.010, 0.010, 0.007), GOLD, s < 0 ? 'exo-optic-node-left' : 'exo-optic-node-right', [s * 0.105, 1.790, 0.095]);
    head.add(optic);
  }
  return { perSection };
}

/** Flight: boot repulsor nozzles + thrust glow cones, palm stabilizer glow,
 *  articulated air flaps (back, calves, shoulders), gold-titanium skin tint
 *  patches on leading edges. */
function buildFlight(): { perSection: Map<SuitSectionId, THREE.Group>; thrustMeshes: THREE.Mesh[]; flapMeshes: THREE.Mesh[] } {
  const perSection = new Map<SuitSectionId, THREE.Group>();
  const thrustMeshes: THREE.Mesh[] = [];
  const flapMeshes: THREE.Mesh[] = [];
  const mk = (id: SuitSectionId) => { const g = new THREE.Group(); g.name = `system-flight-${id}`; perSection.set(id, g); return g; };

  const torso = mk('torso');
  // Back air flaps: two articulated panels off the shoulder blades + spine flap
  for (const s of [-1, 1]) {
    const flap = mesh(ellipsoid(0.085, 0.160, 0.012), MID, s < 0 ? 'flight-back-flap-left' : 'flight-back-flap-right', [s * 0.150, 1.480, -0.210]);
    flap.rotation.x = -0.30;
    flap.rotation.z = -s * 0.18;
    torso.add(flap);
    const hinge = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.150, 16), STEEL_DARK, s < 0 ? 'flight-back-flap-hinge-left' : 'flight-back-flap-hinge-right', [s * 0.150, 1.580, -0.185]);
    hinge.rotation.z = Math.PI / 2;
    torso.add(hinge);
    const tip = mesh(ellipsoid(0.040, 0.030, 0.008), GOLD, s < 0 ? 'flight-back-flap-tip-left' : 'flight-back-flap-tip-right', [s * 0.185, 1.345, -0.245]);
    tip.rotation.x = -0.30;
    torso.add(tip);
    flapMeshes.push(flap, tip);
  }
  const spineFlap = mesh(ellipsoid(0.035, 0.140, 0.010), MID, 'flight-spine-flap', [0, 1.320, -0.205]);
  spineFlap.rotation.x = -0.35;
  torso.add(spineFlap);
  flapMeshes.push(spineFlap);

  for (const [side, tag] of [[-1, 'left'], [1, 'right']] as const) {
    const arm = mk(`arm-${tag}` as SuitSectionId);
    const ax = (y: number) => (0.375 + Math.max(0, 1.50 - y) * 0.045) * side;
    // Shoulder air brake flap behind the pauldron
    const brake = mesh(ellipsoid(0.020, 0.090, 0.110), MID, `flight-shoulder-brake-${tag}`, [ax(1.50) + 0.040 * side, 1.540, -0.130]);
    brake.rotation.x = -0.45;
    arm.add(brake);
    flapMeshes.push(brake);
    // Palm repulsor stabilizer glow (in the palm, secondary steering)
    const wristZ = 0.008 + Math.max(0, 1.12 - 0.615) * 0.10;
    const palmGlow = mesh(ellipsoid(0.026, 0.026, 0.010), GLOW, `flight-palm-stabilizer-${tag}`, [ax(0.615), 0.600, wristZ + 0.048]);
    (palmGlow.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#9fdcff');
    (palmGlow.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.8;
    arm.add(palmGlow);
    thrustMeshes.push(palmGlow);
  }

  for (const [side, tag] of [[-1, 'left'], [1, 'right']] as const) {
    const leg = mk(`leg-${tag}` as SuitSectionId);
    const lx = (y: number) => (0.165 + Math.max(0, 0.93 - y) * 0.02) * side;
    // Boot repulsor: nozzle ring under the heel + glow disc + thrust cone
    const nozzle = mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.035, 32), STEEL_DARK, `flight-boot-nozzle-${tag}`, [lx(0.055), 0.030, -0.020]);
    leg.add(nozzle);
    const glowDisc = mesh(ellipsoid(0.038, 0.010, 0.038), GLOW, `flight-boot-glow-${tag}`, [lx(0.055), 0.014, -0.020]);
    (glowDisc.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#cfeeff');
    (glowDisc.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.6;
    leg.add(glowDisc);
    thrustMeshes.push(glowDisc);
    const cone = mesh(new THREE.ConeGeometry(0.032, 0.140, 24), new THREE.Color('#7fd4ff'), `flight-thrust-cone-${tag}`, [lx(0.055), -0.060, -0.020]);
    cone.rotation.x = Math.PI;
    (cone.material as THREE.MeshStandardMaterial).transparent = true;
    (cone.material as THREE.MeshStandardMaterial).opacity = 0.35;
    (cone.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#7fd4ff');
    (cone.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2;
    leg.add(cone);
    thrustMeshes.push(cone);
    // Calf air flap behind the shin
    const calfFlap = mesh(ellipsoid(0.055, 0.130, 0.010), MID, `flight-calf-flap-${tag}`, [lx(0.32), 0.320, -0.105]);
    calfFlap.rotation.x = -0.25;
    leg.add(calfFlap);
    flapMeshes.push(calfFlap);
    // Gold-titanium anti-icing leading-edge strip on the shin guard
    const antiIce = mesh(ellipsoid(0.030, 0.130, 0.010), GOLD, `flight-anti-ice-${tag}`, [lx(0.30) + 0.035 * side, 0.300, 0.055]);
    antiIce.rotation.z = -0.05 * side;
    leg.add(antiIce);
  }
  return { perSection, thrustMeshes, flapMeshes };
}

/** Life support: hermetic seal rings at neck/waist/shoulders/hips/wrists,
 *  gel-liner collar padding, chest O2 scrubber unit, helmet reserve cell +
 *  optic feed cable to the reactor (auxiliary emergency power). */
function buildLifeSupport(): { perSection: Map<SuitSectionId, THREE.Group> } {
  const perSection = new Map<SuitSectionId, THREE.Group>();
  const mk = (id: SuitSectionId) => { const g = new THREE.Group(); g.name = `system-lifesupport-${id}`; perSection.set(id, g); return g; };

  const torso = mk('torso');
  // Hermetic waist seal + gel collar pads around the spine column
  const waistSeal = mesh(new THREE.TorusGeometry(0.152, 0.009, 12, 48), SEAL, 'life-waist-seal', [0, 1.045, 0]);
  waistSeal.rotation.x = Math.PI / 2;
  torso.add(waistSeal);
  for (let i = 0; i < 4; i++) {
    const pad = mesh(ellipsoid(0.040, 0.055, 0.022), SEAL, `life-gel-pad-${i + 1}`, [(i - 1.5) * 0.075, 1.240, -0.155]);
    pad.rotation.x = -0.15;
    torso.add(pad);
  }
  // O2 scrubber / pressure unit on the lower back with status lights
  const scrubber = mesh(ellipsoid(0.110, 0.085, 0.040), STEEL_DARK, 'life-o2-scrubber', [0, 1.120, -0.165]);
  torso.add(scrubber);
  for (let i = 0; i < 3; i++) {
    const lamp = mesh(ellipsoid(0.010, 0.010, 0.006), GOLD, `life-scrubber-lamp-${i + 1}`, [(i - 1) * 0.045, 1.150, -0.202]);
    (lamp.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#ffb84d');
    (lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6;
    torso.add(lamp);
  }
  // Auxiliary reserve cell low on the chest (under the reactor line)
  const reserveCell = mesh(ellipsoid(0.055, 0.035, 0.022), GOLD, 'life-reserve-cell', [0, 1.335, 0.150]);
  (reserveCell.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#ff9d2e');
  (reserveCell.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.7;
  (reserveCell.material as THREE.MeshStandardMaterial).metalness = 0.6;
  torso.add(reserveCell);
  const reserveLabel = mesh(ellipsoid(0.038, 0.012, 0.006), JOINT_C, 'life-reserve-label', [0, 1.335, 0.170]);
  torso.add(reserveLabel);

  const head = mk('head');
  // Neck hermetic seal + gel collar + reserve optic feed cable loop
  const neckSeal = mesh(new THREE.TorusGeometry(0.108, 0.013, 12, 40), SEAL, 'life-neck-seal', [0, 1.556, 0]);
  neckSeal.rotation.x = Math.PI / 2;
  head.add(neckSeal);
  const collar = mesh(new THREE.CylinderGeometry(0.105, 0.120, 0.055, 40), SEAL, 'life-gel-collar', [0, 1.575, 0]);
  head.add(collar);
  const cablePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const a = Math.PI * (0.15 + t * 0.7);
    cablePts.push(new THREE.Vector3(Math.cos(a) * 0.118, 1.620 - t * 0.055, Math.sin(a) * 0.118 - 0.010));
  }
  const cable = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts), 32, 0.007, 8), STEEL_DARK, 'life-optic-feed-cable');
  head.add(cable);
  const helmetCell = mesh(ellipsoid(0.018, 0.026, 0.012), GOLD, 'life-helmet-reserve-cell', [0.112, 1.640, 0.055]);
  (helmetCell.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#ff9d2e');
  (helmetCell.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.9;
  head.add(helmetCell);

  for (const [side, tag] of [[-1, 'left'], [1, 'right']] as const) {
    const arm = mk(`arm-${tag}` as SuitSectionId);
    const ax = (y: number) => (0.375 + Math.max(0, 1.50 - y) * 0.045) * side;
    const shoulderSeal = mesh(new THREE.TorusGeometry(0.082, 0.011, 10, 36), SEAL, `life-shoulder-seal-${tag}`, [ax(1.462), 1.462, 0]);
    shoulderSeal.rotation.x = Math.PI / 2;
    arm.add(shoulderSeal);
    const wristSeal = mesh(new THREE.TorusGeometry(0.052, 0.009, 10, 32), SEAL, `life-wrist-seal-${tag}`, [ax(0.700), 0.700, 0.008 + Math.max(0, 1.12 - 0.700) * 0.10]);
    wristSeal.rotation.x = Math.PI / 2;
    arm.add(wristSeal);
  }
  for (const [side, tag] of [[-1, 'left'], [1, 'right']] as const) {
    const leg = mk(`leg-${tag}` as SuitSectionId);
    const lx = (y: number) => (0.165 + Math.max(0, 0.93 - y) * 0.02) * side;
    const hipSeal = mesh(new THREE.TorusGeometry(0.095, 0.008, 10, 36), SEAL, `life-hip-seal-${tag}`, [lx(0.905), 0.905, 0]);
    hipSeal.rotation.x = Math.PI / 2;
    leg.add(hipSeal);
    const ankleSeal = mesh(new THREE.TorusGeometry(0.055, 0.009, 10, 32), SEAL, `life-ankle-seal-${tag}`, [lx(0.130), 0.130, 0.008]);
    ankleSeal.rotation.x = Math.PI / 2;
    leg.add(ankleSeal);
  }
  return { perSection };
}

export interface SuitBuild {
  group: THREE.Group;
  sections: Map<SuitSectionId, THREE.Group>;
  meshes: THREE.Mesh[];
  systems: Map<SuitSystemId, THREE.Group[]>;
  thrustMeshes: THREE.Mesh[];
  flapMeshes: THREE.Mesh[];
}

/** Build the full suit. Section groups are direct children of the root
 *  group named by section id, so explode/isolation moves whole groups. */
export function buildSuit(): SuitBuild {
  const root = new THREE.Group();
  root.name = 'powered-armor-suit';
  const sections = new Map<SuitSectionId, THREE.Group>();
  const add = (grp: THREE.Group, id: SuitSectionId) => {
    sections.set(id, grp);
    root.add(grp);
  };
  add(buildHead(), 'head');
  add(buildReactor(), 'reactor');
  add(buildTorso(), 'torso');
  add(buildArm(-1, 'left'), 'arm-left');
  add(buildArm(1, 'right'), 'arm-right');
  add(buildLeg(-1, 'left'), 'leg-left');
  add(buildLeg(1, 'right'), 'leg-right');
  // Attach the toggleable systems into their section groups
  const systems = new Map<SuitSystemId, THREE.Group[]>();
  const attach = (id: SuitSystemId, perSection: Map<SuitSectionId, THREE.Group>) => {
    const groups: THREE.Group[] = [];
    perSection.forEach((grp, sectionId) => {
      const parent = sections.get(sectionId);
      if (parent) { parent.add(grp); groups.push(grp); }
    });
    systems.set(id, groups);
  };
  attach('exoskeleton', buildExoskeleton().perSection);
  const flight = buildFlight();
  attach('flight', flight.perSection);
  attach('lifesupport', buildLifeSupport().perSection);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  return { group: root, sections, meshes, systems, thrustMeshes: flight.thrustMeshes, flapMeshes: flight.flapMeshes };
}

/** Explode offsets per section: move each section group outward from the
 *  suit centroid (0, 0.95, 0) along its direction, scaled by t (0..1). */
export function sectionExplodeOffset(id: SuitSectionId, t: number): [number, number, number] {
  const dirs: Record<SuitSectionId, [number, number, number]> = {
    head: [0, 1, 0],
    reactor: [0, 0.05, 1],
    torso: [0, 0, 0],
    'arm-left': [-1, 0.25, 0],
    'arm-right': [1, 0.25, 0],
    'leg-left': [-0.55, -0.75, 0],
    'leg-right': [0.55, -0.75, 0],
  };
  const d = dirs[id];
  const len = Math.hypot(...d) || 1;
  const dist = id === 'reactor' ? 0.38 : id === 'head' ? 0.30 : 0.34;
  return [d[0] / len * dist * t, d[1] / len * dist * t, d[2] / len * dist * t];
}

export function disposeSuit(build: SuitBuild) {
  build.meshes.forEach((m) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
}
