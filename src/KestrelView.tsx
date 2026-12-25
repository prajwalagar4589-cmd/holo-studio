import { useEffect, useMemo, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { parts, joints, wearer } from './armor.mjs';
import { geometry, bend as flexBend } from './armor-geometry.mjs';

// Kestrel exosuit (Claude's armor demo) embedded in the main Holo Studio
// viewport. The suit is authored in joint-local units where the pelvis sits
// at the origin and the feet reach about y=-2.81; at 0.38 units-to-metres
// the suit stands ~1.95 m, so the group is scaled/offset to stand on the
// y=0 ground plane alongside imported assets.
const SUIT_SCALE = 0.38;
const SUIT_LIFT = 2.81 * SUIT_SCALE;

// Rest pose matching armor.tsx limits (elbows slightly bent, grip relaxed).
const REST_JOINTS: Record<string, number[]> = {
  head: [0, 0, 0], chest: [0, 0, 0],
  shoulderL: [0, 0.16, 0], shoulderR: [0, 0.16, 0],
  elbowL: [0.2], elbowR: [0.2],
  handL: [0, 0, 0], handR: [0, 0, 0],
  hipL: [0, 0.05, 0], hipR: [0, 0.05, 0],
  kneeL: [0], kneeR: [0],
};
const POSE: any = { j: REST_JOINTS, grip: 0.2, micro: 0 };

function KestrelPart({ p, explode, edges, selected, pick }: any) {
  const angle = p.flex ? (p.flex === 'elbow' ? 1 : -1) * (POSE.j[p.joint]?.[0] ?? 0) : 0;
  const g = useMemo(() => (p.flex ? flexBend(geometry(p), p.half, angle) : geometry(p)), [p, angle]);
  const e = useMemo(() => new THREE.EdgesGeometry(g, 28), [g]);
  const [x, y, z] = p.position;
  const side = p.joint.endsWith('L') ? -1 : p.joint.endsWith('R') ? 1 : Math.sign(x);
  const lit = p.color === '#7dffd4';
  return (
    <mesh name={p.id} geometry={g} rotation={p.tilt ?? [0, 0, 0]}
      position={/^(hand|finger|thumb)/.test(p.joint)
        ? [x, y, z + (p.id.startsWith('palm-back') ? 1 : p.id.startsWith('palm-front') ? -1 : 0) * explode * 0.2]
        : p.asm
          ? [x + side * explode * 0.45, y, z]
          : [x + side * explode * 0.45, y + y * explode * 0.45, z + explode * (/back|rear|thruster/.test(p.id) ? -0.6 : z < 0 ? -0.5 : 0.5)]}
      onClick={(ev: any) => { ev.stopPropagation(); pick(p.id); }}>
      <meshPhysicalMaterial color={p.color} metalness={0.75} roughness={0.28} clearcoat={0.8} side={THREE.DoubleSide}
        emissive={selected ? '#ff9d2e' : lit ? p.color : '#000000'} emissiveIntensity={selected ? 0.7 : lit ? 1.6 : 0} />
      {edges && (
        <lineSegments geometry={e}>
          <lineBasicMaterial color="#05141c" transparent opacity={0.65} />
        </lineSegments>
      )}
    </mesh>
  );
}

function KestrelJoint({ name, explode, edges, selected, pick }: any) {
  const found = joints.find((j: any) => j[0] === name)!;
  const pos = found[2] as number[];
  const rest0 = found[3] as number[] | undefined;
  const s = name.endsWith('L') ? -1 : name.endsWith('R') ? 1 : 1;
  const [a, b, c] = POSE.j[name] ?? [0, 0, 0];
  const r = name === 'chest' || name === 'head' ? [a, b, c]
    : /^(shoulder|hip)/.test(name) ? [-a, s * c, s * b]
    : name.startsWith('elbow') ? [-a, 0, 0]
    : name.startsWith('knee') ? [a, 0, 0]
    : name.startsWith('hand') ? [a, s * b, s * c]
    : [0, 0, 0];
  const digit = /^(finger|thumb)/.test(name);
  const q = digit ? [POSE.grip * (name.startsWith('thumb') ? 0.7 : 1.35), 0, rest0?.[2] ?? 0] : r;
  const e = explode;
  const off = name === 'head' ? [0, e * 0.7, 0]
    : name.startsWith('shoulder') ? [s * e * 0.6, 0, 0]
    : name.startsWith('elbow') || name.startsWith('knee') ? [0, -e * 0.5, 0]
    : name.startsWith('hip') ? [s * e * 0.3, -e * 0.3, 0]
    : name.startsWith('hand') ? [s * e * 0.45, -e * 0.75, 0]
    : digit ? [0, -e * 0.06, 0]
    : [0, 0, 0];
  return (
    <group position={pos.map((v, i) => v + off[i]) as any} rotation={q as any}>
      {parts.filter((p: any) => p.joint === name).map((p: any) => (
        <KestrelPart key={p.id} p={p} explode={explode} edges={edges} selected={selected === p.id} pick={pick} />
      ))}
      {wearer.filter((w: any) => w[0] === name).map(([, r2, len, at, scale]: any, i: number) => (
        <mesh key={'w' + i} position={at} scale={scale} raycast={() => null}>
          <capsuleGeometry args={[r2, len, 8, 24]} />
          <meshStandardMaterial color="#c68a6a" roughness={0.9} />
        </mesh>
      ))}
      {joints.filter((j: any) => j[1] === name).map((j: any) => (
        <KestrelJoint key={j[0]} name={j[0]} explode={explode} edges={edges} selected={selected} pick={pick} />
      ))}
    </group>
  );
}

export function KestrelView({ explode = 0, selected = '', onSelect }: {
  explode?: number; selected?: string; onSelect?: (partId: string) => void;
}) {
  const { gl, scene } = useThree();
  const envRef = useRef<THREE.PMREMGenerator | null>(null);
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    envRef.current = pm;
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    return () => { pm.dispose(); envRef.current = null; };
  }, [gl, scene]);
  useEffect(() => () => {
    // Dispose cached part geometries on unmount; they are rebuilt on remount.
    parts.forEach((p: any) => { try { geometry(p).dispose(); } catch { /* noop */ } });
  }, []);
  return (
    <group scale={SUIT_SCALE} position={[0, SUIT_LIFT, 0]}>
      <KestrelJoint name="pelvis" explode={Math.max(0, Math.min(1, explode))} edges selected={selected} pick={onSelect ?? (() => {})} />
    </group>
  );
}

export const KESTREL_PART_COUNT = parts.length;
