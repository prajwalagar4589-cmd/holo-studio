import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { KestrelView } from './KestrelView';
import { VehicleScene } from './PartMesh';
import { SCENES, sceneStats } from './scene.mjs';

// Display page for the models that already live in this repository:
//   - Hypercar / Kestrel jet / F-22 Raptor: src/vehicles.mjs part lists
//     (SCENES in src/scene.mjs), drawn with visible wireframe outlines
//     over faint surfaces (PartMesh).
//   - Kestrel exosuit: src/armor.mjs parts via KestrelView (the suit's
//     own wireframe view in the main app).

const GOLD = '#d4a942';

function Controls({ targetKey }: { targetKey: string }) {
  const { camera, gl } = useThree() as any;
  const ref = useRef<any>(null);
  useEffect(() => {
    const c = new OrbitControlsImpl(camera, gl.domElement);
    c.target.set(0, targetKey === 'exosuit' ? 1.0 : 1.35, 0);
    c.enableDamping = true;
    c.maxPolarAngle = Math.PI * 0.55;
    c.minDistance = 1.6;
    c.maxDistance = 60;
    ref.current = c;
    return () => c.dispose();
  }, [camera, gl, targetKey]);
  useFrame(() => ref.current?.update());
  return null;
}

function Environment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    return () => { pm.dispose(); };
  }, [gl, scene]);
  return null;
}

function CameraRig({ view }: { view: [number, number, number] }) {
  const { camera } = useThree();
  const target = useRef(new THREE.Vector3(...view));
  const settling = useRef(false);
  useEffect(() => { target.current.set(...view); settling.current = true; }, [view]);
  useFrame(() => {
    if (!settling.current) return;
    camera.position.lerp(target.current, 0.09);
    if (camera.position.distanceTo(target.current) < 0.05) settling.current = false;
  });
  return null;
}

function Stage() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[26, 72]} />
        <meshStandardMaterial color="#0d0b08" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[25.7, 25.9, 72]} />
        <meshBasicMaterial color={GOLD} transparent opacity={0.7} />
      </mesh>
      {[4, 6, 8, 10, 14, 20].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <ringGeometry args={[r - 0.015, r + 0.015, 72]} />
          <meshBasicMaterial color="#3a3018" transparent opacity={0.5} />
        </mesh>
      ))}
      {[-16, -8, 0, 8, 16].map((x) => (
        <group key={x} position={[x, 0, -20]}>
          <mesh position={[0, 3.4, 0]}>
            <boxGeometry args={[0.7, 6.8, 0.7]} />
            <meshStandardMaterial color="#14110a" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh position={[0, 6.85, 0]}>
            <boxGeometry args={[0.9, 0.08, 0.9]} />
            <meshBasicMaterial color={GOLD} transparent opacity={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

type SubjectId = 'hypercar' | 'kestreljet' | 'f22' | 'exosuit';

const SUBJECTS: { id: SubjectId; label: string; spec: string; source: string; view: [number, number, number] }[] = [
  { id: 'hypercar', label: 'Hypercar', spec: 'Repo wireframe model (src/vehicles.mjs) — 38 parts, every panel outlined over its surface.', source: 'src/vehicles.mjs · SCENES.hypercar', view: [4.6, 2.2, 5.4] },
  { id: 'kestreljet', label: 'Kestrel Jet', spec: 'Repo wireframe model (src/vehicles.mjs) — original light jet design, 24 parts.', source: 'src/vehicles.mjs · SCENES.kestrel', view: [6.5, 3.2, 7.5] },
  { id: 'f22', label: 'F-22 Raptor', spec: 'Repo wireframe model (src/vehicles.mjs) — chined nose, canted twin tails, twin nozzles; 31 parts.', source: 'src/vehicles.mjs · SCENES.f22', view: [7.5, 3.8, 8.5] },
  { id: 'exosuit', label: 'Kestrel Exosuit', spec: 'Repo exosuit (src/armor.mjs via KestrelView) — articulated wireframe armour, clickable sections.', source: 'src/armor.mjs · KestrelView', view: [1.7, 1.35, 3.0] },
];

function App() {
  const [active, setActive] = useState<SubjectId>('hypercar');
  const [explode, setExplode] = useState(0);
  const [power, setPower] = useState(0.85);
  const [flight, setFlight] = useState(false);
  const [selected, setSelected] = useState('');
  const [view, setView] = useState<[number, number, number]>(SUBJECTS[0].view);

  const focus = (id: SubjectId) => {
    setActive(id);
    setSelected('');
    setExplode(0);
    setView(SUBJECTS.find((s) => s.id === id)!.view);
  };

  const subject = SUBJECTS.find((s) => s.id === active)!;
  const vehicleParts = active === 'hypercar' ? SCENES.hypercar.parts
    : active === 'kestreljet' ? SCENES.kestrel.parts
    : active === 'f22' ? SCENES.f22.parts : null;
  const stats = vehicleParts ? sceneStats(vehicleParts) : null;
  const selectedPart = vehicleParts?.find((p: any) => p.id === selected);
  const isExosuit = active === 'exosuit';

  return (
    <div style={{ fontFamily: 'Inter, sans-serif', color: '#e8ddc4', height: '100vh', display: 'flex', flexDirection: 'column', background: 'radial-gradient(1200px 700px at 50% 20%, #171310 0%, #070605 60%)' }}>
      <header style={{ padding: '14px 22px 10px', display: 'flex', alignItems: 'baseline', gap: 18, flexWrap: 'wrap' }}>
        <div style={{ fontFamily: 'Cinzel, serif', letterSpacing: '0.32em', fontSize: 20, color: GOLD }}>HOLO STUDIO</div>
        <div style={{ letterSpacing: '0.22em', fontSize: 11, color: '#9a8a66' }}>REPO MODELS · HYPERCAR / KESTREL JET / F-22 / EXOSUIT</div>
        <div style={{ marginLeft: 'auto', fontSize: 11, color: '#9a8a66', letterSpacing: '0.06em' }}>Drag to orbit · scroll to zoom · click a part to inspect</div>
      </header>

      <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
        <Canvas shadows camera={{ position: view, fov: 42 }} onPointerMissed={() => setSelected('')}>
          <color attach="background" args={['#070605']} />
          <fog attach="fog" args={['#070605', 30, 70]} />
          <Environment />
          <Controls targetKey={active} />
          <CameraRig view={view} />
          <ambientLight intensity={0.4} />
          <directionalLight position={[8, 12, 6]} intensity={1.6} color="#ffe9c4" castShadow shadow-mapSize={[2048, 2048]} />
          <pointLight position={[-10, 5, -8]} intensity={28} color="#59c2ff" />
          <Stage />
          {vehicleParts && (
            <group visible={!isExosuit} rotation={[0, -0.55, 0]}>
              <VehicleScene parts={vehicleParts} explode={explode} selected={selected} onPick={setSelected} />
            </group>
          )}
          <group visible={isExosuit}>
            <KestrelView explode={explode} selected={selected} onSelect={setSelected} flightMode={flight} power={power} />
          </group>
        </Canvas>

        <div style={{ position: 'absolute', left: 18, bottom: 18, maxWidth: 460, background: 'rgba(12,10,7,0.82)', border: `1px solid ${GOLD}55`, borderRadius: 10, padding: '12px 16px', backdropFilter: 'blur(6px)' }}>
          <div style={{ fontFamily: 'Cinzel, serif', letterSpacing: '0.18em', fontSize: 15, color: GOLD }}>{subject.label.toUpperCase()}</div>
          <div style={{ fontSize: 12, color: '#c9bb99', marginTop: 4, lineHeight: 1.5 }}>{subject.spec}</div>
          <div style={{ fontSize: 11, color: '#9a8a66', marginTop: 4 }}>Source: {subject.source}</div>
          {stats && (
            <div style={{ fontSize: 11, color: '#9a8a66', marginTop: 2 }}>
              {stats.count} parts · {stats.dimensions.map((v: number) => v.toFixed(2)).join(' × ')} m · volume {stats.volume.toFixed(2)} m³
            </div>
          )}
          {selected && (
            <div style={{ fontSize: 12, color: '#6fd8ff', marginTop: 6 }}>
              Selected: <b>{selectedPart?.label ?? selected}</b> ({selected})
              {selectedPart ? ` · ${selectedPart.shape} ${selectedPart.size.join(' × ')} m` : ''}
            </div>
          )}
        </div>

        <div style={{ position: 'absolute', right: 18, top: 14, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'stretch' }}>
          {SUBJECTS.map((s) => (
            <button key={s.id} onClick={() => focus(s.id)}
              style={{ cursor: 'pointer', textAlign: 'left', padding: '10px 16px', borderRadius: 999, letterSpacing: '0.14em', fontSize: 11, fontWeight: 600,
                background: active === s.id ? `linear-gradient(180deg,#3a2c10,#241a08)` : 'rgba(18,15,10,0.85)',
                color: active === s.id ? '#ffd98a' : '#c9bb99', border: `1px solid ${active === s.id ? GOLD : '#3a3320'}` }}>
              {s.label.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <footer style={{ padding: '10px 22px 14px', display: 'flex', gap: 26, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid #241d12' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, letterSpacing: '0.14em', color: '#9a8a66' }}>
          EXPLODE
          <input type="range" min={0} max={100} value={Math.round(explode * 100)} onChange={(e) => setExplode(Number(e.target.value) / 100)} style={{ width: 180, accentColor: GOLD }} />
          <span style={{ color: GOLD, minWidth: 34 }}>{Math.round(explode * 100)}%</span>
        </label>
        {isExosuit && <>
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 11, letterSpacing: '0.14em', color: '#9a8a66' }}>
            REACTOR POWER
            <input type="range" min={0} max={100} value={Math.round(power * 100)} onChange={(e) => setPower(Number(e.target.value) / 100)} style={{ width: 150, accentColor: '#6fd8ff' }} />
            <span style={{ color: '#6fd8ff', minWidth: 34 }}>{Math.round(power * 100)}%</span>
          </label>
          <button onClick={() => setFlight((f) => !f)}
            style={{ cursor: 'pointer', padding: '8px 18px', borderRadius: 999, letterSpacing: '0.16em', fontSize: 11, fontWeight: 600,
              background: flight ? '#0d2b3d' : 'rgba(18,15,10,0.85)', color: flight ? '#aee6ff' : '#c9bb99', border: `1px solid ${flight ? '#6fd8ff' : '#3a3320'}` }}>
            {flight ? '● FLIGHT MODE ON' : 'FLIGHT MODE'}
          </button>
        </>}
        <button onClick={() => { setExplode(0); setSelected(''); }}
          style={{ cursor: 'pointer', marginLeft: 'auto', padding: '8px 18px', borderRadius: 999, letterSpacing: '0.16em', fontSize: 11, fontWeight: 600, background: 'rgba(18,15,10,0.85)', color: '#c9bb99', border: '1px solid #3a3320' }}>
          RESET VIEW
        </button>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
