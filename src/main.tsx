import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import { pen, explodedPosition, applyEdit, validateParts } from './scene.mjs';
import { armour, armourMetadata } from './armour.mjs';
import './style.css';

function App() {
  const [armourMode, setArmourMode] = useState(true);
  const [exploded, setExploded] = useState(false);
  const [history, setHistory] = useState<any[][]>([[...armour]]);
  const [selected, setSelected] = useState('');
  const [status, setStatus] = useState('Procedural blockout loaded. Dimensions are estimates, not verified measurements.');
  const parts = history[history.length - 1];

  function switchModel() {
    setArmourMode(!armourMode);
    setHistory([...(armourMode ? [pen] : [armour])]);
    setSelected('');
    setExploded(false);
    setStatus(armourMode ? 'Pen regression fixture loaded.' : 'Armour blockout loaded. All dimensions remain estimated.');
  }

  function moveSelected() {
    const part = parts.find(p => p.id === selected);
    if (!part) return;
    const position = [...part.position];
    position[0] += 0.025;
    setHistory([...history, applyEdit(parts, { type: 'move', id: selected, position })]);
  }

  async function loadDraft() {
    setStatus('Loading local draft…');
    try {
      const response = await fetch('/api/draft', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({prompt:'Create a pen'})});
      const data = await response.json();
      if (!response.ok || data.schemaVersion !== 1) throw new Error('Draft service unavailable');
      validateParts(data.parts);
      setArmourMode(false);
      setHistory([...history, data.parts]);
      setSelected('');
      setStatus('Loaded local pen template. Dimensions are illustrative.');
    } catch { setStatus('Could not load draft. Start the local scene service first.'); }
  }

  function displayPosition(p: any, i: number) {
    if (!exploded) return p.position;
    if (!armourMode) return explodedPosition(p, i, parts.length, true);
    const [x, y, z] = p.position;
    const dy = y - 0.72;
    const length = Math.hypot(x, dy, z) || 1;
    return [x + (x / length) * 0.14, y + (dy / length) * 0.18, z + (z / length) * 0.14];
  }

  function renderPart(p: any, i: number) {
    const size = p.size as [number,number,number];
    const shape = p.shape || 'cylinder';
    const geometry = shape === 'sphere'
      ? <sphereGeometry args={[1, 28, 20]} />
      : shape === 'box'
        ? <boxGeometry args={[1,1,1]} />
        : <cylinderGeometry args={[0.5,0.5,1,24]} />;
    const scale = shape === 'sphere'
      ? [size[0]/2,size[1]/2,size[2]/2]
      : shape === 'box'
        ? size
        : [size[0],size[1],size[2]];
    return <mesh key={p.id} position={displayPosition(p,i) as [number,number,number]} scale={scale as [number,number,number]}
      onClick={e => {e.stopPropagation(); setSelected(p.id);}}>
      {geometry}
      <meshStandardMaterial color={selected === p.id ? '#ffce61' : p.color} metalness={shape === 'sphere' ? 0.62 : 0.42} roughness={0.34}/>
    </mesh>;
  }

  const selectedPart = parts.find(p => p.id === selected);
  return <main>
    <header>
      <h1>Holo Studio</h1>
      <p>{armourMode ? 'Armour engineering workspace · life-size blockout' : 'Assembly workspace · pen regression fixture'}</p>
    </header>
    <section className="viewport" aria-label={armourMode ? 'Interactive full-height armour blockout' : 'Interactive pen assembly'}>
      <Canvas camera={{position: armourMode ? [2.8,1.35,4.8] : [3,2,6], fov:42}} onPointerMissed={() => setSelected('')}>
        <ambientLight intensity={1.25}/>
        <directionalLight position={[4,5,5]} intensity={2.2}/>
        <directionalLight position={[-4,2,-3]} intensity={0.8} color="#8acfff"/>
        <gridHelper args={[4, 20, '#234c66', '#183346']} position={[0,-0.38,0]}/>
        {parts.map(renderPart)}
      </Canvas>
      {armourMode && <div className="scene-note">PROVISIONAL BLOCKOUT · 1,800 mm target height · ESTIMATED GEOMETRY</div>}
    </section>
    <nav>
      <button onClick={() => setExploded(!exploded)}>{exploded ? 'Reassemble' : 'Explode'}</button>
      <button onClick={switchModel}>{armourMode ? 'Open pen fixture' : 'Open armour blockout'}</button>
      <select aria-label="Select component" value={selected} onChange={e => setSelected(e.target.value)}>
        <option value="">Select component</option>{parts.map(p => <option key={p.id} value={p.id}>{p.id}</option>)}
      </select>
      <button disabled={!selected} onClick={moveSelected}>Nudge selected</button>
      <button disabled={history.length < 2} onClick={() => setHistory(history.slice(0,-1))}>Undo</button>
      {!armourMode && <button onClick={loadDraft}>Load local pen draft</button>}
    </nav>
    {selectedPart && <p className="inspection"><b>{selectedPart.id}</b> · {selectedPart.dimensions_mm?.join(' × ') || selectedPart.size.map((v:number)=>Math.round(v*1000)).join(' × ')} mm · {selectedPart.dimension_status || 'illustrative'}</p>}
    <p>{armourMode ? armourMetadata.disclaimer : 'Use the controls to inspect the regression assembly.'}</p>
    <p role="status">{status}</p>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
