import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Original procedural models in the Holo Studio hologram language:
// matte shell + gold edges + cyan accents. Click a part to inspect it,
// drag Explode to pull the assembly apart. Scale: 1 unit = 1 metre.
// - Hypercar: ~4.6 m long wedge supercar (front = +X).
// - Fighter: stylised stealth fighter silhouette, ~15 m long (nose = +X),
//   procedurally built from extruded/lathed shapes — not a copied mesh.

const GOLD = '#d4a942';
const GOLD_BRIGHT = '#ff9d2e';
const CYAN = '#6fd8ff';
const SHELL = '#17140f';
const DARK = '#0b0a08';

// A box with real edges.
function BoxVol({ size, position, rotation, color, wire, name, onPick }: any) {
  const geo = useMemo(() => new THREE.BoxGeometry(size[0], size[1], size[2]), [size]);
  const edges = useMemo(() => new THREE.EdgesGeometry(geo, 25), [geo]);
  return (
    <group position={position} rotation={rotation}>
      <mesh name={name} geometry={geo} onClick={(e: any) => { e.stopPropagation(); onPick?.(name); }}>
        <meshStandardMaterial color={color ?? SHELL} metalness={0.85} roughness={0.38} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={wire ?? GOLD} transparent opacity={0.9} />
      </lineSegments>
    </group>
  );
}

function Extruded({ points, depth, position, rotation, color, wire, name, onPick }: any) {
  const { geo, edges } = useMemo(() => {
    const shape = new THREE.Shape();
    points.forEach((p: number[], i: number) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    g.translate(0, 0, -depth / 2);
    return { geo: g, edges: new THREE.EdgesGeometry(g, 22) };
  }, [points, depth]);
  return (
    <group position={position} rotation={rotation}>
      <mesh name={name} geometry={geo} onClick={(e: any) => { e.stopPropagation(); onPick?.(name); }}>
        <meshStandardMaterial color={color ?? SHELL} metalness={0.85} roughness={0.38} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={wire ?? GOLD} transparent opacity={0.9} />
      </lineSegments>
    </group>
  );
}

function Wheel({ x, z, r }: { x: number; z: number; r: number }) {
  const side = z > 0 ? 1 : -1;
  return (
    <group position={[x, r, z]} rotation={[0, 0, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[r, r, 0.26, 28]} />
        <meshStandardMaterial color="#0a0a0a" metalness={0.4} roughness={0.7} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, side * 0.14]}>
        <cylinderGeometry args={[r * 0.55, r * 0.55, 0.03, 20]} />
        <meshStandardMaterial color="#2a2416" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, side * 0.16]}>
        <cylinderGeometry args={[r * 0.18, r * 0.18, 0.04, 12]} />
        <meshBasicMaterial color={CYAN} />
      </mesh>
    </group>
  );
}

export function Hypercar({ explode = 0, onPick, selected = '' }: any) {
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (group.current) group.current.position.y = Math.sin(clock.getElapsedTime() * 0.7) * 0.008; });
  const e = Math.max(0, Math.min(1, explode));
  return (
    <group ref={group}>
      {/* lower body + nose wedge */}
      <Extruded name="body-shell" onPick={onPick} depth={1.86} position={[0, 0.62, 0]} color={selected === 'body-shell' ? '#3a2c10' : SHELL}
        points={[[-2.28, 0.02], [-2.3, 0.42], [-1.7, 0.52], [0.8, 0.58], [2.15, 0.3], [2.3, 0.05], [1.2, -0.12], [-1.6, -0.12]]} />
      {/* cabin canopy */}
      <Extruded name="canopy" onPick={onPick} depth={1.5} position={[-0.35 + e * 0.0, 1.18, 0]} color="#10151c" wire={CYAN}
        points={[[-1.25, -0.28], [-1.05, 0.22], [-0.25, 0.34], [0.85, 0.05], [1.05, -0.28]]} />
      {/* rear deck + wing */}
      <BoxVol name="rear-wing" onPick={onPick} size={[0.42, 0.045, 1.9]} position={[-2.32, 1.08, 0]} rotation={[0, 0, 0.35]} />
      <BoxVol name="wing-pylon-l" onPick={onPick} size={[0.07, 0.34, 0.07]} position={[-2.18, 0.86, -0.62]} />
      <BoxVol name="wing-pylon-r" onPick={onPick} size={[0.07, 0.34, 0.07]} position={[-2.18, 0.86, 0.62]} />
      {/* doors (slide out sideways when exploded) */}
      <BoxVol name="door-l" onPick={onPick} size={[1.5, 0.5, 0.06]} position={[-0.1, 0.72, -0.96 - e * 0.55]} />
      <BoxVol name="door-r" onPick={onPick} size={[1.5, 0.5, 0.06]} position={[-0.1, 0.72, 0.96 + e * 0.55]} />
      {/* hood panel lifts when exploded */}
      <BoxVol name="hood" onPick={onPick} size={[1.35, 0.05, 1.6]} position={[1.42, 0.72 + e * 0.55, 0]} rotation={[0, 0, -0.08]} />
      {/* front splitter + headlights */}
      <BoxVol name="splitter" onPick={onPick} size={[0.5, 0.06, 1.9]} position={[2.28, 0.16, 0]} />
      <BoxVol name="headlight-l" onPick={onPick} size={[0.18, 0.08, 0.5]} position={[2.22, 0.48, -0.68]} color="#0d1620" wire={CYAN} />
      <BoxVol name="headlight-r" onPick={onPick} size={[0.18, 0.08, 0.5]} position={[2.22, 0.48, 0.68]} color="#0d1620" wire={CYAN} />
      {/* rear light bar + diffuser */}
      <BoxVol name="taillight" onPick={onPick} size={[0.12, 0.09, 1.7]} position={[-2.32, 0.58, 0]} color="#1a0d08" wire="#ff5a3c" />
      <BoxVol name="diffuser" onPick={onPick} size={[0.6, 0.22, 1.7]} position={[-2.1, 0.19, 0]} color={DARK} />
      {/* wheels slide outward when exploded */}
      <group position={[0, 0, -e * 0.5]}><Wheel x={1.52} z={-0.94} r={0.36} /></group>
      <group position={[0, 0, e * 0.5]}><Wheel x={1.52} z={0.94} r={0.36} /></group>
      <group position={[0, 0, -e * 0.5]}><Wheel x={-1.52} z={-0.94} r={0.38} /></group>
      <group position={[0, 0, e * 0.5]}><Wheel x={-1.52} z={0.94} r={0.38} /></group>
      {/* glowing underbody strip */}
      <mesh position={[0, 0.14, 0]}>
        <boxGeometry args={[4.3, 0.03, 1.7]} />
        <meshBasicMaterial color={CYAN} transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function Nozzle({ z, glowRef }: { z: number; glowRef: React.MutableRefObject<THREE.Mesh | null> }) {
  return (
    <group position={[-7.1, 0.1, z]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.52, 1.1, 4]} />
        <meshStandardMaterial color="#241c10" metalness={0.9} roughness={0.3} />
      </mesh>
      <mesh ref={glowRef} rotation={[0, 0, -Math.PI / 2]} position={[-0.45, 0, 0]}>
        <coneGeometry args={[0.3, 1.15, 16]} />
        <meshBasicMaterial color="#7fd4ff" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function Fighter({ explode = 0, onPick, selected = '' }: any) {
  const group = useRef<THREE.Group>(null);
  const glowL = useRef<THREE.Mesh>(null);
  const glowR = useRef<THREE.Mesh>(null);
  useFrame(({ clock, camera }) => {
    const t = clock.getElapsedTime();
    if (group.current) {
      group.current.position.y = 1.55 + Math.sin(t * 0.55) * 0.07;
      group.current.rotation.z = Math.sin(t * 0.4) * 0.015;
    }
    [glowL.current, glowR.current].forEach((g, i) => {
      if (!g) return;
      const p = 1 + Math.sin(t * 8 + i * 1.7) * 0.22;
      g.scale.set(p, p, p);
    });
  });
  const e = Math.max(0, Math.min(1, explode));
  const fusColor = selected === 'fuselage' ? '#3a2c10' : SHELL;
  // Nose +X faces the camera-right; yaw -35deg presents a 3/4 front view.
  return (
    <group ref={group} rotation={[0, -0.6, 0]}>
      {/* main fuselage: diamond top-view planform (x,z) extruded vertically.
          Shape XY -> rotation X -90deg maps shape Y to -Z, extrusion +Z to +Y.
          Points are symmetric in Y, so the result is symmetric. */}
      <Extruded name="fuselage" onPick={onPick} depth={1.34} position={[0, 0.1, 0]} color={fusColor}
        points={[[7.5, 0], [5.0, 1.05], [2.0, 1.55], [-3.4, 1.55], [-6.6, 0.9], [-7.1, 0], [-6.6, -0.9], [-3.4, -1.55], [2.0, -1.55], [5.0, -1.05]]}
        rotation={[-Math.PI / 2, 0, 0]} />
      {/* upper fuselage spine/deck behind canopy */}
      <Extruded name="fuselage-spine" onPick={onPick} depth={1.5} position={[-0.9, 0.82, 0]} color="#211b11"
        points={[[4.6, 0], [1.9, 0.72], [-3.4, 0.72], [-5.4, 0.35], [-6.2, 0], [-5.4, -0.35], [-3.4, -0.72], [1.9, -0.72]]}
        rotation={[-Math.PI / 2, 0, 0]} />
      {/* cockpit canopy (gold-tinted glass) */}
      <Extruded name="canopy" onPick={onPick} depth={1.0} position={[3.55, 1.02, 0]} color="#5a3d10" wire={GOLD_BRIGHT}
        points={[[1.4, 0], [0.6, 0.45], [-0.8, 0.3], [-1.3, 0], [-0.8, -0.3], [0.6, -0.45]]}
        rotation={[-Math.PI / 2, 0, 0]} />
      {/* blended wings: thin horizontal plates extending in +/-Z from the
          chine. Built symmetric in shape-Y so both sides match. */}
      <Extruded name="wing" onPick={onPick} depth={0.14} position={[0, 0.02, 0]} color={selected === 'wing' ? '#3a2c10' : SHELL}
        points={[[3.8, 0.9], [-1.8, 4.6], [-4.6, 4.2], [-5.2, 0], [-4.6, -4.2], [-1.8, -4.6], [3.8, -0.9]]}
        rotation={[-Math.PI / 2, 0, 0]} />
      {/* all-moving stabilator plate at the tail */}
      <Extruded name="stabilator" onPick={onPick} depth={0.12} position={[-6.2, 0.18 + e * 0.3, 0]} color={SHELL}
        points={[[1.2, 0.4], [-0.6, 1.9], [-1.6, 1.4], [-1.6, -1.4], [-0.6, -1.9], [1.2, -0.4]]}
        rotation={[-Math.PI / 2, 0, 0]} />
      {/* canted vertical tails: vertical plates in X/Y, offset in Z */}
      <Extruded name="tail-l" onPick={onPick} depth={0.13} position={[-5.9, 1.55, -1.45]} rotation={[0, 0, 0.1]} color={SHELL}
        points={[[1.6, -0.85], [1.0, 1.05], [-0.4, 1.2], [-1.4, -0.85]]} />
      <Extruded name="tail-r" onPick={onPick} depth={0.13} position={[-5.9, 1.55, 1.45]} rotation={[0, 0, -0.1]} color={SHELL}
        points={[[1.6, -0.85], [1.0, 1.05], [-0.4, 1.2], [-1.4, -0.85]]} />
      {/* intakes with dark mouths */}
      <BoxVol name="intake-l" onPick={onPick} size={[2.2, 0.85, 0.5]} position={[0.9, 0.15, -1.78]} color="#191410" />
      <BoxVol name="intake-r" onPick={onPick} size={[2.2, 0.85, 0.5]} position={[0.9, 0.15, 1.78]} color="#191410" />
      <BoxVol name="intake-mouth-l" onPick={onPick} size={[0.08, 0.6, 0.34]} position={[2.02, 0.15, -1.78]} color="#050505" wire={CYAN} />
      <BoxVol name="intake-mouth-r" onPick={onPick} size={[0.08, 0.6, 0.34]} position={[2.02, 0.15, 1.78]} color="#050505" wire={CYAN} />
      {/* nose probe + pitot */}
      <mesh position={[8.0, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.02, 0.045, 1.0, 8]} />
        <meshStandardMaterial color="#c9b183" metalness={0.9} roughness={0.3} />
      </mesh>
      {/* engines: trays + glowing nozzles */}
      <BoxVol name="engine-bay" onPick={onPick} size={[2.4, 0.7, 2.3]} position={[-5.9, 0.1, 0]} color="#171209" />
      <Nozzle z={-0.72} glowRef={glowL} />
      <Nozzle z={0.72} glowRef={glowR} />
      {/* underbody glow strip */}
      <mesh position={[0, -0.78, 0]}>
        <boxGeometry args={[12.5, 0.04, 0.5]} />
        <meshBasicMaterial color={CYAN} transparent opacity={0.3} />
      </mesh>
    </group>
  );
}
