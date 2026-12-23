import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { pen, explodedPosition, applyEdit, validateParts } from './scene.mjs';
import { createGestureSession, createLandmarkSmoother } from './gestures.mjs';
import { createHandTracker } from './handTracking';
import type { HandTracker, Landmark } from './handTracking';
import './style.css';

type Part = { id: string; size: [number, number, number]; position: [number, number, number]; color: string };
type GestureStatus = 'off' | 'starting' | 'active' | 'error';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Raycasts an NDC point against the part meshes (named by part id) on pointer events.
function pickAt(ndc: [number, number], camera: THREE.Camera, scene: THREE.Scene): string | null {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc[0], ndc[1]), camera);
  const meshes = scene.children.filter((o) => o.type === 'Mesh' && o.name);
  const hit = raycaster.intersectObjects(meshes, false)[0];
  return hit?.object.name ?? null;
}

function App() {
  const [exploded, setExploded] = useState(false);
  const [history, setHistory] = useState<Part[][]>([[...(pen as Part[])]]);
  const [selected, setSelected] = useState('');
  const [status, setStatus] = useState('');
  const [gestureStatus, setGestureStatus] = useState<GestureStatus>('off');
  const [preview, setPreview] = useState<Part[] | null>(null);
  const [reticle, setReticle] = useState<[number, number] | null>(null);

  const parts = history[history.length - 1];
  const displayed = preview ?? parts;

  const partsRef = useRef(parts);
  partsRef.current = parts;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const trackerRef = useRef<HandTracker | null>(null);
  const smootherRef = useRef(createLandmarkSmoother());
  const sessionRef = useRef(createGestureSession());
  const gestureRef = useRef({ pinchPart: '', startNDC: null as [number, number] | null, startPos: null as [number, number, number] | null, camera: null as THREE.Camera | null, scene: null as THREE.Scene | null });

  const commitPreview = useCallback(() => {
    setPreview((current) => {
      if (current) setHistory((h) => [...h, current]);
      return null;
    });
  }, []);

  const cancelPreview = useCallback(() => {
    gestureRef.current.pinchPart = '';
    gestureRef.current.startNDC = null;
    gestureRef.current.startPos = null;
    setPreview(null);
  }, []);

  const handleGesture = useCallback((landmarks: Landmark[] | null) => {
    const smoothed = landmarks ? smootherRef.current(landmarks) : smootherRef.current(null);
    const event = sessionRef.current(smoothed) as { type: string; ndc?: [number, number] } | null;
    if (!event) return;
    const g = gestureRef.current;
    const pick = (ndc?: [number, number]) =>
      ndc && g.camera && g.scene ? pickAt(ndc, g.camera, g.scene) : null;

    switch (event.type) {
      case 'point':
        if (event.ndc) setReticle(event.ndc);
        break;
      case 'select-candidate': {
        const id = pick(event.ndc) ?? selectedRef.current;
        if (id) { setSelected(id); setStatus(`Selected ${id} by gesture.`); }
        break;
      }
      case 'pinch-start': {
        const id = pick(event.ndc) ?? selectedRef.current;
        if (id && event.ndc) {
          const part = partsRef.current.find((p) => p.id === id);
          if (part) {
            g.pinchPart = id;
            g.startNDC = event.ndc;
            g.startPos = [...part.position] as [number, number, number];
            setSelected(id);
            setStatus(`Grabbed ${id} — move your hand, then open pinching to drop.`);
          }
        }
        break;
      }
      case 'pinch-move': {
        if (event.ndc) setReticle(event.ndc);
        if (g.pinchPart && g.startNDC && g.startPos && event.ndc) {
          const dx = clamp((event.ndc[0] - g.startNDC[0]) * 3, -3, 3);
          const dy = clamp((event.ndc[1] - g.startNDC[1]) * 3, -3, 3);
          const next = partsRef.current.map((p) =>
            p.id === g.pinchPart
              ? { ...p, position: [g.startPos![0] + dx, g.startPos![1] + dy, g.startPos![2]] as [number, number, number] }
              : p,
          );
          setPreview(validateParts(next) as Part[]);
        }
        break;
      }
      case 'pinch-end':
        if (g.pinchPart) {
          commitPreview();
          setStatus(`Dropped ${g.pinchPart}.`);
        }
        g.pinchPart = '';
        g.startNDC = null;
        g.startPos = null;
        break;
      case 'open-hand':
        cancelPreview();
        setExploded((e) => !e);
        setStatus('Open hand — toggled exploded view.');
        break;
      case 'tracking-lost':
        cancelPreview();
        setReticle(null);
        setStatus('Hand tracking lost — preview cancelled.');
        break;
    }
  }, [commitPreview, cancelPreview]);

  async function toggleGestures() {
    if (gestureStatus === 'active' || gestureStatus === 'starting') {
      trackerRef.current?.stop();
      trackerRef.current = null;
      cancelPreview();
      setReticle(null);
      setGestureStatus('off');
      setStatus('Camera gestures off. Mouse and keyboard controls remain available.');
      return;
    }
    setGestureStatus('starting');
    setStatus('Starting hand tracking — camera stays on this device…');
    try {
      const tracker = createHandTracker();
      trackerRef.current = tracker;
      await tracker.start(handleGesture);
      setGestureStatus('active');
      setStatus('Hand tracking active. Point to aim, dwell or pinch to select, pinch-drag to move, open hand to toggle explode.');
    } catch {
      trackerRef.current = null;
      setGestureStatus('error');
      setStatus('Could not start the camera. Check browser permission — mouse and keyboard controls still work.');
    }
  }

  useEffect(() => () => { trackerRef.current?.stop(); }, []);

  function moveSelected() {
    const part = parts.find((p) => p.id === selected);
    if (!part) return;
    const position = [...part.position] as [number, number, number];
    position[0] += 0.25;
    setHistory([...history, applyEdit(parts, { type: 'move', id: selected, position }) as Part[]]);
  }

  async function loadDraft() {
    setStatus('Loading local draft…');
    try {
      const response = await fetch('/api/draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: 'Create a pen' }) });
      const data = await response.json();
      if (!response.ok || data.schemaVersion !== 1) throw new Error('Draft service unavailable');
      validateParts(data.parts);
      setHistory([...history, data.parts]);
      setSelected('');
      setStatus('Loaded local template. Dimensions are illustrative.');
    } catch { setStatus('Could not load draft. Start the local scene service first.'); }
  }

  const gestureLabel =
    gestureStatus === 'active' ? '● Camera ON — stop gestures' :
    gestureStatus === 'starting' ? 'Starting camera…' :
    gestureStatus === 'error' ? 'Retry camera gestures' : 'Enable camera gestures';

  return (
    <main>
      <header><h1>Holo Studio</h1><p>Assembly workspace · Pen prototype</p></header>
      <section className="viewport" aria-label="Interactive 3D pen assembly">
        <Canvas camera={{ position: [3, 2, 6], fov: 42 }} onPointerMissed={() => setSelected('')}>
          <SceneRig gestureRef={gestureRef} />
          <ambientLight intensity={1.5} /><directionalLight position={[4, 5, 5]} intensity={2} />
          <gridHelper args={[12, 12, '#234c66', '#183346']} position={[0, -3, 0]} />
          {displayed.map((p, i) => (
            <mesh key={p.id} name={p.id} position={explodedPosition(p, i, displayed.length, exploded) as [number, number, number]}
              onClick={(e) => { e.stopPropagation(); setSelected(p.id); }}>
              <cylinderGeometry args={[p.size[0] / 2, p.size[2] / 2, p.size[1], 32]} />
              <meshStandardMaterial color={selected === p.id ? '#ffce61' : p.color} transparent opacity={p.id === 'body' ? 0.45 : 1} />
            </mesh>
          ))}
        </Canvas>
        {gestureStatus === 'active' && reticle && (
          <div className="reticle" aria-hidden="true" style={{ left: `${(reticle[0] + 1) * 50}%`, top: `${(1 - reticle[1]) * 50}%` }} />
        )}
        {preview && <div className="preview-badge">Preview — release pinch to commit, tracking loss cancels</div>}
      </section>
      <nav>
        <button onClick={() => setExploded(!exploded)}>{exploded ? 'Assemble' : 'Explode'}</button>
        <select aria-label="Select part" value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Select part</option>
          {displayed.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
        </select>
        <button disabled={!selected} onClick={moveSelected}>Move selected</button>
        <button disabled={history.length < 2} onClick={() => setHistory(history.slice(0, -1))}>Undo</button>
        <button onClick={loadDraft}>Load local draft</button>
        <button className={gestureStatus === 'active' ? 'gesture-active' : ''} onClick={toggleGestures}
          disabled={gestureStatus === 'starting'} aria-pressed={gestureStatus === 'active'}>
          {gestureLabel}
        </button>
      </nav>
      <p>Point with your index finger to aim, dwell or pinch to select, hold a pinch and move to drag a part. Open hand toggles exploded view. Mouse and keyboard controls always work — no camera required.</p>
      <p role="status">{status}</p>
    </main>
  );
}

function SceneRig({ gestureRef }: { gestureRef: React.MutableRefObject<{ camera: THREE.Camera | null; scene: THREE.Scene | null }> }) {
  const { camera, scene } = useThree();
  useEffect(() => {
    gestureRef.current.camera = camera;
    gestureRef.current.scene = scene;
  }, [camera, scene, gestureRef]);
  return null;
}

createRoot(document.getElementById('root')!).render(<App />);
