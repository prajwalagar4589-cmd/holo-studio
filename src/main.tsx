import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { pen } from './scene.mjs';
import { createFrameMetrics } from './performance/frameMetrics.mjs';
import { convertLegacyPartsToScene } from './domain/scene/convertLegacyParts.mjs';
import { applySceneCommand } from './domain/scene/commands.mjs';
import { computeExplodedTransforms } from './domain/assembly/explodeTransforms.mjs';
import { PropertyViewport } from './property/PropertyViewport';
import { PropertyPlanTraceEditor } from './property/PropertyPlanTraceEditor';
import { inspectPropertyEvidenceFile } from './domain/property/inspectEvidenceFile.mjs';
import { createPropertyEvidenceManifest } from './domain/property/evidenceManifest.mjs';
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
  const [workspace, setWorkspace] = useState<'rnd' | 'property'>('rnd');
  const [walkMode, setWalkMode] = useState(false);
  const [activeRoom, setActiveRoom] = useState('living');
  const [openDoorIds, setOpenDoorIds] = useState<string[]>([]);
  const [evidenceItems, setEvidenceItems] = useState<any[]>([]);
  const [evidenceStatus, setEvidenceStatus] = useState('');
  const [floorPlanUrl, setFloorPlanUrl] = useState('');
  const [floorPlanName, setFloorPlanName] = useState('');
  const [propertyDraft, setPropertyDraft] = useState<any | null>(null);
  useEffect(() => () => { if (floorPlanUrl) URL.revokeObjectURL(floorPlanUrl); }, [floorPlanUrl]);
  const handlePropertyChange = useCallback((property: any | null) => {
    setPropertyDraft(property);
    setOpenDoorIds([]);
    if (property?.entryRoomId) setActiveRoom(property.entryRoomId);
  }, []);
  const [exploded, setExploded] = useState(false);
  const [history, setHistory] = useState<any[]>(() => [convertLegacyPartsToScene(pen)]);
  const [selected, setSelected] = useState('');
  const [status, setStatus] = useState('');
  const [frameStats, setFrameStats] = useState<FrameSnapshot | null>(null);
  const scene = history[history.length - 1];
  const parts = scene.entities.filter((entity: any) => entity.kind === 'part');
  const selectedPart = parts.find((part: any) => part.id === selected);
  const materialsById = useMemo(() => {
    const index = new Map<string, any>();
    scene.materials.forEach((material: any) => index.set(material.id, material));
    return index;
  }, [scene]);
  const explodedPositions = useMemo(
    () => exploded ? computeExplodedTransforms(scene.entities, 'legacy-assembly-root', 0.9) : new Map(),
    [scene, exploded]
  );

  async function inspectEvidence(files: FileList | null, role: 'floor_plan' | 'photo' | 'scan') {
    if (!files || files.length === 0) return;
    setEvidenceStatus('Inspecting selected files locally…');
    try {
      const inspected = [];
      for (const file of Array.from(files)) {
        inspected.push(await inspectPropertyEvidenceFile(file, {
          id: `evidence-${crypto.randomUUID()}`,
          role
        }));
      }
      const next = [...evidenceItems, ...inspected];
      const manifest = createPropertyEvidenceManifest(next);
      setEvidenceItems(manifest.assets);
      setEvidenceStatus(`Local checks passed for ${inspected.length} file(s). Nothing has been uploaded or transmitted.`);
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not inspect selected evidence.');
    }
  }

  function removeEvidence(id: string) {
    const next = evidenceItems.filter((item) => item.id !== id);
    setEvidenceItems(next);
    setEvidenceStatus(next.length ? 'Evidence list updated locally.' : 'Local evidence list cleared.');
  }

  async function openFloorPlanForTracing(file: File) {
    try {
      const inspected = await inspectPropertyEvidenceFile(file, {
        id: `evidence-${crypto.randomUUID()}`,
        role: 'floor_plan'
      });
      if (!inspected.mimeType.startsWith('image/')) {
        throw new Error('Tracing currently requires a PNG, JPEG or WebP image. PDFs can be stored as evidence but are not traceable in this editor yet.');
      }
      if (!evidenceItems.some((item) => item.sha256 === inspected.sha256)) {
        const manifest = createPropertyEvidenceManifest([...evidenceItems, inspected]);
        setEvidenceItems(manifest.assets);
      }
      setFloorPlanUrl(URL.createObjectURL(file));
      setFloorPlanName(file.name);
      setPropertyDraft(null);
      setOpenDoorIds([]);
      setEvidenceStatus('Floor plan passed local file-signature and size checks. It remains in this browser session.');
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not open this floor plan for tracing.');
    }
  }

  function moveSelected() {
    if (!selected) return;
    try {
      const next = applySceneCommand(scene, {
        type: 'entity.translate',
        entityId: selected,
        delta: [0.25, 0, 0]
      });
      setHistory([...history, next]);
      setStatus('Part moved. Change saved as an undoable scene revision.');
    } catch {
      setStatus('Could not move the selected part.');
    }
  }

  async function loadDraft() {
    setStatus('Loading local draft…');
    try {
      const response = await fetch('/api/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Create a pen' })
      });
      const data = await response.json();
      if (!response.ok || data.schemaVersion !== 1) throw new Error('Draft service unavailable');
      const nextScene = convertLegacyPartsToScene(data.parts);
      setHistory([...history, nextScene]);
      setSelected('');
      setExploded(false);
      setStatus('Loaded local template and converted it to the canonical scene. Dimensions are illustrative.');
    } catch {
      setStatus('Could not load draft. Start the local scene service first.');
    }
  }

  return <main>
    <header><h1>Holo Studio</h1><p>Unified 3D R&D and property visualization workspace</p></header>
    <div className="workspace-tabs" role="tablist" aria-label="Workspace">
      <button role="tab" aria-selected={workspace === 'rnd'} onClick={() => { setWorkspace('rnd'); setWalkMode(false); }}>Manufacturing R&D</button>
      <button role="tab" aria-selected={workspace === 'property'} onClick={() => { setWorkspace('property'); setWalkMode(false); }}>Real-estate studio</button>
    </div>
    {workspace === 'property' ? <>
      <section className="viewport property-viewport" aria-label="Full-colour synthetic property preview">
        <PropertyViewport property={propertyDraft ?? undefined} walkMode={walkMode} openDoorIds={openDoorIds} onDoorToggle={(openingId) => setOpenDoorIds((current) => current.includes(openingId) ? current.filter((id) => id !== openingId) : [...current, openingId])} onRoomChange={setActiveRoom} />
        <div className="property-hud">{walkMode ? 'FIRST-PERSON WALK · WASD / ARROWS TO MOVE · DRAG TO LOOK' : propertyDraft ? 'USER-TRACED PROPERTY DRAFT · FULL-COLOUR GEOMETRY PREVIEW' : 'PROPERTY PREVIEW · SYNTHETIC FOUR-ROOM APARTMENT'}</div>
      </section>
      <nav>
        <button onClick={() => setWalkMode(!walkMode)}>{walkMode ? 'Exit walkthrough' : 'Start first-person walkthrough'}</button>
        <button onClick={() => setOpenDoorIds((current) => current.includes('bathroom-door') ? current.filter((id) => id !== 'bathroom-door') : [...current, 'bathroom-door'])}>{openDoorIds.includes('bathroom-door') ? 'Close bathroom door' : 'Open bathroom door'}</button>
      </nav>
      <p className="scene-status">Active room: {activeRoom} · Full-colour material preview · Synthetic test data, not an actual property</p>
      <section className="evidence-panel">
        <div><h2>Property evidence intake</h2><p>Files are inspected locally for type and SHA-256. This prototype does not upload or send them to AI.</p></div>
        <label>Floor plan <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'floor_plan'); input.value = ''; }} /></label>
        <label>Open a floor-plan image for tracing <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (event) => { const input = event.currentTarget; const file = input.files?.[0]; if (file) await openFloorPlanForTracing(file); input.value = ''; }} /></label>
        <label>Property photos <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'photo'); input.value = ''; }} /></label>
        <label>3D scan/model <input type="file" accept=".glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json,model/obj,model/stl,application/sla" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'scan'); input.value = ''; }} /></label>
        {evidenceItems.length > 0 ? <div className="evidence-list">
          <p>{evidenceItems.length} local evidence item(s) · {(evidenceItems.reduce((sum, item) => sum + item.sizeBytes, 0) / (1024 * 1024)).toFixed(2)} MB</p>
          {evidenceItems.map((item) => <div className="evidence-item" key={item.id}><span>{item.name} · {item.role} · {item.mimeType}</span><button onClick={() => removeEvidence(item.id)}>Remove</button></div>)}
          <button onClick={() => { setEvidenceItems([]); setEvidenceStatus('Local evidence list cleared.'); }}>Clear evidence list</button>
        </div> : <p>No property evidence selected yet.</p>}
        <p role="status">{evidenceStatus}</p>
      </section>
      {floorPlanUrl ? <PropertyPlanTraceEditor imageUrl={floorPlanUrl} imageName={floorPlanName} onPropertyChange={handlePropertyChange} /> : <section className="plan-trace-empty"><h2>Build from a real floor plan</h2><p>Choose a floor-plan image to start local scale calibration, room tracing and door/window annotation. The synthetic apartment remains available as a reference until you build a draft.</p></section>}
      <p>Use WASD or arrow keys to walk and drag the viewport to look around. Click a door panel or use the door control to open/close it. Stairs, furniture collision and AI reconstruction are not yet available.</p>
    </> : <>
    <div className="rnd-layout">
      <aside className="workspace-panel parts-panel">
        <h2>Model hierarchy</h2>
        <p className="panel-kicker">Assembly · {parts.length} components</p>
        <button className={selected === '' ? 'tree-item active' : 'tree-item'} onClick={() => setSelected('')}>▣ Assembly root</button>
        {parts.map((part: any) => <button key={part.id} className={selected === part.id ? 'tree-item active' : 'tree-item'} onClick={() => setSelected(part.id)}>◈ {part.name}</button>)}
      </aside>
      <section className="viewport" aria-label="Interactive 3D assembly test bench">
        <div className="performance-readout" aria-live="off">
          {!frameStats || frameStats.fps === null
            ? 'FPS: measuring…'
            : `FPS: ${frameStats.fps.toFixed(1)} · P95: ${frameStats.p95FrameTimeMs?.toFixed(1) ?? '—'} ms`}
        </div>
        <Canvas camera={{ position: [3, 2, 6], fov: 42 }} onPointerMissed={() => setSelected('')}>
          <FrameStats onSample={setFrameStats} />
          <ambientLight intensity={1.5} />
          <directionalLight position={[4, 5, 5]} intensity={2} />
          <gridHelper args={[12, 12, '#234c66', '#183346']} position={[0, -3, 0]} />
          {parts.map((part: any) => {
            const size = part.attributes.legacySize as [number, number, number];
            const position = explodedPositions.get(part.id) ?? part.transform.translation;
            const material = materialsById.get(part.materialRefs?.[0]);
            return <mesh
              key={part.id}
              position={position as [number, number, number]}
              quaternion={part.transform.rotation as [number, number, number, number]}
              scale={part.transform.scale as [number, number, number]}
              onClick={(event) => { event.stopPropagation(); setSelected(part.id); }}
            >
              <cylinderGeometry args={[size[0] / 2, size[2] / 2, size[1], 32]} />
              <meshStandardMaterial
                color={selected === part.id ? '#ffce61' : material?.baseColor ?? '#aab9c4'}
                transparent
                opacity={part.name === 'body' ? 0.45 : 1}
              />
            </mesh>;
          })}
        </Canvas>
      </section>
      <aside className="workspace-panel inspector-panel">
        <h2>Inspector</h2>
        {selectedPart ? <>
          <p className="panel-kicker">Selected component</p>
          <h3>{selectedPart.name}</h3>
          <dl>
            <dt>Entity ID</dt><dd>{selectedPart.id}</dd>
            <dt>Position</dt><dd>{selectedPart.transform.translation.map((value: number) => value.toFixed(2)).join(', ')}</dd>
            <dt>Dimensions</dt><dd>{(selectedPart.attributes.legacySize ?? []).map((value: number) => value.toFixed(2)).join(' × ') || 'Not specified'}</dd>
            <dt>Material</dt><dd>{materialsById.get(selectedPart.materialRefs?.[0])?.name ?? 'Unassigned'}</dd>
            <dt>Evidence</dt><dd>Legacy prototype data</dd>
          </dl>
        </> : <p>Select a component in the model tree or viewport to inspect its properties.</p>}
      </aside>
    </div>
    <nav>
      <button onClick={() => setExploded(!exploded)}>{exploded ? 'Assemble' : 'Explode'}</button>
      <select aria-label="Select part" value={selected} onChange={(event) => setSelected(event.target.value)}>
        <option value="">Select part</option>
        {parts.map((part: any) => <option key={part.id} value={part.id}>{part.name}</option>)}
      </select>
      <button disabled={!selected} onClick={moveSelected}>Move selected</button>
      <button disabled={history.length < 2} onClick={() => setHistory(history.slice(0, -1))}>Undo</button>
      <button onClick={loadDraft}>Load local draft</button>
    </nav>
    <p className="scene-status">Canonical scene v{scene.schemaVersion} · {scene.entities.length} entities · schema checks passed</p>
    <p>Use the controls to inspect the assembly. Camera gestures and AI generation are planned integrations.</p>
    <p role="status">{status}</p>
    </>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
