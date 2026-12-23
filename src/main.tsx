import React, { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BoxHelper, BufferGeometry, Line as ThreeLine, LineBasicMaterial, Mesh, Vector3, type Object3D } from 'three';
import { pen, explodedPosition, applyEdit, validateParts } from './scene.mjs';
import { MATERIALS, sceneExtent, partMetrics, distanceMm } from './manufacturing.mjs';
import { checkPrototypeConstraints } from './prototypeChecks.mjs';
import { isClickMovement } from './pointerIntent.mjs';
import { parseProjectDocument, serializeProjectDocument } from './projectStore.mjs';
import { loadLocalAsset, type ImportedAsset } from './assetLoader';
import { disposeImportedAsset } from './assetLifecycle.mjs';
import { analyzeTriangleMesh } from './meshAnalysis.mjs';
import { applyNodeOverrides, captureNodeBaseState, getObjectPath, restoreAllNodeBaseState, restoreNodeBaseState } from './assetOverrides.mjs';
import { collectMeshStats, collectTriangleBuffers } from './meshBuffers.mjs';
import { buildImportedBom, importedBomTotals, serializeImportedBomCsv } from './bom.mjs';
import { createStoredZip, PROJECT_PACKAGE_LIMITS, readStoredZip } from './projectPackage.mjs';
import './style.css';

type V3 = [number, number, number];
type Measure = { id: number; a: V3; b: V3; mm: number };
type Variant = { id: number; name: string; part: string; scale: V3; material: string; dims: V3; mass: number };
type PointerStart = { pointerId: number; x: number; y: number; point: V3 };

function MeasureLine({ a, b }: { a: V3; b: V3 }) {
  const line = useMemo(() => new ThreeLine(new BufferGeometry().setFromPoints([new Vector3(...a), new Vector3(...b)]), new LineBasicMaterial({ color: '#ffce61' })), [...a, ...b]);
  useEffect(() => () => { line.geometry.dispose(); if (Array.isArray(line.material)) line.material.forEach(m => m.dispose()); else line.material.dispose(); }, [line]);
  return <primitive object={line} />;
}
function SelectionBounds({ object }: { object: Object3D }) {
  const helper = useMemo(() => new BoxHelper(object, '#ffce61'), [object]);
  useEffect(() => () => { helper.geometry.dispose(); (helper.material as LineBasicMaterial).dispose(); }, [helper]);
  useFrame(() => helper.update());
  return <primitive object={helper} />;
}

function fileFromDataUrl(name: string, dataUrl: string): File {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) throw new Error('Saved asset data is malformed');
  const mime = dataUrl.slice(5, dataUrl.indexOf(';')) || 'application/octet-stream';
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], name, { type: mime });
}

function CameraRig() {
  const { camera, gl } = useThree();
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl]);
  useEffect(() => { controls.enableDamping = true; controls.dampingFactor = .08; return () => controls.dispose(); }, [controls]);
  useFrame(() => controls.update());
  return null;
}

function App() {
  const [history, setHistory] = useState<any[][]>([[...pen]]), [selected, setSelected] = useState('');
  const [exploded, setExploded] = useState(false), [status, setStatus] = useState('Select a component to inspect it.');
  const [refMm, setRefMm] = useState(140), [extent, setExtent] = useState(() => sceneExtent(pen));
  const [scale, setScale] = useState<V3>([1,1,1]), [material, setMaterial] = useState('ABS');
  const [variants, setVariants] = useState<Variant[]>([]), [variantName, setVariantName] = useState(''), [variantId, setVariantId] = useState(1);
  const [measureMode, setMeasureMode] = useState(false), [firstPoint, setFirstPoint] = useState<V3|null>(null);
  const [measures, setMeasures] = useState<Measure[]>([]), [measureId, setMeasureId] = useState(1);
  const [buildEnvelope, setBuildEnvelope] = useState({ x: '', y: '', z: '' });
  const [minFeatureMm, setMinFeatureMm] = useState('');
  const [prototypeCheck, setPrototypeCheck] = useState<any>(null);
  const pointerStart = useRef<PointerStart | null>(null);
  const projectFileInput = useRef<HTMLInputElement | null>(null);
  const assetFileInput = useRef<HTMLInputElement | null>(null);
  const [importedAsset, setImportedAsset] = useState<ImportedAsset | null>(null);
  const [selectedImportedNode, setSelectedImportedNode] = useState('');
  const [assetNodeOverrides, setAssetNodeOverrides] = useState<any[]>([]);
  const [assetNodeHistory, setAssetNodeHistory] = useState<any[][]>([[]]);
  const [assetNodeHistoryIndex, setAssetNodeHistoryIndex] = useState(0);
  const importedNodeBaseState = useRef<Map<string, any>>(new Map());
  const previousImportedRoot = useRef<Object3D | null>(null);
  const [importedRevision, setImportedRevision] = useState(0);
  const [nodeTreeQuery, setNodeTreeQuery] = useState('');
  const [nodeTreePage, setNodeTreePage] = useState(0);
  const [nodeTransformDraft, setNodeTransformDraft] = useState<{ position: V3; rotationDeg: V3; scale: V3 }>({ position: [0,0,0], rotationDeg: [0,0,0], scale: [1,1,1] });
  const [assetReferenceMm, setAssetReferenceMm] = useState('');
  const [assetMaterial, setAssetMaterial] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiModel, setAiModel] = useState('llama3.1:latest');
  const [aiBusy, setAiBusy] = useState(false);
  const parts = history[history.length-1], part = parts.find(p => p.id === selected), factor = refMm/extent;
  const metrics = part ? partMetrics(part, factor, scale, material) : null;
  const original = part ? partMetrics(part, factor, [1,1,1], part.material ?? 'ABS') : null;
  const saved = variants.filter(v => v.part === selected);
  const selectedImportedObject = importedAsset && selectedImportedNode ? importedAsset.root.getObjectByProperty('uuid', selectedImportedNode) : null;
  const selectedImportedNodePath = importedAsset && selectedImportedObject ? getObjectPath(importedAsset.root, selectedImportedObject) : '';
  const selectedNodeHasOverride = selectedImportedNodePath ? assetNodeOverrides.some(override => override.path === selectedImportedNodePath) : false;
  const importedNodeRows = useMemo(() => {
    if (!importedAsset) return [];
    const rows: { uuid: string; path: string; label: string; depth: number; mesh: boolean; visible: boolean; instanced: boolean }[] = [];
    importedAsset.root.traverse(object => {
      if (object === importedAsset.root) return;
      let depth = 0;
      for (let parent = object.parent; parent && parent !== importedAsset.root; parent = parent.parent) depth++;
      rows.push({ uuid: object.uuid, path: getObjectPath(importedAsset.root, object), label: object.name || object.type, depth, mesh: object instanceof Mesh, visible: object.visible, instanced: object.type === 'InstancedMesh' });
    });
    return rows;
  }, [importedAsset, importedRevision]);
  const filteredImportedNodeRows = useMemo(() => {
    const query = nodeTreeQuery.trim().toLowerCase();
    return query ? importedNodeRows.filter(node => node.label.toLowerCase().includes(query)) : importedNodeRows;
  }, [importedNodeRows, nodeTreeQuery]);
  const nodeTreePageCount = Math.max(1, Math.ceil(filteredImportedNodeRows.length / 100));
  const nodeTreePageRows = filteredImportedNodeRows.slice(nodeTreePage * 100, nodeTreePage * 100 + 100);
  const importedBomRows = useMemo(() => importedAsset ? buildImportedBom(importedAsset.root) : [], [importedAsset, importedRevision]);
  const importedBomSummary = useMemo(() => importedBomTotals(importedBomRows), [importedBomRows]);
  const assetMmPerUnit = importedAsset && assetReferenceMm.trim() && Number.isFinite(Number(assetReferenceMm)) && Number(assetReferenceMm) > 0 ? Number(assetReferenceMm) / Math.max(...importedAsset.dimensions) : null;
  const importedMetrics = useMemo(() => importedAsset ? analyzeTriangleMesh(importedAsset.meshBuffers as any, { mmPerUnit: assetMmPerUnit ?? 1, densityGPerCm3: assetMmPerUnit !== null && assetMaterial ? MATERIALS[assetMaterial as keyof typeof MATERIALS]?.density : undefined } as any) : null, [importedAsset, assetMmPerUnit, assetMaterial]);
  useEffect(() => {
    const nextRoot = importedAsset?.root ?? null;
    const previousRoot = previousImportedRoot.current;
    if (previousRoot && previousRoot !== nextRoot) disposeImportedAsset(previousRoot);
    previousImportedRoot.current = nextRoot;
  }, [importedAsset?.root]);
  useEffect(() => {
    if (!selectedImportedObject) return;
    setNodeTransformDraft({
      position: selectedImportedObject.position.toArray() as V3,
      rotationDeg: [selectedImportedObject.rotation.x, selectedImportedObject.rotation.y, selectedImportedObject.rotation.z].map(value => value * 180 / Math.PI) as V3,
      scale: selectedImportedObject.scale.toArray() as V3
    });
  }, [selectedImportedObject, importedRevision]);
  useEffect(() => { setPrototypeCheck(null); }, [parts, scale, refMm, buildEnvelope, minFeatureMm]);
  const clearMeasures = () => { setMeasures([]); setFirstPoint(null); };
  function persistSelectedNodeOverride(patch: Record<string, unknown>) {
    if (!importedAsset || !selectedImportedObject) throw new Error('Select an imported component first');
    const path = getObjectPath(importedAsset.root, selectedImportedObject);
    const existing = assetNodeOverrides.find(override => override.path === path);
    const nextOverride = { ...existing, path, ...patch };
    const nextOverrides = [...assetNodeOverrides.filter(override => override.path !== path), nextOverride];
    if (nextOverrides.length > 5000) throw new Error('This project has reached the 5,000 edited-component limit');
    recordNodeOverrideSnapshot(nextOverrides);
    return nextOverrides;
  }
  function recordNodeOverrideSnapshot(nextOverrides: any[]) {
    const history = assetNodeHistory.slice(0, assetNodeHistoryIndex + 1);
    history.push(nextOverrides);
    if (history.length > 51) history.shift();
    setAssetNodeHistory(history);
    setAssetNodeHistoryIndex(history.length - 1);
    setAssetNodeOverrides(nextOverrides);
  }
  function refreshImportedAssetGeometry() {
    if (!importedAsset) return;
    importedAsset.root.updateMatrixWorld(true);
    setImportedAsset({
      ...importedAsset,
      ...collectMeshStats(importedAsset.root),
      meshBuffers: collectTriangleBuffers(importedAsset.root)
    });
    setImportedRevision(value => value + 1);
  }
  function applyNodeHistorySnapshot(targetIndex: number) {
    if (!importedAsset || targetIndex < 0 || targetIndex >= assetNodeHistory.length) return;
    try {
      const snapshot = assetNodeHistory[targetIndex];
      restoreAllNodeBaseState(importedAsset.root, importedNodeBaseState.current);
      applyNodeOverrides(importedAsset.root, snapshot);
      setAssetNodeOverrides(snapshot);
      setAssetNodeHistoryIndex(targetIndex);
      refreshImportedAssetGeometry();
      setStatus(targetIndex < assetNodeHistoryIndex ? 'Undid the last imported-component edit.' : 'Redid the imported-component edit.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not restore imported-component edits.');
    }
  }
  function undoImportedNodeEdit() { applyNodeHistorySnapshot(assetNodeHistoryIndex - 1); }
  function redoImportedNodeEdit() { applyNodeHistorySnapshot(assetNodeHistoryIndex + 1); }
  function resetSelectedNode() {
    if (!importedAsset || !selectedImportedObject) return;
    try {
      const path = getObjectPath(importedAsset.root, selectedImportedObject);
      const nextOverrides = assetNodeOverrides.filter(override => override.path !== path);
      restoreNodeBaseState(importedAsset.root, path, importedNodeBaseState.current);
      recordNodeOverrideSnapshot(nextOverrides);
      refreshImportedAssetGeometry();
      setStatus(`Reset ${selectedImportedObject.name || selectedImportedObject.type} to its source transform and visibility.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not reset imported component.');
    }
  }
  function toggleSelectedNodeVisibility() {
    if (!selectedImportedObject) return;
    try {
      const visible = !selectedImportedObject.visible;
      persistSelectedNodeOverride({ visible });
      selectedImportedObject.visible = visible;
      setImportedRevision(value => value + 1);
      setStatus(`${selectedImportedObject.name || selectedImportedObject.type} is now ${visible ? 'visible' : 'hidden'}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not change component visibility.');
    }
  }
  function updateNodeTransformDraft(field: 'position' | 'rotationDeg' | 'scale', axis: number, value: string) {
    setNodeTransformDraft(current => ({
      ...current,
      [field]: current[field].map((number, index) => index === axis ? Number(value) : number) as V3
    }));
  }
  function applySelectedNodeTransform() {
    if (!importedAsset || !selectedImportedObject) return;
    const { position, rotationDeg, scale } = nodeTransformDraft;
    if (![...position, ...rotationDeg, ...scale].every(Number.isFinite)) {
      setStatus('Component transform values must be finite numbers.');
      return;
    }
    if (position.some(value => Math.abs(value) > 1_000_000) || rotationDeg.some(value => Math.abs(value) > 36_000) || scale.some(value => value <= 0 || value > 1000)) {
      setStatus('Component transform is outside safe limits. Scale must be greater than zero and no more than 1000.');
      return;
    }
    try {
      persistSelectedNodeOverride({ position: [...position], rotationDeg: [...rotationDeg], scale: [...scale] });
      selectedImportedObject.position.set(...position);
      selectedImportedObject.rotation.set(rotationDeg[0] * Math.PI / 180, rotationDeg[1] * Math.PI / 180, rotationDeg[2] * Math.PI / 180);
      selectedImportedObject.scale.set(...scale);
      selectedImportedObject.updateMatrix();
      refreshImportedAssetGeometry();
      setStatus(`Applied transform to ${selectedImportedObject.name || selectedImportedObject.type}.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not apply component transform.');
    }
  }
  function selectPart(id: string) { const p = parts.find(x => x.id === id); setSelected(id); setScale(p?.scale ?? [1,1,1]); setMaterial(p?.material ?? 'ABS'); }
  function commit() { if (!part) return; setHistory([...history, applyEdit(parts,{type:'configure',id:selected,scale,material})]); clearMeasures(); setStatus(`Applied ${selected} design changes. Undo restores the previous revision.`); }
  function reset() { if (!part) return; setScale([1,1,1]); setMaterial(part.material ?? 'ABS'); setHistory([...history,applyEdit(parts,{type:'configure',id:selected,scale:[1,1,1],material:part.material ?? 'ABS'})]); clearMeasures(); }
  function undo() { if (history.length<2) return; const h=history.slice(0,-1), p=h[h.length-1].find(x=>x.id===selected); setHistory(h); setExtent(sceneExtent(h[h.length-1])); setScale(p?.scale??[1,1,1]); setMaterial(p?.material??'ABS'); clearMeasures(); setStatus('Undid the last scene revision.'); }
  function saveVariant() { if (!metrics || !part) return; const name=variantName.trim()||`Variant ${variantId}`; setVariants([...variants,{id:variantId,name,part:selected,scale:[...scale] as V3,material,dims:[...metrics.dimensions] as V3,mass:metrics.mass}]); setVariantId(variantId+1); setVariantName(''); setStatus(`Saved ${name} for comparison; it is not applied yet.`); }
  function pointDown(e: any, p: any) {
    e.stopPropagation();
    if (!measureMode) { selectPart(p.id); return; }
    pointerStart.current = { pointerId: e.pointerId, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, point: [e.point.x, e.point.y, e.point.z] };
    e.target.setPointerCapture?.(e.pointerId);
  }
  function pointUp(e: any) {
    const start = pointerStart.current;
    if (!start || start.pointerId !== e.pointerId) return;
    pointerStart.current = null;
    const end: [number, number] = [e.nativeEvent.clientX, e.nativeEvent.clientY];
    if (!isClickMovement([start.x, start.y], end, 5)) return;
    const b = start.point;
    if (!firstPoint) { setFirstPoint(b); setStatus('First point recorded. Click a second point.'); return; }
    const mm = distanceMm(firstPoint, b, factor);
    setMeasures([...measures, { id: measureId, a: firstPoint, b, mm }]);
    setMeasureId(measureId + 1); setFirstPoint(null); setStatus(`Measured ${mm.toFixed(2)} mm.`);
  }
  function pointCancel(e: any) {
    if (pointerStart.current?.pointerId === e.pointerId) pointerStart.current = null;
  }
  function runPrototypeCheck() {
    try {
      const checkParts = part ? parts.map(p => p.id === selected ? { ...p, scale } : p) : parts;
      const result = checkPrototypeConstraints(checkParts, factor, {
        x: Number(buildEnvelope.x), y: Number(buildEnvelope.y), z: Number(buildEnvelope.z)
      }, minFeatureMm.trim() ? Number(minFeatureMm) : undefined);
      setPrototypeCheck(result);
      setStatus(`Prototype screen completed: ${result.status.toUpperCase()}.`);
    } catch (error) {
      setPrototypeCheck(null);
      setStatus(error instanceof Error ? error.message : 'Could not run prototype checks.');
    }
  }
  async function loadDraft() {
    setStatus('Loading local draft…');
    try { const r=await fetch('/api/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({prompt:'Create a pen'})}); const d=await r.json();
      if(!r.ok||d.schemaVersion!==1) throw new Error('Draft unavailable'); validateParts(d.parts); setHistory([...history,d.parts]); setExtent(sceneExtent(d.parts)); setSelected(''); setVariants([]); clearMeasures(); setStatus('Loaded local template. Calibrate its longest side before measuring.');
    } catch { setStatus('Could not load draft. Start the local scene service first.'); }
  }
  async function importAssetFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setStatus(`Validating and loading ${file.name}…`);
    try {
      const asset = await loadLocalAsset(file);
      setImportedAsset(asset);
      setAssetNodeOverrides([]);
      setAssetNodeHistory([[]]);
      setAssetNodeHistoryIndex(0);
      importedNodeBaseState.current = captureNodeBaseState(asset.root);
      setImportedRevision(value => value + 1);
      setNodeTreePage(0);
      setNodeTreeQuery('');
      setAssetReferenceMm('');
      setAssetMaterial('');
      setSelectedImportedNode('');
      setSelected('');
      setMeasureMode(false);
      clearMeasures();
      setStatus(`Loaded ${asset.name}: ${asset.meshCount} meshes, ${asset.triangleCount.toLocaleString()} triangles. Source units remain unspecified.`);
    } catch (error) {
      setStatus(error instanceof Error ? `Import failed: ${error.message}` : 'Import failed.');
    }
  }
  function exportImportedBomCsv() {
    if (!importedAsset) return;
    try {
      const csv = serializeImportedBomCsv(importedBomRows, assetMaterial || 'Unspecified');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${importedAsset.name.replace(/[^a-z0-9._-]+/gi, '-')}-bom.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(`Draft BOM exported: ${importedBomSummary.quantity} mesh instances across ${importedBomSummary.components} mesh nodes. Material is user-selected; no cost is inferred.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not export the BOM.');
    }
  }
  async function generateLocalAIDraft() {
    if (!aiPrompt.trim() || aiBusy) return;
    setAiBusy(true);
    setStatus('Sending the design brief to local Ollama…');
    try {
      const response = await fetch('http://127.0.0.1:8000/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt.trim(), model: aiModel })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Local draft service returned HTTP ${response.status}`);
      const draftedParts = validateParts(result.parts);
      const offset = extent + 2;
      const prefix = `ai${Date.now()}`;
      const additions = draftedParts.map((draft, index) => ({
        ...draft,
        id: `${prefix}-${draft.id}`,
        position: [draft.position[0] + offset, draft.position[1], draft.position[2]]
      }));
      const nextParts = validateParts([...parts, ...additions]);
      setHistory([...history, nextParts]);
      setExtent(sceneExtent(nextParts));
      setSelected(additions[0].id);
      setScale(additions[0].scale ?? [1, 1, 1]);
      setMaterial(additions[0].material ?? 'ABS');
      setExploded(false);
      clearMeasures();
      setAiPrompt('');
      const warning = Array.isArray(result.warnings) && result.warnings.length ? ` ${result.warnings[0]}` : '';
      setStatus(`Local Ollama (${result.model || aiModel}) added ${additions.length} parametric draft parts as a separate assembly.${warning}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Local AI draft failed.';
      setStatus(`${message} Start Ollama and the Holo Studio local service if they are not running.`);
    } finally {
      setAiBusy(false);
    }
  }
  function saveProject() {
    try {
      const json = serializeProjectDocument({
        parts,
        workspace: { selected, exploded, refMm, variants, measures, buildEnvelope },
        asset: importedAsset?.projectDataUrl ? { name: importedAsset.name, dataUrl: importedAsset.projectDataUrl, referenceMm: assetReferenceMm, material: assetMaterial, nodeOverrides: assetNodeOverrides, sourceSha256: importedAsset.sourceSha256 } : null
      });
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `holo-studio-project-${new Date().toISOString().replace(/[:.]/g, '-')}.holo.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(importedAsset && !importedAsset.projectDataUrl
        ? 'Project exported without this imported asset or its component edits because the 6 MB JSON embedding limit was exceeded. Use Save portable package to include the original file and edits.'
        : 'Project file exported with the imported asset embedded. Keep the .holo.json file to reopen this workspace later.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save project.');
    }
  }
  async function savePortableProject() {
    try {
      const entries: { name: string; data: Uint8Array }[] = [];
      let assetManifest: any = null;
      if (importedAsset) {
        const sourceBytes = new Uint8Array(await importedAsset.sourceFile.arrayBuffer());
        if (sourceBytes.length > 50 * 1024 * 1024) throw new Error('Imported source exceeds the 50 MB package asset limit.');
        if (importedAsset.sourceSha256) {
          const digest = await globalThis.crypto.subtle.digest('SHA-256', sourceBytes);
          const currentHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
          if (currentHash !== importedAsset.sourceSha256) throw new Error('Source file changed after import; refusing to package mismatched geometry.');
        }
        const externalPath = `assets/source.${importedAsset.format}`;
        assetManifest = {
          name: importedAsset.name,
          externalPath,
          referenceMm: assetReferenceMm,
          material: assetMaterial,
          nodeOverrides: assetNodeOverrides,
          sourceSha256: importedAsset.sourceSha256
        };
        entries.push({ name: externalPath, data: sourceBytes });
      }
      const manifest = serializeProjectDocument({
        parts,
        workspace: { selected, exploded, refMm, variants, measures, buildEnvelope },
        asset: assetManifest
      });
      entries.unshift({ name: 'project.holo.json', data: new TextEncoder().encode(manifest) });
      const archive = createStoredZip(entries);
      const blob = new Blob([archive], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `holo-studio-portable-${new Date().toISOString().replace(/[:.]/g, '-')}.holo.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(`Portable project package exported (${(archive.length / 1024 / 1024).toFixed(2)} MB). Original asset and component edits are included.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not create portable project package.');
    }
  }
  async function openProjectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    let candidateAsset: ImportedAsset | null = null;
    try {
      const isPackage = file.name.toLowerCase().endsWith('.holo.zip');
      let project: ReturnType<typeof parseProjectDocument>;
      let restoredFile: File | null = null;
      if (isPackage) {
        if (file.size > PROJECT_PACKAGE_LIMITS.maxPackageBytes) throw new Error('Portable project package exceeds the 60 MB limit.');
        const archive = readStoredZip(new Uint8Array(await file.arrayBuffer()));
        const manifestBytes = archive.get('project.holo.json');
        if (!manifestBytes) throw new Error('Portable package is missing project.holo.json');
        project = parseProjectDocument(new TextDecoder().decode(manifestBytes));
        const expectedEntries = project.asset?.externalPath ? 2 : 1;
        if (archive.size !== expectedEntries) throw new Error('Portable package contains unexpected or missing files.');
        if (project.asset?.externalPath) {
          const assetBytes = archive.get(project.asset.externalPath);
          if (!assetBytes) throw new Error('Portable package is missing its referenced source asset.');
          restoredFile = new File([assetBytes], project.asset.name);
        } else if (project.asset?.dataUrl) {
          restoredFile = fileFromDataUrl(project.asset.name, project.asset.dataUrl);
        }
      } else {
        if (file.size > 10_000_000) throw new Error('Project file exceeds the 10 MB limit. Use a .holo.zip portable package for large assets.');
        project = parseProjectDocument(await file.text());
        if (project.asset?.externalPath) throw new Error('This project references a sidecar asset; open the .holo.zip package that contains it.');
        if (project.asset?.dataUrl) restoredFile = fileFromDataUrl(project.asset.name, project.asset.dataUrl);
      }

      // Validate and parse source geometry, hashes and node overrides before mutating the active workspace.
      const restoredAsset = restoredFile ? await loadLocalAsset(restoredFile) : null;
      candidateAsset = restoredAsset;
      if (restoredAsset && project.asset?.sourceSha256 && restoredAsset.sourceSha256 !== project.asset.sourceSha256) {
        throw new Error('Embedded asset SHA-256 does not match the saved project manifest');
      }
      const restoredNodeBaseState = restoredAsset ? captureNodeBaseState(restoredAsset.root) : new Map();
      if (restoredAsset && project.asset?.nodeOverrides?.length) {
        applyNodeOverrides(restoredAsset.root, project.asset.nodeOverrides);
        Object.assign(restoredAsset, collectMeshStats(restoredAsset.root), { meshBuffers: collectTriangleBuffers(restoredAsset.root) });
      }
      const nextParts = project.scene.parts;
      setHistory([nextParts]);
      setExtent(sceneExtent(nextParts));
      setSelected(project.workspace.selected);
      const selectedPart = nextParts.find((p: any) => p.id === project.workspace.selected);
      setScale(selectedPart?.scale ?? [1, 1, 1]);
      setMaterial(selectedPart?.material ?? 'ABS');
      setExploded(project.workspace.exploded);
      setRefMm(project.workspace.refMm);
      setVariants(project.workspace.variants);
      setVariantId(Math.max(0, ...project.workspace.variants.map((v: any) => v.id)) + 1);
      setMeasures(project.workspace.measures);
      setMeasureId(Math.max(0, ...project.workspace.measures.map((m: any) => m.id)) + 1);
      setBuildEnvelope(project.workspace.buildEnvelope);
      setMeasureMode(false);
      setFirstPoint(null);
      setPrototypeCheck(null);
      setImportedAsset(restoredAsset);
      setAssetNodeOverrides(project.asset?.nodeOverrides ?? []);
      setAssetNodeHistory([project.asset?.nodeOverrides ?? []]);
      setAssetNodeHistoryIndex(0);
      importedNodeBaseState.current = restoredNodeBaseState;
      setImportedRevision(value => value + 1);
      setNodeTreePage(0);
      setNodeTreeQuery('');
      setAssetReferenceMm(project.asset?.referenceMm ?? '');
      setAssetMaterial(project.asset?.material ?? '');
      setSelectedImportedNode('');
      candidateAsset = null;
      setStatus(`Opened ${file.name}. Scene, workspace settings${project.asset ? ' and imported geometry' : ''} restored.`);
    } catch (error) {
      if (candidateAsset && candidateAsset.root !== importedAsset?.root) disposeImportedAsset(candidateAsset.root);
      setStatus(error instanceof Error ? `Could not open project: ${error.message}` : 'Could not open project file.');
    }
  }
  return <main>
    <header className="topbar"><div><h1>Holo Studio</h1><p>Manufacturing R&amp;D workspace</p></div><span className="status-chip">LOCAL PROTOTYPE</span></header>
    <div className="workspace"><section className="work-area">
      <section className="viewport" aria-label="Interactive 3D assembly"><Canvas camera={{position:[3,2,6],fov:42}} onPointerMissed={()=>{if(!measureMode)setSelected('');}}>
        <CameraRig/><ambientLight intensity={1.5}/><directionalLight position={[4,5,5]} intensity={2}/><gridHelper args={[12,12,'#234c66','#183346']} position={[0,-3,0]}/>
        {importedAsset&&<primitive object={importedAsset.root} onPointerDown={(e:any)=>{e.stopPropagation();setSelectedImportedNode(e.object.uuid);setStatus(`Selected ${e.object.name || e.object.type} in ${importedAsset.name}.`);}}/>}{selectedImportedObject&&<SelectionBounds object={selectedImportedObject}/>}{!importedAsset && parts.map((p,i)=><mesh key={p.id} position={explodedPosition(p,i,parts.length,exploded) as V3} scale={(p.id===selected?scale:(p.scale??[1,1,1])) as V3} onPointerDown={(e:any)=>pointDown(e,p)} onPointerUp={pointUp} onPointerCancel={pointCancel}>
          {p.shape==='box'?<boxGeometry args={p.size as V3}/>:p.shape==='sphere'?<sphereGeometry args={[p.size[0]/2,32,24]}/>:<cylinderGeometry args={[p.size[0]/2,p.size[2]/2,p.size[1],32]}/>}<meshStandardMaterial color={selected===p.id?'#ffce61':p.color} transparent opacity={p.id==='body'?.45:1}/>
        </mesh>)}
        {firstPoint&&<mesh position={firstPoint}><sphereGeometry args={[.05,10,8]}/><meshBasicMaterial color="#ffce61"/></mesh>}
        {measures.map(m=><group key={m.id}><MeasureLine a={m.a} b={m.b}/><mesh position={m.a}><sphereGeometry args={[.04,10,8]}/><meshBasicMaterial color="#ffce61"/></mesh><mesh position={m.b}><sphereGeometry args={[.04,10,8]}/><meshBasicMaterial color="#ffce61"/></mesh></group>)}
      </Canvas><div className="viewport-label">{measureMode?'MEASURE · CLICK TWO POINTS':exploded?'EXPLODED ASSEMBLY':'ASSEMBLED VIEW'} · DRAG TO ORBIT</div></section>
      <nav className="toolbar"><button onClick={()=>assetFileInput.current?.click()}>Import 3D model</button><input ref={assetFileInput} type="file" accept=".glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json,model/obj,model/stl" onChange={importAssetFile} hidden/><button onClick={saveProject}>Save project</button><button className="secondary" id="save-portable-project" onClick={savePortableProject}>Save portable package</button><button onClick={()=>projectFileInput.current?.click()}>Open project</button><input ref={projectFileInput} type="file" accept=".json,.holo.json,.holo.zip,application/json,application/zip" onChange={openProjectFile} hidden/><button disabled={measureMode} onClick={()=>{setExploded(!exploded);clearMeasures();}}>{exploded?'Assemble':'Explode'}</button><button className={measureMode?'active':''} onClick={()=>{setMeasureMode(!measureMode);setFirstPoint(null);if(!measureMode){setExploded(false);setStatus('Click two surface points on the assembled model.');}}}>{measureMode?'Stop measuring':'Measure'}</button><button disabled={!selected||measureMode} onClick={()=>{const p=parts.find(x=>x.id===selected);if(!p)return;const pos=[...p.position];pos[0]+=.25;setHistory([...history,applyEdit(parts,{type:'move',id:selected,position:pos})]);clearMeasures();}}>Move selected</button><button disabled={history.length<2||measureMode} onClick={undo}>Undo</button><button onClick={loadDraft}>Load local draft</button></nav>
      <div className="status-line" role="status">{status}</div>
    </section>
    <aside className="side-panel">
      {importedAsset&&<section className="panel-section"><div className="section-heading"><h2>Imported asset</h2><button className="secondary small" onClick={()=>{setImportedAsset(null);setSelectedImportedNode('');setAssetNodeOverrides([]);setAssetNodeHistory([[]]);setAssetNodeHistoryIndex(0);importedNodeBaseState.current=new Map();setImportedRevision(value=>value+1);setNodeTreePage(0);setNodeTreeQuery('');setStatus('Removed imported asset from the viewport.');}}>Remove</button></div><b>{importedAsset.name}</b><p className="muted">{importedAsset.format.toUpperCase()} · {(importedAsset.fileSize/1024/1024).toFixed(2)} MB</p><p className="muted" title={importedAsset.sourceSha256}>SHA-256 · {importedAsset.sourceSha256 ? importedAsset.sourceSha256.slice(0,16) + '…' : 'Unavailable in this browser context'}</p><div className="metric-grid"><div><small>{assetMmPerUnit ? 'Dimensions · mm' : 'Dimensions · source units'}</small><b>{importedMetrics?.dimensionsMm.map(v=>v.toFixed(3)).join(' × ')}</b></div><div><small>Meshes / nodes</small><b>{importedAsset.meshCount} / {importedAsset.nodeCount}</b></div><div><small>Vertices</small><b>{importedAsset.vertexCount.toLocaleString()}</b></div><div><small>Triangles</small><b>{importedAsset.triangleCount.toLocaleString()}</b></div><div><small>Surface area · {assetMmPerUnit ? 'mm²' : 'source units²'}</small><b>{importedMetrics?.surfaceAreaMm2.toFixed(3)}</b></div><div><small>Enclosed volume · {assetMmPerUnit ? 'mm³' : 'source units³'}</small><b>{importedMetrics?.volumeMm3 === null ? 'Unavailable' : importedMetrics?.volumeMm3.toFixed(3)}</b></div><div><small>Estimated mass</small><b>{importedMetrics?.massGrams === null ? 'Unavailable' : importedMetrics?.massGrams?.toFixed(2) + ' g'}</b></div></div><label className="field-label" htmlFor="asset-reference">Known longest side of source model (mm) · optional calibration<input id="asset-reference" type="number" min="0.01" max="5000" step="0.01" value={assetReferenceMm} onChange={e=>setAssetReferenceMm(e.target.value)} /></label><p className="muted">Calibration uses the original file dimensions. Component transforms update assembly measurements without redefining source units.</p><label className="field-label" htmlFor="asset-material">Material density · optional<select id="asset-material" value={assetMaterial} onChange={e=>setAssetMaterial(e.target.value)}><option value="">Unknown material</option>{Object.entries(MATERIALS).map(([key,value])=><option key={key} value={key}>{key} · {value.density} g/cm³</option>)}</select></label><p className="muted">Selected node: {selectedImportedObject ? (selectedImportedObject.name || selectedImportedObject.type) : 'Click a mesh in the viewport'}{selectedImportedObject?.parent ? ` · parent: ${selectedImportedObject.parent.name || selectedImportedObject.parent.type}` : ''}</p><p className="muted">Topology: {importedMetrics?.edgeClosed ? 'closed edges' : 'open/non-manifold edges'} · {importedMetrics?.consistentWinding ? 'consistent winding' : 'winding not verified'}</p><p className="muted">Source units: {assetMmPerUnit ? 'user-calibrated to the supplied reference' : 'unspecified'} · visual fit scale: {importedAsset.fitScale.toFixed(5)}×</p>{importedMetrics?.warnings.map((warning,i)=><p className="muted" key={i}>• {warning}</p>)}{importedAsset.warnings.map((warning,i)=><p className="muted" key={`import-${i}`}>• {warning}</p>)}</section>}
      {importedAsset&&<section className="panel-section"><h2>Component hierarchy</h2><p className="muted">Select a node here or click it in the viewport. The source hierarchy is preserved. Select a node to change its visibility or local transform.</p><input id="node-tree-search" type="search" placeholder="Search component names…" value={nodeTreeQuery} onChange={event=>{setNodeTreeQuery(event.target.value);setNodeTreePage(0);}}/><div className="import-tree">{nodeTreePageRows.map(node=><button key={node.uuid} data-node-path={node.path} data-visible={node.visible} className={selectedImportedNode===node.uuid?'selected':''} style={{paddingLeft:8+node.depth*12}} onClick={()=>setSelectedImportedNode(node.uuid)} title={node.label}>{node.mesh?'◈':'▸'} {node.visible?'':'[hidden] '}{node.label}</button>)}</div>{filteredImportedNodeRows.length===0&&<p className="muted">No components match this search.</p>}{filteredImportedNodeRows.length>100&&<div className="button-row"><button className="secondary" disabled={nodeTreePage===0} onClick={()=>setNodeTreePage(page=>Math.max(0,page-1))}>Previous</button><small>{nodeTreePage+1} / {nodeTreePageCount}</small><button className="secondary" disabled={nodeTreePage+1>=nodeTreePageCount} onClick={()=>setNodeTreePage(page=>Math.min(nodeTreePageCount-1,page+1))}>Next</button></div>}<p className="muted">Showing {nodeTreePageRows.length} of {filteredImportedNodeRows.length} matching nodes · {importedNodeRows.length} total.</p></section>}{importedAsset&&<section className="panel-section"><h2>Bill of materials · draft</h2><p className="muted">Mesh-level quantity schedule. Instanced meshes contribute one quantity per instance; hidden components remain included. Material is user-selected and no part cost is inferred.</p><div className="metric-grid"><div><small>Mesh nodes</small><b>{importedBomSummary.components}</b></div><div><small>Effective quantity</small><b>{importedBomSummary.quantity}</b></div><div><small>Triangles</small><b>{importedBomSummary.triangles.toLocaleString()}</b></div><div><small>Material</small><b>{assetMaterial || 'Unspecified'}</b></div></div><button id="bom-export" className="secondary" disabled={!importedBomRows.length} onClick={exportImportedBomCsv}>Export BOM CSV</button><div className="bom-table"><table><thead><tr><th>Component</th><th>Qty</th><th>Triangles</th><th>Visibility</th></tr></thead><tbody>{importedBomRows.map(row=><tr key={row.path}><td title={row.path}>{row.component}</td><td>{row.quantity}</td><td>{row.triangles.toLocaleString()}</td><td>{row.visible?'Visible':'Hidden'}</td></tr>)}</tbody></table></div></section>}{selectedImportedObject&&<section className="panel-section"><h2>Selected component controls</h2><p className="muted">{selectedImportedObject.name || selectedImportedObject.type}{selectedImportedObject.type==='InstancedMesh'?' · transforms affect all instances':''}</p><button id="node-visibility-toggle" className="secondary" onClick={toggleSelectedNodeVisibility}>{selectedImportedObject.visible?'Hide selected node':'Show selected node'}</button><div className="node-transform-grid"><div><b>Position</b>{(['X','Y','Z'] as const).map((axis,index)=><label className="field-label" key={axis}>{axis}<input id={`node-position-${axis.toLowerCase()}`} type="number" value={nodeTransformDraft.position[index]} onChange={event=>updateNodeTransformDraft('position',index,event.target.value)}/></label>)}</div><div><b>Rotation · degrees</b>{(['X','Y','Z'] as const).map((axis,index)=><label className="field-label" key={axis}>{axis}<input id={`node-rotation-${axis.toLowerCase()}`} type="number" value={nodeTransformDraft.rotationDeg[index]} onChange={event=>updateNodeTransformDraft('rotationDeg',index,event.target.value)}/></label>)}</div><div><b>Scale</b>{(['X','Y','Z'] as const).map((axis,index)=><label className="field-label" key={axis}>{axis}<input id={`node-scale-${axis.toLowerCase()}`} type="number" min="0.001" max="1000" step="0.1" value={nodeTransformDraft.scale[index]} onChange={event=>updateNodeTransformDraft('scale',index,event.target.value)}/></label>)}</div></div><button id="node-transform-apply" onClick={applySelectedNodeTransform}>Apply component transform</button><div className="button-row"><button id="node-edit-undo" className="secondary" disabled={assetNodeHistoryIndex===0} onClick={undoImportedNodeEdit}>Undo</button><button id="node-edit-redo" className="secondary" disabled={assetNodeHistoryIndex+1>=assetNodeHistory.length} onClick={redoImportedNodeEdit}>Redo</button><button id="node-edit-reset" className="secondary" disabled={!selectedNodeHasOverride} onClick={resetSelectedNode}>Reset</button></div></section>}
      <section className="panel-section"><h2>Local AI part draft</h2><p className="muted">Uses Ollama on this computer. Generates a rough parametric assembly from boxes, spheres, cylinders and tapered frustums; no cloud API or CAD-grade geometry.</p><label className="field-label" htmlFor="ai-model">Local model</label><select id="ai-model" value={aiModel} onChange={event=>setAiModel(event.target.value)}><option value="llama3.1:latest">llama3.1:latest</option><option value="gemma3:4b">gemma3:4b</option></select><label className="field-label" htmlFor="ai-prompt">Describe the component or assembly</label><textarea id="ai-prompt" rows={3} maxLength={1000} placeholder="Example: a two-part shaft coupling with a central spacer and two end collars" value={aiPrompt} onChange={event=>setAiPrompt(event.target.value)} /><button id="ai-generate" disabled={aiBusy || !aiPrompt.trim()} onClick={generateLocalAIDraft}>{aiBusy?'Generating locally…':'Generate local draft'}</button><p className="muted">Requires Ollama at 127.0.0.1:11434 and the local service at 127.0.0.1:8000. Verify all dimensions and interfaces.</p></section>
      <section className="panel-section"><h2>Assembly</h2><label className="field-label" htmlFor="part-select">Selected component</label><select id="part-select" value={selected} onChange={(e:ChangeEvent<HTMLSelectElement>)=>selectPart(e.target.value)}><option value="">Select a component</option>{parts.map(p=><option key={p.id}>{p.id}</option>)}</select>
        <label className="field-label" htmlFor="ref-mm">Known longest side (mm)</label><input id="ref-mm" type="number" min="1" max="5000" value={refMm} onChange={(e:ChangeEvent<HTMLInputElement>)=>{setRefMm(Math.min(5000,Math.max(1,Number(e.target.value)||1)));clearMeasures();}}/><p className="muted">Calibration: {factor.toFixed(2)} mm per scene unit. Enter a real dimension.</p></section>
      {part&&metrics&&original?<section className="panel-section"><h2>Part inspector · {selected}</h2><div className="metric-grid"><div><small>Geometry</small><b>{(part.shape??'frustum').toUpperCase()}</b></div><div><small>Dimensions · X × Y × Z</small><b>{metrics.dimensions.map(v=>v.toFixed(1)).join(' × ')} mm</b></div><div><small>Volume</small><b>{(metrics.volume/1000).toFixed(2)} cm³</b></div><div><small>Estimated mass</small><b>{metrics.mass.toFixed(2)} g</b></div><div><small>Density</small><b>{metrics.density.toFixed(2)} g/cm³</b></div></div>
        <label className="field-label" htmlFor="material">Material</label><select id="material" value={material} onChange={(e:ChangeEvent<HTMLSelectElement>)=>setMaterial(e.target.value)}>{Object.entries(MATERIALS).map(([k,v])=><option key={k} value={k}>{k}</option>)}</select>
        <p className="muted">What-if scale · visual preview only</p>{(['X','Y','Z'] as const).map((a,i)=><label className="scale-row" key={a}><span>{a}</span><input aria-label={`Scale ${a}`} type="range" min="50" max="200" step="5" value={scale[i]*100} onChange={(e:ChangeEvent<HTMLInputElement>)=>{setScale(scale.map((v,j)=>j===i?Number(e.target.value)/100:v) as V3);clearMeasures();}}/><b>{scale[i]*100}%</b></label>)}
        <div className="button-row"><button onClick={commit}>Apply changes</button><button className="secondary" onClick={reset}>Reset</button></div><h3>Variant comparison</h3>
        <div className="variant-row"><div><b>Original</b><small>{original.dimensions.map(v=>v.toFixed(1)).join(' × ')} mm · {original.mass.toFixed(2)} g</small></div><button className="secondary small" onClick={()=>{setScale([1,1,1]);setMaterial(part.material??'ABS');clearMeasures();}}>Preview</button></div>
        <div className="variant-save"><input aria-label="Variant name" placeholder="Name this variant" value={variantName} onChange={(e:ChangeEvent<HTMLInputElement>)=>setVariantName(e.target.value)}/><button className="secondary" onClick={saveVariant}>Save</button></div>
        {saved.map(v=>{const currentVariant=partMetrics(part,factor,v.scale,v.material);const d=original.mass?(currentVariant.mass/original.mass-1)*100:0;return <div className="variant-row" key={v.id}><div><b>{v.name}</b><small>{currentVariant.dimensions.map(n=>n.toFixed(1)).join(' × ')} mm · {currentVariant.mass.toFixed(2)} g · {d>=0?'+':''}{d.toFixed(1)}%</small></div><button className="secondary small" onClick={()=>{setScale(v.scale);setMaterial(v.material);clearMeasures();}}>Preview</button></div>;})}
        <p className="muted">Variants are session-only snapshots. Apply changes to add a revision to undo history.</p></section>:<section className="panel-section"><h2>Part inspector</h2><p className="muted">Select a component in the 3D view or Assembly list.</p></section>}
      <section className="panel-section"><div className="section-heading"><h2>Measurements</h2><button className="secondary small" onClick={clearMeasures}>Clear</button></div><p className="muted">Enable Measure, then click two points on the assembled model.</p>{firstPoint&&<p className="measurement-pending">First point captured · waiting for second</p>}{measures.length?<ol>{measures.map(m=><li key={m.id}>{m.mm.toFixed(2)} mm</li>)}</ol>:<p className="muted">No measurements yet.</p>}</section>
      <section className="panel-section"><h2>Prototype checks · preliminary</h2><p className="muted">Enter the usable build envelope of a specific machine. Values are in millimetres; no printer profile is assumed.</p>
        {(['x','y','z'] as const).map(axis=><label className="field-label" key={axis} htmlFor={`envelope-${axis}`}>Build envelope {axis.toUpperCase()} (mm)<input id={`envelope-${axis}`} type="number" min="0.01" step="0.1" value={buildEnvelope[axis]} onChange={e=>setBuildEnvelope({...buildEnvelope,[axis]:e.target.value})}/></label>)}
        <label className="field-label" htmlFor="min-feature">Minimum external feature (mm) · optional<input id="min-feature" type="number" min="0.01" step="0.01" value={minFeatureMm} onChange={e=>setMinFeatureMm(e.target.value)} /></label>
        <button className="secondary" onClick={runPrototypeCheck}>Run preliminary checks</button>
        {prototypeCheck&&<div className="muted" role="status"><p><b>Result: {prototypeCheck.status.toUpperCase()}</b></p><p>Assembly bounds: {prototypeCheck.bounds.dimensions.map((v:number)=>v.toFixed(1)).join(' × ')} mm (X × Y × Z)</p>{prototypeCheck.checks.map((check:any)=><div key={check.id}><b>{check.id === 'build-envelope' ? 'Build envelope' : 'Minimum feature'}: {check.status}</b><p>{check.summary}</p>{check.axes?.map((axis:any)=><p key={axis.axis}>{axis.axis.toUpperCase()}: {axis.actualMm.toFixed(1)} / {axis.limitMm.toFixed(1)} mm · margin {axis.marginMm.toFixed(1)} mm</p>)}{check.features?.filter((feature:any)=>!feature.passes).map((feature:any)=><p key={feature.partId}>{feature.partId}: {feature.estimatedMinimumMm.toFixed(2)} mm estimated · below threshold</p>)}</div>)}<p>Primitive-proxy screening only. Not slicer, CAD or manufacturability validation.</p></div>}
      </section>
    </aside></div>
    <footer className="disclaimer">Prototype estimates only: parametric parts use box, sphere, cylinder or frustum primitives. Mass is calculated from the displayed primitive and selected density. This is not CAD validation, stress analysis, tolerance checking or manufacturing approval.</footer>
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
