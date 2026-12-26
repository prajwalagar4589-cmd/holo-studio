import { useEffect, useMemo, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { parts, joints } from './armor.mjs';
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

function KestrelPart({ p, explode, selected, pick, flightRef }: any) {
  const angle = p.flex ? (p.flex === 'elbow' ? 1 : -1) * (POSE.j[p.joint]?.[0] ?? 0) : 0;
  const g = useMemo(() => (p.flex ? flexBend(geometry(p), p.half, angle) : geometry(p)), [p, angle]);
  const e = useMemo(() => new THREE.EdgesGeometry(g, 28), [g]);
  const [x, y, z] = p.position;
  const side = p.joint.endsWith('L') ? -1 : p.joint.endsWith('R') ? 1 : Math.sign(x);
  const lit = p.color === '#7dffd4';
  const isFlap = /^air-flap/.test(p.id);
  const isThrustGlow = /jet-glow|thruster/.test(p.id);
  const wireColor = selected ? '#ff9d2e' : lit ? p.color : p.color;
  return (
    <group ref={isFlap ? (el: any) => flightRef.current?.flaps.set(p.id, el) : undefined}
      rotation={p.tilt ?? [0, 0, 0]}
      position={/^(hand|finger|thumb)/.test(p.joint)
        ? [x, y, z + (p.id.startsWith('palm-back') ? 1 : p.id.startsWith('palm-front') ? -1 : 0) * explode * 0.2]
        : p.asm
          ? [x + side * explode * 0.45, y, z]
          : [x + side * explode * 0.45, y + y * explode * 0.45, z + explode * (/back|rear|thruster/.test(p.id) ? -0.6 : z < 0 ? -0.5 : 0.5)]}>
      <mesh name={p.id} geometry={g}
        onClick={(ev: any) => { ev.stopPropagation(); pick(p.id); }}>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <lineSegments geometry={e} ref={isThrustGlow ? (el: any) => flightRef.current?.glows.set(p.id, el) : undefined}>
        <lineBasicMaterial color={wireColor} transparent opacity={selected ? 1 : lit ? 0.95 : 0.8} />
      </lineSegments>
    </group>
  );
}

function KestrelJoint({ name, explode, selected, pick, flightRef }: any) {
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
        <KestrelPart key={p.id} p={p} explode={explode} selected={selected === p.id} pick={pick} flightRef={flightRef} />
      ))}
      {/* Wearer body intentionally not rendered (founder request, 2026-12-26):
          the suit is shown empty, as wireframe only. */}
      {joints.filter((j: any) => j[1] === name).map((j: any) => (
        <KestrelJoint key={j[0]} name={j[0]} explode={explode} selected={selected} pick={pick} flightRef={flightRef} />
      ))}
    </group>
  );
}

export function KestrelView({ explode = 0, selected = '', onSelect, flightMode = false }: {
  explode?: number; selected?: string; onSelect?: (partId: string) => void; flightMode?: boolean;
}) {
  const { gl, scene } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const flightRef = useRef<{ flaps: Map<string, THREE.Object3D | null>; glows: Map<string, THREE.Object3D | null>; cones: THREE.Mesh[] }>({
    flaps: new Map(), glows: new Map(), cones: [],
  });
  const envRef = useRef<THREE.PMREMGenerator | null>(null);
  const baseTilt = useRef<[number, number, number] | null>(null);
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
  // Flight mode: hover bob + forward lean, air flaps articulate, jet glow pulses.
  useFrame(({ clock }) => {
    const root = rootRef.current;
    if (!root) return;
    const t = clock.getElapsedTime();
    if (flightMode) {
      if (!baseTilt.current) baseTilt.current = [root.rotation.x, root.rotation.y, root.rotation.z];
      root.position.y = SUIT_LIFT + 0.28 + Math.sin(t * 1.6) * 0.035;
      root.rotation.x = baseTilt.current[0] - 0.16 + Math.sin(t * 0.9) * 0.015;
      root.rotation.z = baseTilt.current[2] + Math.sin(t * 1.1) * 0.012;
    } else if (baseTilt.current) {
      root.position.y += (SUIT_LIFT - root.position.y) * 0.08;
      root.rotation.x += (baseTilt.current[0] - root.rotation.x) * 0.08;
      root.rotation.z += (baseTilt.current[2] - root.rotation.z) * 0.08;
    }
    const active = flightMode;
    flightRef.current.flaps.forEach((obj, id) => {
      if (!obj) return;
      const s = id.endsWith('L') ? -1 : 1;
      const target = active ? Math.sin(t * 2.2 + (s > 0 ? 0.6 : 0)) * 0.45 : 0;
      obj.rotation.x = (obj.userData.baseRx ??= obj.rotation.x) + target;
      obj.rotation.z = (obj.userData.baseRz ??= obj.rotation.z) + (active ? s * Math.sin(t * 2.2) * 0.18 : 0);
    });
    flightRef.current.glows.forEach((obj) => {
      if (!obj) return;
      const mats: any[] = [];
      obj.traverse((o: any) => { if (o.material) mats.push(o.material); });
      const pulse = active ? 0.85 + Math.sin(t * 9) * 0.15 : 0.7;
      mats.forEach((m) => { m.opacity = Math.min(1, pulse); });
    });
    flightRef.current.cones.forEach((cone, i) => {
      const pulse = active ? 1 + Math.sin(t * 7 + i * 1.3) * 0.35 : 0.55;
      cone.scale.set(pulse, pulse, pulse);
      cone.visible = active;
    });
  });
  return (
    <group ref={rootRef} scale={SUIT_SCALE} position={[0, SUIT_LIFT, 0]}>
      <KestrelJoint name="pelvis" explode={Math.max(0, Math.min(1, explode))} selected={selected} pick={onSelect ?? (() => {})} flightRef={flightRef} />
      {flightMode && <>
        <mesh position={[0.065, 0.42, -0.55]} rotation={[Math.PI / 2, 0, 0]}
          ref={(el: any) => { if (el && !flightRef.current.cones.includes(el)) flightRef.current.cones.push(el); }}>
          <coneGeometry args={[0.09, 0.45, 20]} />
          <meshBasicMaterial color="#7fd4ff" transparent opacity={0.4} />
        </mesh>
        <mesh position={[-0.065, 0.42, -0.55]} rotation={[Math.PI / 2, 0, 0]}
          ref={(el: any) => { if (el && !flightRef.current.cones.includes(el)) flightRef.current.cones.push(el); }}>
          <coneGeometry args={[0.09, 0.45, 20]} />
          <meshBasicMaterial color="#7fd4ff" transparent opacity={0.4} />
        </mesh>
      </>}
    </group>
  );
}

export const KESTREL_PART_COUNT = parts.length;
