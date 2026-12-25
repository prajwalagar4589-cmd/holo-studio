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
  // Forehead plate + brow bar + chin vent slits (blueprint face detailing)
  const forehead = mesh(ellipsoid(0.082, 0.045, 0.035), LIGHT, 'head-forehead', [0, 1.820, 0.105]);
  g.add(forehead);
  const brow = mesh(new THREE.BoxGeometry(0.16, 0.020, 0.035), JOINT_C, 'head-brow', [0, 1.775, 0.140]);
  brow.rotation.x = -0.18;
  g.add(brow);
  const jaw = mesh(ellipsoid(0.088, 0.058, 0.078), LIGHT, 'head-jaw', [0, 1.602, 0.052]);
  g.add(jaw);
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
    const eye = mesh(ellipsoid(0.032, 0.011, 0.009), GLOW, s < 0 ? 'head-eye-left' : 'head-eye-right', [s * 0.052, 1.745, 0.163]);
    (eye.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#bfeaff');
    (eye.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.2;
    g.add(eye);
  }
  const crest = mesh(ellipsoid(0.016, 0.045, 0.14), TRIM, 'head-crest', [0, 1.90, -0.02]);
  g.add(crest);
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
    const pec = mesh(ellipsoid(0.115, 0.082, 0.045), LIGHT, s < 0 ? 'torso-pec-left' : 'torso-pec-right', [s * 0.135, 1.515, 0.135]);
    g.add(pec);
    const abPlate = mesh(ellipsoid(0.085, 0.20, 0.03), LIGHT, s < 0 ? 'torso-ab-left' : 'torso-ab-right', [s * 0.068, 1.21, 0.115]);
    g.add(abPlate);
  }
  const corePlate = mesh(ellipsoid(0.10, 0.115, 0.032), MID, 'torso-core-plate', [0, 1.395, 0.155]);
  g.add(corePlate);
  const cod = mesh(ellipsoid(0.072, 0.10, 0.045), LIGHT, 'torso-codpiece', [0, 0.925, 0.095]);
  g.add(cod);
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
  const gauntlet = mesh(ellipsoid(0.058, 0.160, 0.030), MID, `arm-${tag}-gauntlet`, [armX(0.900) + 0.010 * side, 0.900, 0.022]);
  g.add(gauntlet);
  const gauntletSeam = mesh(seamRing(0.072, 0.066, 0.815, armX(0.815)), SEAM, `arm-${tag}-gauntlet-seam`);
  g.add(gauntletSeam);
  const wristX = armX(0.615);
  // Tapered fist: narrower than the limb loft end, fingers block below
  const hand = mesh(ellipsoid(0.047, 0.085, 0.055), MID, `arm-${tag}-hand`, [wristX, 0.615, 0.008]);
  hand.rotation.z = 0.08 * side;
  g.add(hand);
  const knuckles = mesh(ellipsoid(0.042, 0.030, 0.030), LIGHT, `arm-${tag}-knuckles`, [wristX, 0.548, 0.030]);
  g.add(knuckles);
  const repulsor = mesh(ellipsoid(0.030, 0.030, 0.014), GLOW, `arm-${tag}-repulsor`, [wristX, 0.592, 0.058]);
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
  const kneeGuard = mesh(ellipsoid(0.060, 0.085, 0.024), LIGHT, `leg-${tag}-knee-guard`, [legX(0.50), 0.50, 0.046]);
  g.add(kneeGuard);
  const shinGuard = mesh(ellipsoid(0.058, 0.150, 0.022), MID, `leg-${tag}-shin-guard`, [legX(0.30), 0.30, 0.042]);
  g.add(shinGuard);
  const footX = legX(0.055);
  // Longer, lower boot with a tapered toe cap (same tone = one boot read)
  const foot = mesh(ellipsoid(0.062, 0.038, 0.145), MID, `leg-${tag}-foot`, [footX, 0.050, 0.065]);
  g.add(foot);
  const toe = mesh(ellipsoid(0.056, 0.032, 0.060), MID, `leg-${tag}-toe`, [footX, 0.050, 0.180]);
  g.add(toe);
  return g;
}

export interface SuitBuild {
  group: THREE.Group;
  sections: Map<SuitSectionId, THREE.Group>;
  meshes: THREE.Mesh[];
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
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o); });
  return { group: root, sections, meshes };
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
