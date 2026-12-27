import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { KestrelView } from './KestrelView';
import { Hypercar, Fighter } from './showcaseModels';

const GOLD = '#d4a942';

function Controls({ targetKey }: { targetKey: string }) {
  const { camera, gl } = useThree() as any;
  const ref = useRef<any>(null);
  useEffect(() => {
    const c = new OrbitControlsImpl(camera, gl.domElement);
    c.target.set(0, targetKey === 'fighter' ? 2.2 : 1.1, 0);
    c.enableDamping = true;
    c.maxPolarAngle = Math.PI * 0.52;
    c.minDistance = 2.5;
    c.maxDistance = 70;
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

function Stage() {
  return (
    <group>
      {/* polished dark floor disc on a gold-ringed plinth */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[17, 72]} />
        <meshStandardMaterial color="#0d0b08" metalness={0.55} roughness={0.45} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[16.72, 16.9, 72]} />
        <meshBasicMaterial color={GOLD} transparent opacity={0.75} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry args={[11.9, 11.98, 72]} />
        <meshBasicMaterial color="#6fd8ff" transparent opacity={0.4} />
      </mesh>
      {/* faint metre grid rings */}
      {[3, 5, 7, 9].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <ringGeometry args={[r - 0.015, r + 0.015, 72]} />
          <meshBasicMaterial color="#3a3018" transparent opacity={0.5} />
        </mesh>
      ))}
      {/* backdrop pillars */}
      {[-13, -6.5, 0, 6.5, 13].map((x) => (
        <group key={x} position={[x, 0, -16]}>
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

const SUBJECTS = [
  { id: 'kestrel', label: 'Kestrel Exosuit', spec: 'Original procedural powered armour · articulated joints · clickable sections' },
  { id: 'hypercar', label: 'Hypercar', spec: 'Original procedural wedge hypercar · ~4.6 m · scissor canopy, active wing' },
  { id: 'fighter', label: 'F-22 Raptor (stylised)', spec: 'Original procedural stealth-fighter silhouette · twin canted tails · twin engines' },
] as const;

function App() {
  const [active, setActive] = useState<string>('kestrel');
  const [explode, setExplode] = useState(0);
  const [power, setPower] = useState(0.85);
  const [flight, setFlight] = useState(false);
  const [selected, setSelected] = useState('');
  const [view, setView] = useState<[number, number, number]>([1.7, 1.35, 3.0]);
  const cameraRef = useRef<THREE.Camera | null>(null);

  const focus = (id: string) => {
    setActive(id);
    setSelected('');
    setExplode(0);
    if (id === 'kestrel') setView([1.7, 1.35, 3.0]);
    else if (id === 'hypercar') setView([4.4, 1.8, 5.0]);
    else setView([10, 9, 12]);
  };

  return (
    <div style={{ fontFamily: 'Inter, sans-serif', color: '#e8ddc4', height: '100vh', display: 'flex', flexDirection: 'column', background: 'radial-gradient(1200px 700px at 50% 20%, #171310 0%, #070605 60%)' }}>
      <header style={{ padding: '14px 22px 10px', display: 'flex', alignItems: 'baseline', gap: 18, flexWrap: 'wrap' }}>
        <div style={{ fontFamily: 'Cinzel, serif', letterSpacing: '0.32em', fontSize: 20, color: GOLD }}>HOLO STUDIO</div>
        <div style={{ letterSpacing: '0.22em', fontSize: 11, color: '#9a8a66' }}>SHOWCASE · KESTREL / HYPERCAR / F-22</div>
        <div style={{ marginLeft: 'auto', fontSize: 11, color: '#9a8a66', letterSpacing: '0.06em' }}>Drag to orbit · scroll to zoom · click a part to inspect</div>
      </header>

      <div style={{ flex: 1, position: 'relative', minHeight: 0 }}>
        <Canvas shadows camera={{ position: view, fov: 42 }} onPointerMissed={() => setSelected('')}>
          <color attach="background" args={['#070605']} />
          <fog attach="fog" args={['#070605', 26, 60]} />
          <Environment />
          <Controls targetKey={active} />
          <CameraRig view={view} cameraRef={cameraRef} activeSubject={active} />
          <ambientLight intensity={0.35} />
          <directionalLight position={[8, 12, 6]} intensity={1.6} color="#ffe9c4" castShadow shadow-mapSize={[2048, 2048]} />
          <pointLight position={[-10, 5, -8]} intensity={28} color="#59c2ff" />
          <Stage />
          {/* Kestrel suit on the centre plinth */}
          <group visible={active === 'kestrel'}>
            <KestrelView explode={explode} selected={selected} onSelect={setSelected} flightMode={flight} power={power} />
          </group>
          {/* Hypercar on the deck */}
          <group visible={active === 'hypercar'} position={[0, 0, 0]}>
            <Hypercar explode={explode} onPick={setSelected} selected={selected} />
          </group>
          {/* Fighter hovering over the deck */}
          <group visible={active === 'fighter'}>
            <Fighter explode={explode} onPick={setSelected} selected={selected} />
          </group>
        </Canvas>

        {/* spec plate */}
        <div style={{ position: 'absolute', left: 18, bottom: 18, maxWidth: 430, background: 'rgba(12,10,7,0.82)', border: `1px solid ${GOLD}55`, borderRadius: 10, padding: '12px 16px', backdropFilter: 'blur(6px)' }}>
          <div style={{ fontFamily: 'Cinzel, serif', letterSpacing: '0.18em', fontSize: 15, color: GOLD }}>{SUBJECTS.find((s) => s.id === active)?.label}</div>
          <div style={{ fontSize: 12, color: '#c9bb99', marginTop: 4, lineHeight: 1.5 }}>{SUBJECTS.find((s) => s.id === active)?.spec}</div>
          {selected && <div style={{ fontSize: 12, color: '#6fd8ff', marginTop: 6 }}>Selected part: <b>{selected}</b></div>}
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
        {active === 'kestrel' && <>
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

function CameraRig({ view, cameraRef, activeSubject }: { view: [number, number, number]; cameraRef: React.MutableRefObject<THREE.Camera | null>; activeSubject: string }) {
  const { camera } = useThree();
  const target = useRef(new THREE.Vector3(...view));
  const settling = useRef(false);
  useEffect(() => { target.current.set(...view); settling.current = true; }, [view, activeSubject]);
  useFrame(() => {
    cameraRef.current = camera;
    if (!settling.current) return;
    camera.position.lerp(target.current, 0.09);
    if (camera.position.distanceTo(target.current) < 0.05) settling.current = false;
  });
  return null;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
