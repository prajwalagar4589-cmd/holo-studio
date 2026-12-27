// Wireframe vehicle scenes (hypercar, Kestrel, F-22 Raptor).
//
// Built from the same box/cylinder part model as the pen and the studio
// flat, so every panel stays selectable, editable, colourable and
// exportable (JSON / GLB / OBJ / STL). Parts carry `wireframe: true`: the
// renderer draws them as dark line models over a faint solid fill, like a
// CAD wireframe — see PartMesh in src/main.tsx.
//
// Orientation convention (all three vehicles):
//   nose/front toward -Z, tail toward +Z, wings span X, Y up.
// Dimensions are representative metres (stylised, not engineering data):
//   hypercar ~4.6 m long, F-22 ~15.2 m long / 13.6 m span (scaled x0.4 here
//   so aircraft and car share one stage), Kestrel is an original light
//   jet/sport aircraft design of our own.

const AXIS = (() => {
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const norm = a => {
    const m = Math.hypot(...a) || 1;
    return a.map(v => v / m);
  };
  const len = a => Math.hypot(...a);
  return { X, Y, Z, sub, cross, norm, len };
})();

// Build a tapered, rotated panel between two endpoints.
// `from`/`to` are centres of the panel ends; `width` spans the panel
// sideways (X for longitudinal panels), `thick` its thickness.
function panelBetween(P, { id, from, to, width, thick, color, label, side = AXIS.X }) {
  const d = AXIS.sub(to, from);
  const length = AXIS.len(d);
  const dir = AXIS.norm(d);
  const sideV = AXIS.norm(side);
  const upV = AXIS.norm(AXIS.cross(sideV, dir));
  // Re-orthogonalise side so the box faces stay clean.
  const side2 = AXIS.norm(AXIS.cross(dir, upV));
  const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  // Rotation from basis vectors (columns = local X,Y,Z axes in world space).
  // three.js Euler XYZ is used by the renderer; instead of decomposing, we
  // store the matrix as a quaternion-free approximation: scenes here only
  // need yaw/pitch combinations, which the callers keep simple.
  const yaw = Math.atan2(-d[0], -d[2]); // rotation about Y (sign per three.js)
  const pitch = Math.asin(Math.max(-1, Math.min(1, dir[1])));
  void upV; void side2;
  P.push({
    id, shape: 'box',
    size: [width, thick, length],
    position: mid,
    rotation: [pitch, yaw, 0],
    color, label, wireframe: true,
  });
}

function wheel(P, id, x, y, z, r, w, color, label) {
  P.push({
    id, shape: 'cylinder',
    size: [r * 2, w, r * 2],
    position: [x, y, z],
    rotation: [0, 0, Math.PI / 2],
    color, label, wireframe: true,
  });
}

// ---------------------------------------------------------------- hypercar
export function hypercar() {
  const P = [];
  const C = '#e4572e';       // foundry orange body wireframe
  const D = '#2b2b2e';       // carbon dark
  const G = '#c9a227';       // gold trim
  const GLASS = '#7fb3c8';

  // Low wide nose, mid body, tapered tail deck (front = -Z).
  panelBetween(P, { id: 'hc-nose', from: [0, 0.52, -2.3], to: [0, 0.72, -1.15], width: 1.78, thick: 0.3, color: C, label: 'Hypercar nose deck' });
  panelBetween(P, { id: 'hc-front-fender-l', from: [-0.82, 0.62, -2.05], to: [-0.88, 0.78, -1.0], width: 0.34, thick: 0.22, color: C, label: 'Front fender L' });
  panelBetween(P, { id: 'hc-front-fender-r', from: [0.82, 0.62, -2.05], to: [0.88, 0.78, -1.0], width: 0.34, thick: 0.22, color: C, label: 'Front fender R' });
  panelBetween(P, { id: 'hc-cabin-floor', from: [0, 0.66, -1.1], to: [0, 0.78, 0.85], width: 1.7, thick: 0.34, color: C, label: 'Monocoque tub' });
  panelBetween(P, { id: 'hc-roof', from: [0, 1.32, -0.55], to: [0, 1.2, 0.45], width: 1.06, thick: 0.08, color: C, label: 'Roof panel' });
  // Canopy glass wrapping the cabin front and sides.
  panelBetween(P, { id: 'hc-windshield', from: [0, 1.28, -1.05], to: [0, 1.34, -0.5], width: 1.2, thick: 0.05, color: GLASS, label: 'Windshield' });
  panelBetween(P, { id: 'hc-canopy-l', from: [-0.62, 1.12, -0.85], to: [-0.6, 1.08, 0.35], width: 0.06, thick: 0.42, color: GLASS, label: 'Canopy glass L' });
  panelBetween(P, { id: 'hc-canopy-r', from: [0.62, 1.12, -0.85], to: [0.6, 1.08, 0.35], width: 0.06, thick: 0.42, color: GLASS, label: 'Canopy glass R' });
  panelBetween(P, { id: 'hc-engine-deck', from: [0, 1.05, 0.5], to: [0, 0.92, 1.9], width: 1.5, thick: 0.22, color: C, label: 'Engine deck' });
  panelBetween(P, { id: 'hc-rear-fender-l', from: [-0.88, 0.8, 0.7], to: [-0.9, 0.88, 2.0], width: 0.36, thick: 0.3, color: C, label: 'Rear fender L' });
  panelBetween(P, { id: 'hc-rear-fender-r', from: [0.88, 0.8, 0.7], to: [0.9, 0.88, 2.0], width: 0.36, thick: 0.3, color: C, label: 'Rear fender R' });
  panelBetween(P, { id: 'hc-diffuser', from: [0, 0.42, 1.85], to: [0, 0.3, 2.45], width: 1.55, thick: 0.08, color: D, label: 'Rear diffuser' });
  panelBetween(P, { id: 'hc-splitter', from: [0, 0.24, -2.32], to: [0, 0.18, -1.7], width: 1.85, thick: 0.06, color: D, label: 'Front splitter' });

  // Gullwing/butterfly door outlines hinted as raised side panels.
  panelBetween(P, { id: 'hc-door-l', from: [-0.94, 0.95, -0.35], to: [-0.92, 1.02, 0.55], width: 0.05, thick: 0.5, color: G, label: 'Door panel L' });
  panelBetween(P, { id: 'hc-door-r', from: [0.94, 0.95, -0.35], to: [0.92, 1.02, 0.55], width: 0.05, thick: 0.5, color: G, label: 'Door panel R' });

  // Rear wing on swan-neck pylons + endplates.
  P.push({ id: 'hc-wing-pylon-l', shape: 'box', size: [0.06, 0.5, 0.28], position: [-0.42, 1.32, 2.18], color: D, label: 'Wing pylon L', wireframe: true });
  P.push({ id: 'hc-wing-pylon-r', shape: 'box', size: [0.06, 0.5, 0.28], position: [0.42, 1.32, 2.18], color: D, label: 'Wing pylon R', wireframe: true });
  panelBetween(P, { id: 'hc-rear-wing', from: [0, 1.62, 2.32], to: [0, 1.68, 2.52], width: 1.9, thick: 0.05, color: C, label: 'Rear wing' });
  P.push({ id: 'hc-endplate-l', shape: 'box', size: [0.04, 0.34, 0.5], position: [-0.97, 1.58, 2.36], color: D, label: 'Wing endplate L', wireframe: true });
  P.push({ id: 'hc-endplate-r', shape: 'box', size: [0.04, 0.34, 0.5], position: [0.97, 1.58, 2.36], color: D, label: 'Wing endplate R', wireframe: true });

  // Shark-fin spine, roof scoop, mirrors, lights, exhausts.
  panelBetween(P, { id: 'hc-shark-fin', from: [0, 1.16, 0.4], to: [0, 1.34, 1.7], width: 0.04, thick: 0.3, color: G, label: 'Shark-fin spine' });
  P.push({ id: 'hc-roof-scoop', shape: 'box', size: [0.34, 0.14, 0.55], position: [0, 1.42, -0.05], color: D, label: 'Roof air scoop', wireframe: true });
  P.push({ id: 'hc-mirror-l', shape: 'box', size: [0.22, 0.1, 0.14], position: [-1.08, 1.18, -0.72], color: D, label: 'Mirror L', wireframe: true });
  P.push({ id: 'hc-mirror-r', shape: 'box', size: [0.22, 0.1, 0.14], position: [1.08, 1.18, -0.72], color: D, label: 'Mirror R', wireframe: true });
  [-0.55, 0.55].forEach((x, i) => P.push({
    id: `hc-headlight-${i}`, shape: 'box', size: [0.42, 0.09, 0.05],
    position: [x, 0.66, -2.27], rotation: [0.25, 0, 0], color: '#f5e6b8', label: `Headlight ${i + 1}`, emissive: true, wireframe: true,
  }));
  [-0.6, 0.6].forEach((x, i) => P.push({
    id: `hc-taillight-${i}`, shape: 'box', size: [0.5, 0.08, 0.05],
    position: [x, 0.98, 2.28], color: '#c42b1c', label: `Tail light ${i + 1}`, emissive: true, wireframe: true,
  }));
  [-0.28, 0.28].forEach((x, i) => P.push({
    id: `hc-exhaust-${i}`, shape: 'cylinder', size: [0.13, 0.3, 0.13],
    position: [x, 0.82, 2.32], rotation: [Math.PI / 2, 0, 0], color: '#8f979e', label: `Exhaust ${i + 1}`, metalness: 0.9, roughness: 0.3, wireframe: true,
  }));

  // Wheels + gold rims.
  const wr = 0.36;
  [[-0.92, -1.55], [0.92, -1.55], [-0.94, 1.5], [0.94, 1.5]].forEach(([x, z], i) => {
    wheel(P, `hc-wheel-${i}`, x, wr, z, i < 2 ? 0.34 : 0.37, 0.3, D, `Wheel ${i + 1}`);
    wheel(P, `hc-rim-${i}`, x * 1.02, wr, z, i < 2 ? 0.19 : 0.21, 0.32, G, `Rim ${i + 1}`);
  });
  return P;
}

// ------------------------------------------------------------------ Kestrel
// Original light jet / sport aircraft (our own design): sleek fuselage,
// bubble canopy, mid-set swept wings, V-tail, single rear exhaust.
export function kestrel() {
  const P = [];
  const C = '#38618c'; // steel blue
  const D = '#2b2b2e';
  const G = '#c9a227';
  const GLASS = '#9fd4e8';

  panelBetween(P, { id: 'ks-nose', from: [0, 1.05, -3.1], to: [0, 1.3, -1.3], width: 0.62, thick: 0.55, color: C, label: 'Kestrel nose' });
  panelBetween(P, { id: 'ks-cabin', from: [0, 1.3, -1.3], to: [0, 1.38, 0.7], width: 0.95, thick: 0.85, color: C, label: 'Kestrel cabin fuselage' });
  panelBetween(P, { id: 'ks-tailcone', from: [0, 1.38, 0.7], to: [0, 1.3, 2.9], width: 0.6, thick: 0.55, color: C, label: 'Tail cone' });
  // Bubble canopy.
  panelBetween(P, { id: 'ks-canopy', from: [0, 1.78, -1.5], to: [0, 1.86, -0.1], width: 0.72, thick: 0.1, color: GLASS, label: 'Bubble canopy' });
  P.push({ id: 'ks-canopy-frame', shape: 'box', size: [0.08, 0.3, 1.3], position: [0, 1.72, -0.8], color: D, label: 'Canopy frame spine', wireframe: true });
  // Intake cheeks + exhaust.
  [-0.52, 0.52].forEach((x, i) => P.push({
    id: `ks-intake-${i}`, shape: 'box', size: [0.16, 0.4, 0.9],
    position: [x, 1.15, 0.55], color: D, label: `Intake ${i + 1}`, wireframe: true,
  }));
  P.push({
    id: 'ks-exhaust', shape: 'cylinder', size: [0.34, 0.5, 0.34],
    position: [0, 1.3, 2.95], rotation: [Math.PI / 2, 0, 0], color: '#8f979e', label: 'Exhaust nozzle', metalness: 0.9, roughness: 0.3, wireframe: true,
  });
  // Swept mid wings (panelBetween with side = span direction).
  panelBetween(P, { id: 'ks-wing-l', from: [-0.3, 1.12, -0.5], to: [-3.25, 1.3, 0.35], width: 1.0, thick: 0.07, color: C, label: 'Wing L', side: AXIS.X });
  panelBetween(P, { id: 'ks-wing-r', from: [0.3, 1.12, -0.5], to: [3.25, 1.3, 0.35], width: 1.0, thick: 0.07, color: C, label: 'Wing R', side: AXIS.X });
  P.push({ id: 'ks-winglet-l', shape: 'box', size: [0.05, 0.42, 0.4], position: [-3.27, 1.48, 0.42], rotation: [0, -0.32, 0.18], color: G, label: 'Winglet L', wireframe: true });
  P.push({ id: 'ks-winglet-r', shape: 'box', size: [0.05, 0.42, 0.4], position: [3.27, 1.48, 0.42], rotation: [0, 0.32, -0.18], color: G, label: 'Winglet R', wireframe: true });
  // V-tail: two surfaces angled up/out from the tail cone.
  P.push({ id: 'ks-vtail-l', shape: 'box', size: [1.35, 0.06, 0.62], position: [-0.62, 1.78, 2.78], rotation: [0, 0.28, 0.62], color: C, label: 'V-tail L', wireframe: true });
  P.push({ id: 'ks-vtail-r', shape: 'box', size: [1.35, 0.06, 0.62], position: [0.62, 1.78, 2.78], rotation: [0, -0.28, -0.62], color: C, label: 'V-tail R', wireframe: true });
  // Belly fin + pitot.
  P.push({ id: 'ks-belly-fin', shape: 'box', size: [0.05, 0.5, 0.7], position: [0, 0.82, 2.3], color: C, label: 'Belly fin', wireframe: true });
  P.push({
    id: 'ks-pitot', shape: 'cylinder', size: [0.035, 0.55, 0.035],
    position: [0, 1.02, -3.35], rotation: [Math.PI / 2, 0, 0], color: D, label: 'Pitot tube', wireframe: true,
  });
  // Tricycle gear: nose wheel + two mains with struts.
  wheel(P, 'ks-nosewheel', 0, 0.24, -2.3, 0.24, 0.14, D, 'Nose wheel');
  P.push({ id: 'ks-nose-strut', shape: 'cylinder', size: [0.06, 0.6, 0.06], position: [0, 0.62, -2.3], color: '#8f979e', label: 'Nose gear strut', metalness: 0.85, roughness: 0.3, wireframe: true });
  [-0.75, 0.75].forEach((x, i) => {
    wheel(P, `ks-mainwheel-${i}`, x, 0.3, 0.95, 0.3, 0.18, D, `Main wheel ${i + 1}`);
    P.push({
      id: `ks-main-strut-${i}`, shape: 'cylinder', size: [0.07, 0.65, 0.07],
      position: [x * 0.9, 0.75, 0.95], rotation: [0, 0, x > 0 ? 0.22 : -0.22], color: '#8f979e', label: `Main gear strut ${i + 1}`, metalness: 0.85, roughness: 0.3, wireframe: true,
    });
  });
  // Nav lights: red left, green right, gold tail strobe.
  P.push({ id: 'ks-nav-l', shape: 'box', size: [0.09, 0.09, 0.16], position: [-3.27, 1.32, 0.4], color: '#c42b1c', label: 'Nav light L (red)', emissive: true, wireframe: true });
  P.push({ id: 'ks-nav-r', shape: 'box', size: [0.09, 0.09, 0.16], position: [3.27, 1.32, 0.4], color: '#2e9e57', label: 'Nav light R (green)', emissive: true, wireframe: true });
  return P;
}

// -------------------------------------------------------------------- F-22
// Stylised F-22 Raptor (publicly recognisable shape: chined nose, bubble
// canopy, trapezoidal wings, canted twin tails, twin engines). Scaled
// ~0.4 from real dimensions so it stages with the car; not engineering data.
export function f22() {
  const P = [];
  const C = '#5a6b7a'; // Raptor metallic grey-blue
  const D = '#23262b';
  const GLASS = '#d9a83c'; // amber-tinted canopy

  // Chined nose widening into the forebody.
  panelBetween(P, { id: 'f22-nose', from: [0, 1.15, -3.3], to: [0, 1.35, -1.6], width: 0.55, thick: 0.5, color: C, label: 'Raptor nose' });
  panelBetween(P, { id: 'f22-chine-l', from: [-0.18, 1.05, -3.1], to: [-0.85, 1.15, -1.4], width: 0.5, thick: 0.08, color: C, label: 'Chine L' });
  panelBetween(P, { id: 'f22-chine-r', from: [0.18, 1.05, -3.1], to: [0.85, 1.15, -1.4], width: 0.5, thick: 0.08, color: C, label: 'Chine R' });
  panelBetween(P, { id: 'f22-forebody', from: [0, 1.35, -1.6], to: [0, 1.45, 0.6], width: 1.7, thick: 0.75, color: C, label: 'Forebody / intakes' });
  panelBetween(P, { id: 'f22-midbody', from: [0, 1.45, 0.6], to: [0, 1.42, 2.2], width: 2.2, thick: 0.7, color: C, label: 'Midbody' });
  panelBetween(P, { id: 'f22-tail', from: [0, 1.42, 2.2], to: [0, 1.36, 3.35], width: 1.7, thick: 0.62, color: C, label: 'Tail section' });
  // Bubble canopy.
  panelBetween(P, { id: 'f22-canopy', from: [0, 1.92, -1.75], to: [0, 2.0, -0.55], width: 0.72, thick: 0.09, color: GLASS, label: 'Canopy' });
  P.push({ id: 'f22-canopy-rail-l', shape: 'box', size: [0.07, 0.16, 1.2], position: [-0.42, 1.82, -1.15], color: D, label: 'Canopy rail L', wireframe: true });
  P.push({ id: 'f22-canopy-rail-r', shape: 'box', size: [0.07, 0.16, 1.2], position: [0.42, 1.82, -1.15], color: D, label: 'Canopy rail R', wireframe: true });
  // Trapezoidal wings (wide root sweeping back to the tip).
  panelBetween(P, { id: 'f22-wing-l', from: [-0.7, 1.28, 0.15], to: [-2.85, 1.38, 2.15], width: 1.5, thick: 0.08, color: C, label: 'Wing L' });
  panelBetween(P, { id: 'f22-wing-r', from: [0.7, 1.28, 0.15], to: [2.85, 1.38, 2.15], width: 1.5, thick: 0.08, color: C, label: 'Wing R' });
  // All-moving horizontal stabilators.
  panelBetween(P, { id: 'f22-stab-l', from: [-0.55, 1.22, 2.85], to: [-1.65, 1.3, 3.55], width: 0.62, thick: 0.07, color: C, label: 'Stabilator L' });
  panelBetween(P, { id: 'f22-stab-r', from: [0.55, 1.22, 2.85], to: [1.65, 1.3, 3.55], width: 0.62, thick: 0.07, color: C, label: 'Stabilator R' });
  // Canted twin vertical tails.
  P.push({ id: 'f22-tail-l', shape: 'box', size: [0.08, 1.15, 0.85], position: [-0.95, 2.05, 2.75], rotation: [0, 0.12, 0.48], color: C, label: 'Vertical tail L (canted)', wireframe: true });
  P.push({ id: 'f22-tail-r', shape: 'box', size: [0.08, 1.15, 0.85], position: [0.95, 2.05, 2.75], rotation: [0, -0.12, -0.48], color: C, label: 'Vertical tail R (canted)', wireframe: true });
  // Twin engines: nacelles, 2D nozzles, afterburner glow rings.
  [-0.52, 0.52].forEach((x, i) => {
    P.push({
      id: `f22-nozzle-${i}`, shape: 'box', size: [0.62, 0.42, 0.55],
      position: [x, 1.34, 3.32], color: D, label: `2D nozzle ${i + 1}`, wireframe: true,
    });
    P.push({
      id: `f22-burner-${i}`, shape: 'box', size: [0.44, 0.24, 0.1],
      position: [x, 1.34, 3.62], color: '#e4572e', label: `Afterburner ${i + 1}`, emissive: true, wireframe: true,
    });
    P.push({
      id: `f22-intake-${i}`, shape: 'box', size: [0.5, 0.36, 0.8],
      position: [x * 1.35, 1.18, 0.35], rotation: [0, x > 0 ? -0.14 : 0.14, 0], color: D, label: `Intake ${i + 1}`, wireframe: true,
    });
  });
  // Dorsal spine hump + ventral fins.
  panelBetween(P, { id: 'f22-spine', from: [0, 1.85, -0.4], to: [0, 1.78, 2.2], width: 0.34, thick: 0.16, color: C, label: 'Dorsal spine' });
  P.push({ id: 'f22-ventral-l', shape: 'box', size: [0.06, 0.55, 0.8], position: [-0.55, 0.85, 2.6], rotation: [0, 0, -0.35], color: C, label: 'Ventral fin L', wireframe: true });
  P.push({ id: 'f22-ventral-r', shape: 'box', size: [0.06, 0.55, 0.8], position: [0.55, 0.85, 2.6], rotation: [0, 0, 0.35], color: C, label: 'Ventral fin R', wireframe: true });
  // Pitot + nose gear doors hint.
  P.push({
    id: 'f22-pitot', shape: 'cylinder', size: [0.04, 0.6, 0.04],
    position: [0, 1.12, -3.55], rotation: [Math.PI / 2, 0, 0], color: D, label: 'Pitot tube', wireframe: true,
  });
  // Tricycle gear (down, for display): nose + mains.
  wheel(P, 'f22-nosewheel', 0, 0.22, -2.35, 0.22, 0.12, D, 'Nose wheel');
  P.push({ id: 'f22-nose-strut', shape: 'cylinder', size: [0.055, 0.62, 0.055], position: [0, 0.6, -2.35], color: '#8f979e', label: 'Nose gear strut', metalness: 0.85, roughness: 0.3, wireframe: true });
  [-0.72, 0.72].forEach((x, i) => {
    wheel(P, `f22-mainwheel-${i}`, x, 0.28, 1.15, 0.28, 0.16, D, `Main wheel ${i + 1}`);
    P.push({
      id: `f22-main-strut-${i}`, shape: 'cylinder', size: [0.065, 0.6, 0.065],
      position: [x * 0.92, 0.72, 1.15], rotation: [0, 0, x > 0 ? 0.2 : -0.2], color: '#8f979e', label: `Main gear strut ${i + 1}`, metalness: 0.85, roughness: 0.3, wireframe: true,
    });
  });
  return P;
}
