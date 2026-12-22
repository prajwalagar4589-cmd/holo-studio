import React, { useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { pen, explodedPosition, applyEdit, validateParts } from './scene.mjs';
import { createFrameMetrics } from './performance/frameMetrics.mjs';
import { convertLegacyPartsToScene } from './domain/scene/convertLegacyParts.mjs';
import './style.css';

type FrameSnapshot = {
  samples: number;
  fps: number | null;
  p95FrameTimeMs: number | null;
};

function FrameStats({ onSample }: { onSample: (value: FrameSnapshot) => void }) {
  const meter = useRef(createFrameMetrics({ sampleLimit: 180 }));
  const lastPublish = useRef(0);
  useFrame(({ clock }) => {
    const seconds = clock.elapsedTime;
    const snapshot = meter.current.record(seconds * 1000);
    if (seconds - lastPublish.current >= 0.5) {
      onSample(snapshot);
      lastPublish.current = seconds;
    }
  });
  return null;
}

function App() {
  const [exploded, setExploded] = useState(false);
  const [history, setHistory] = useState<any[][]>([[...pen]]);
  const [selected, setSelected] = useState('');
  const [status, setStatus] = useState('');
  const [frameStats, setFrameStats] = useState<FrameSnapshot | null>(null);
  const parts = history[history.length - 1];
  const canonicalScene = useMemo(() => convertLegacyPartsToScene(parts), [parts]);
  function moveSelected() {
    const part = parts.find(p => p.id === selected);
    if (!part) return;
    const position = [...part.position];
    position[0] += 0.25;
    setHistory([...history, applyEdit(parts, { type: 'move', id: selected, position })]);
  }
  async function loadDraft() {
    setStatus('Loading local draft…');
    try {
      const response = await fetch('/api/draft', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({prompt:'Create a pen'})});
      const data = await response.json();
      if (!response.ok || data.schemaVersion !== 1) throw new Error('Draft service unavailable');
      validateParts(data.parts);
      setHistory([...history, data.parts]);
      setSelected('');
      setStatus('Loaded local template. Dimensions are illustrative.');
    } catch { setStatus('Could not load draft. Start the local scene service first.'); }
  }
  return <main>
    <header><h1>Holo Studio</h1><p>Assembly workspace · Pen prototype</p></header>
    <section className="viewport" aria-label="Interactive 3D pen assembly">
      <div className="performance-readout" aria-live="off">
        {frameStats?.fps === null || !frameStats
          ? 'FPS: measuring…'
          : `FPS: ${frameStats.fps.toFixed(1)} · P95: ${frameStats.p95FrameTimeMs?.toFixed(1) ?? '—'} ms`}
      </div>
      <Canvas camera={{position:[3,2,6], fov:42}} onPointerMissed={() => setSelected('')}>
        <FrameStats onSample={setFrameStats} />
        <ambientLight intensity={1.5}/><directionalLight position={[4,5,5]} intensity={2}/>
        <gridHelper args={[12, 12, '#234c66', '#183346']} position={[0,-3,0]}/>
        {parts.map((p,i) => <mesh key={p.id} position={explodedPosition(p,i,parts.length,exploded) as [number,number,number]}
          onClick={e => {e.stopPropagation(); setSelected(p.id);}}>
          <cylinderGeometry args={[p.size[0]/2,p.size[2]/2,p.size[1],32]}/>
          <meshStandardMaterial color={selected === p.id ? '#ffce61' : p.color} transparent opacity={p.id === 'body' ? 0.45 : 1}/>
        </mesh>)}
      </Canvas>
    </section>
    <nav>
      <button onClick={() => setExploded(!exploded)}>{exploded ? 'Assemble' : 'Explode'}</button>
      <select aria-label="Select part" value={selected} onChange={e => setSelected(e.target.value)}>
        <option value="">Select part</option>{parts.map(p => <option key={p.id} value={p.id}>{p.id}</option>)}
      </select>
      <button disabled={!selected} onClick={moveSelected}>Move selected</button>
      <button disabled={history.length < 2} onClick={() => setHistory(history.slice(0,-1))}>Undo</button>
      <button onClick={loadDraft}>Load local draft</button>
    </nav>
    <p className="scene-status">Canonical scene v{canonicalScene.schemaVersion} · {canonicalScene.entities.length} entities · schema checks passed</p>
    <p>Use the controls to inspect the assembly. Camera gestures and AI generation are planned integrations.</p>
    <p role="status">{status}</p>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
