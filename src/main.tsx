import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { createGestureSession, createLandmarkSmoother } from './gestures.mjs';
import { createHandTracker } from './handTracking';
import type { HandTracker, Landmark } from './handTracking';
import { pen } from './scene.mjs';
import { MATERIALS, partMetrics, sceneExtent } from './manufacturing.mjs';
import { loadLocalAsset, type ImportedAsset } from './assetLoader';
import { disposeImportedAsset } from './assetLifecycle.mjs';
import { analyzeTriangleMesh } from './meshAnalysis.mjs';
import { buildImportedBom, importedBomTotals, serializeImportedBomCsv } from './bom.mjs';
import { parseProjectDocument, serializeProjectDocument } from './projectStore.mjs';
import { createStoredZip, readStoredZip, PROJECT_PACKAGE_LIMITS } from './projectPackage.mjs';
import { applyNodeOverrides, captureNodeBaseState, getObjectPath } from './assetOverrides.mjs';
import { validateParts as validateLegacyParts } from './scene.mjs';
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

type GestureStatus = 'off' | 'starting' | 'active' | 'error';

function safePartMetrics(part: any, mmPerUnit: number, scale: [number, number, number], material: string) {
  try { return partMetrics(part, mmPerUnit, scale, material); } catch { return null; }
}

function safeAnalyzeMesh(asset: ImportedAsset, mmPerUnit: number | null, material: string) {
  try {
    return analyzeTriangleMesh(asset.meshBuffers as any, {
      mmPerUnit: mmPerUnit ?? 1,
      densityGPerCm3: mmPerUnit !== null && material ? (MATERIALS as any)[material]?.density : undefined,
    } as any);
  } catch { return null; }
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

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const clampGesture = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

function pickPartAt(ndc: [number, number], camera: THREE.Camera, scene: THREE.Scene): string | null {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc[0], ndc[1]), camera);
  const meshes = scene.children.filter((object) => object.type === 'Mesh' && object.name);
  return raycaster.intersectObjects(meshes, false)[0]?.object.name ?? null;
}

function SceneRig({ gestureRef }: { gestureRef: React.MutableRefObject<{ camera: THREE.Camera | null; scene: THREE.Scene | null }> }) {
  const { camera, scene } = useThree();
  useEffect(() => {
    gestureRef.current.camera = camera;
    gestureRef.current.scene = scene;
  }, [camera, scene, gestureRef]);
  return null;
}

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
  const [refMm, setRefMm] = useState(140);
  const [partScale, setPartScale] = useState<[number, number, number]>([1, 1, 1]);
  const [partMaterial, setPartMaterial] = useState('ABS');
  const [variants, setVariants] = useState<any[]>([]);
  const [variantName, setVariantName] = useState('');
  const [importedAsset, setImportedAsset] = useState<ImportedAsset | null>(null);
  const [selectedAssetNode, setSelectedAssetNode] = useState('');
  const [assetOverrides, setAssetOverrides] = useState<any[]>([]);
  const [assetRevision, setAssetRevision] = useState(0);
  const [assetRefMm, setAssetRefMm] = useState('');
  const [assetMaterial, setAssetMaterial] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiModel, setAiModel] = useState('llama3.1:latest');
  const [aiBusy, setAiBusy] = useState(false);
  const assetInputRef = useRef<HTMLInputElement | null>(null);
  const projectInputRef = useRef<HTMLInputElement | null>(null);
  const importedBaseStateRef = useRef<Map<string, any>>(new Map());
  const previousAssetRootRef = useRef<any>(null);
  const [gestureStatus, setGestureStatus] = useState<GestureStatus>('off');
  const [reticle, setReticle] = useState<[number, number] | null>(null);
  const [gesturePreview, setGesturePreview] = useState<any | null>(null);
  const gestureSceneRef = useRef<{ camera: THREE.Camera | null; scene: THREE.Scene | null }>({ camera: null, scene: null });
  const gestureStateRef = useRef<{ pinchEntity: string; startNDC: [number, number] | null; startTranslation: [number, number, number] | null }>({ pinchEntity: '', startNDC: null, startTranslation: null });
  const trackerRef = useRef<HandTracker | null>(null);
  const smootherRef = useRef(createLandmarkSmoother());
  const sessionRef = useRef(createGestureSession());
  const sceneRef = useRef<any>(null);
  const previewRef = useRef<any>(null);

  const commitGesturePreview = useCallback(() => {
    if (previewRef.current) setHistory((currentHistory: any[]) => [...currentHistory, previewRef.current]);
    previewRef.current = null;
    setGesturePreview(null);
  }, []);

  const cancelGesturePreview = useCallback(() => {
    gestureStateRef.current = { pinchEntity: '', startNDC: null, startTranslation: null };
    previewRef.current = null;
    setGesturePreview(null);
  }, []);

  const handleGestureLandmarks = useCallback((landmarks: Landmark[] | null) => {
    const smoothed = landmarks ? smootherRef.current(landmarks) : smootherRef.current(null);
    const event = sessionRef.current(smoothed) as { type: string; ndc?: [number, number] } | null;
    if (!event) return;
    const state = gestureStateRef.current;
    const pick = (ndc?: [number, number]) => {
      const { camera, scene } = gestureSceneRef.current;
      return ndc && camera && scene ? pickPartAt(ndc, camera, scene) : null;
    };
    switch (event.type) {
      case 'point':
        if (event.ndc) setReticle(event.ndc);
        break;
      case 'select-candidate': {
        const id = pick(event.ndc) ?? '';
        if (id) { setSelected(id); setStatus(`Selected ${id} by gesture.`); }
        break;
      }
      case 'pinch-start': {
        const id = pick(event.ndc) ?? '';
        if (id && event.ndc) {
          state.pinchEntity = id;
          state.startNDC = event.ndc;
          state.startTranslation = null;
          setSelected(id);
          setStatus(`Grabbed ${id} - move your hand, then release the pinch to drop.`);
        }
        break;
      }
      case 'pinch-move': {
        if (event.ndc) setReticle(event.ndc);
        if (state.pinchEntity && state.startNDC && state.startTranslation && event.ndc && sceneRef.current) {
          const dx = clampGesture((event.ndc[0] - state.startNDC[0]) * 3, -3, 3);
          const dy = clampGesture((event.ndc[1] - state.startNDC[1]) * 3, -3, 3);
          const next = structuredClone(sceneRef.current);
          const entity = next.entities.find((candidate: any) => candidate.id === state.pinchEntity);
          if (entity) {
            entity.transform.translation = [state.startTranslation[0] + dx, state.startTranslation[1] + dy, state.startTranslation[2]];
            previewRef.current = next;
            setGesturePreview(next);
          }
        }
        break;
      }
      case 'pinch-end':
        if (state.pinchEntity) {
          commitGesturePreview();
          setStatus(`Dropped ${state.pinchEntity}.`);
        }
        state.pinchEntity = '';
        state.startNDC = null;
        state.startTranslation = null;
        break;
      case 'open-hand':
        cancelGesturePreview();
        setExploded((current: boolean) => !current);
        setStatus('Open hand - toggled exploded view.');
        break;
      case 'tracking-lost':
        cancelGesturePreview();
        setReticle(null);
        setStatus('Hand tracking lost - preview cancelled.');
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commitGesturePreview, cancelGesturePreview]);

  async function toggleGestures() {
    if (gestureStatus === 'active' || gestureStatus === 'starting') {
      trackerRef.current?.stop();
      trackerRef.current = null;
      cancelGesturePreview();
      setReticle(null);
      setGestureStatus('off');
      setStatus('Camera gestures off. Mouse and keyboard controls remain available.');
      return;
    }
    setGestureStatus('starting');
    setStatus('Starting hand tracking - camera stays on this device...');
    try {
      const tracker = createHandTracker();
      trackerRef.current = tracker;
      await tracker.start(handleGestureLandmarks);
      setGestureStatus('active');
      setStatus('Hand tracking active. Point to aim, dwell or pinch to select, pinch-drag to move, open hand to toggle explode.');
    } catch {
      trackerRef.current = null;
      setGestureStatus('error');
      setStatus('Could not start the camera. Check browser permission - mouse and keyboard controls still work.');
    }
  }

  useEffect(() => () => { trackerRef.current?.stop(); }, []);
  const scene = gesturePreview ?? history[history.length - 1];
  sceneRef.current = scene;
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
  const legacyParts = useMemo(
    () => parts.map((part: any) => ({ id: part.id, size: part.attributes.legacySize, position: part.transform.translation, shape: part.attributes.shape ?? 'frustum', scale: part.id === selected ? partScale : (part.transform.scale ?? [1, 1, 1]), material: part.id === selected ? partMaterial : (part.attributes.material ?? 'ABS'), color: materialsById.get(part.materialRefs?.[0])?.baseColor ?? '#aab9c4' })),
    [parts, selected, partScale, partMaterial, materialsById]
  );
  const sceneExtentValue = useMemo(() => { try { return sceneExtent(legacyParts); } catch { return 0; } }, [legacyParts]);
  const mmPerUnit = sceneExtentValue > 0 ? refMm / sceneExtentValue : 0;
  const selectedLegacy = legacyParts.find((part: any) => part.id === selected) ?? null;
  const selectedMetrics = selectedLegacy && mmPerUnit > 0 ? safePartMetrics(selectedLegacy, mmPerUnit, partScale, partMaterial) : null;
  const originalMetrics = selectedLegacy && mmPerUnit > 0 ? safePartMetrics(selectedLegacy, mmPerUnit, [1, 1, 1], selectedLegacy.material) : null;
  const assetMmPerUnit = importedAsset && assetRefMm.trim() && Number.isFinite(Number(assetRefMm)) && Number(assetRefMm) > 0 ? Number(assetRefMm) / Math.max(...importedAsset.dimensions) : null;
  const assetMetrics = useMemo(() => importedAsset ? safeAnalyzeMesh(importedAsset, assetMmPerUnit, assetMaterial) : null, [importedAsset, assetMmPerUnit, assetMaterial, assetRevision]);
  const assetBomRows = useMemo(() => importedAsset ? buildImportedBom(importedAsset.root) : [], [importedAsset, assetRevision]);
  const assetBomSummary = useMemo(() => importedBomTotals(assetBomRows), [assetBomRows]);
  useEffect(() => {
    const nextRoot = importedAsset?.root ?? null;
    const previousRoot = previousAssetRootRef.current;
    if (previousRoot && previousRoot !== nextRoot) disposeImportedAsset(previousRoot);
    previousAssetRootRef.current = nextRoot;
  }, [importedAsset?.root]);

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

  function applyPartScale() {
    if (!selected) return;
    try {
      const next = applySceneCommand(scene, { type: 'entity.scale', entityId: selected, factors: partScale });
      setHistory([...history, next]);
      setStatus('Scale applied as an undoable scene revision.');
    } catch {
      setStatus('Could not apply scale. The scale command may not be supported for this entity.');
    }
  }

  function saveVariant() {
    if (!selectedMetrics || !selected) return;
    const name = variantName.trim() || `Variant ${variants.length + 1}`;
    setVariants([...variants, { id: Date.now(), name, part: selected, scale: [...partScale], material: partMaterial, dims: [...selectedMetrics.dimensions], mass: selectedMetrics.mass }]);
    setVariantName('');
    setStatus(`Saved ${name} for comparison; it is not applied yet.`);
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

  async function importAssetFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setStatus(`Validating and loading ${file.name}…`);
    try {
      const asset = await loadLocalAsset(file);
      setImportedAsset(asset);
      setAssetOverrides([]);
      importedBaseStateRef.current = captureNodeBaseState(asset.root);
      setAssetRevision((value) => value + 1);
      setAssetRefMm('');
      setAssetMaterial('');
      setSelectedAssetNode('');
      setStatus(`Loaded ${asset.name}: ${asset.meshCount} meshes, ${asset.triangleCount.toLocaleString()} triangles. Source units remain unspecified.`);
    } catch (error) {
      setStatus(error instanceof Error ? `Import failed: ${error.message}` : 'Import failed.');
    }
  }

  function removeImportedAsset() {
    if (importedAsset) disposeImportedAsset(importedAsset.root);
    previousAssetRootRef.current = null;
    setImportedAsset(null);
    setSelectedAssetNode('');
    setAssetOverrides([]);
    setStatus('Removed imported asset from the viewport.');
  }

  function exportBomCsv() {
    if (!importedAsset) return;
    try {
      const csv = serializeImportedBomCsv(assetBomRows, assetMaterial || 'Unspecified');
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${importedAsset.name.replace(/[^a-z0-9._-]+/gi, '-')}-bom.csv`);
      setStatus(`Draft BOM exported: ${assetBomSummary.quantity} mesh instances across ${assetBomSummary.components} mesh nodes.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not export the BOM.');
    }
  }

  async function generateLocalAIDraft() {
    if (!aiPrompt.trim() || aiBusy) return;
    setAiBusy(true);
    setStatus('Sending the design brief to the local service…');
    try {
      const response = await fetch('/api/draft', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: aiPrompt.trim(), model: aiModel }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Local draft service returned HTTP ${response.status}`);
      const draftedParts = validateLegacyParts(result.parts);
      const offset = (sceneExtentValue || 0) + 2;
      const prefix = `ai${Date.now()}`;
      const additions = draftedParts.map((draft: any) => ({ ...draft, id: `${prefix}-${draft.id}`, position: [draft.position[0] + offset, draft.position[1], draft.position[2]] }));
      const nextParts = validateLegacyParts([...legacyParts, ...additions]);
      const nextScene = convertLegacyPartsToScene(nextParts);
      setHistory([...history, nextScene]);
      setSelected(`legacy-part-${legacyParts.length}-${additions[0].id}`);
      setExploded(false);
      setAiPrompt('');
      setStatus(`Local draft added ${additions.length} parametric part(s) as a separate assembly. Dimensions are illustrative — verify independently.`);
    } catch (error) {
      setStatus(`${error instanceof Error ? error.message : 'Local AI draft failed.'} Start the local scene service (and Ollama if configured) first.`);
    } finally { setAiBusy(false); }
  }

  function saveProject() {
    try {
      const json = serializeProjectDocument({
        parts: legacyParts,
        workspace: { selected, exploded, refMm, variants, measures: [], buildEnvelope: { x: '', y: '', z: '' } },
        asset: importedAsset?.projectDataUrl ? { name: importedAsset.name, dataUrl: importedAsset.projectDataUrl, referenceMm: assetRefMm, material: assetMaterial, nodeOverrides: assetOverrides, sourceSha256: importedAsset.sourceSha256 } : null,
      });
      downloadBlob(new Blob([json], { type: 'application/json' }), `holo-studio-project-${new Date().toISOString().replace(/[:.]/g, '-')}.holo.json`);
      setStatus(importedAsset && !importedAsset.projectDataUrl ? 'Project exported without this imported asset (over the 6 MB embed limit). Use Save portable package to include the original file.' : 'Project file exported with the imported asset embedded.');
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
          const currentHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
          if (currentHash !== importedAsset.sourceSha256) throw new Error('Source file changed after import; refusing to package mismatched geometry.');
        }
        const externalPath = `assets/source.${importedAsset.format}`;
        assetManifest = { name: importedAsset.name, externalPath, referenceMm: assetRefMm, material: assetMaterial, nodeOverrides: assetOverrides, sourceSha256: importedAsset.sourceSha256 };
        entries.push({ name: externalPath, data: sourceBytes });
      }
      const manifest = serializeProjectDocument({ parts: legacyParts, workspace: { selected, exploded, refMm, variants, measures: [], buildEnvelope: { x: '', y: '', z: '' } }, asset: assetManifest });
      entries.unshift({ name: 'project.holo.json', data: new TextEncoder().encode(manifest) });
      const archive = createStoredZip(entries);
      downloadBlob(new Blob([archive], { type: 'application/zip' }), `holo-studio-portable-${new Date().toISOString().replace(/[:.]/g, '-')}.holo.zip`);
      setStatus(`Portable project package exported (${(archive.length / 1024 / 1024).toFixed(2)} MB). Original asset and component edits are included.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not create portable project package.');
    }
  }

  async function openProjectFile(event: React.ChangeEvent<HTMLInputElement>) {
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
          restoredFile = new File([new Uint8Array(assetBytes)], project.asset.name);
        } else if (project.asset?.dataUrl) restoredFile = fileFromDataUrl(project.asset.name, project.asset.dataUrl);
      } else {
        if (file.size > 10_000_000) throw new Error('Project file exceeds the 10 MB limit. Use a .holo.zip portable package for large assets.');
        project = parseProjectDocument(await file.text());
        if (project.asset?.externalPath) throw new Error('This project references a sidecar asset; open the .holo.zip package that contains it.');
        if (project.asset?.dataUrl) restoredFile = fileFromDataUrl(project.asset.name, project.asset.dataUrl);
      }
      const restoredAsset = restoredFile ? await loadLocalAsset(restoredFile) : null;
      candidateAsset = restoredAsset;
      if (restoredAsset && project.asset?.sourceSha256 && restoredAsset.sourceSha256 !== project.asset.sourceSha256) throw new Error('Embedded asset SHA-256 does not match the saved project manifest');
      const restoredBaseState = restoredAsset ? captureNodeBaseState(restoredAsset.root) : new Map<string, any>();
      if (restoredAsset && project.asset?.nodeOverrides?.length) {
        applyNodeOverrides(restoredAsset.root, project.asset.nodeOverrides);
        Object.assign(restoredAsset, { meshBuffers: restoredAsset.meshBuffers });
      }
      const nextScene = convertLegacyPartsToScene(project.scene.parts);
      setHistory([nextScene]);
      setSelected(project.workspace.selected ? `legacy-part-${project.scene.parts.findIndex((part: any) => part.id === project.workspace.selected)}-${project.workspace.selected}` : '');
      setExploded(project.workspace.exploded);
      setRefMm(project.workspace.refMm);
      setVariants(project.workspace.variants ?? []);
      setImportedAsset(restoredAsset);
      setAssetOverrides(project.asset?.nodeOverrides ?? []);
      importedBaseStateRef.current = restoredBaseState;
      setAssetRevision((value) => value + 1);
      setAssetRefMm(project.asset?.referenceMm ?? '');
      setAssetMaterial(project.asset?.material ?? '');
      setSelectedAssetNode('');
      candidateAsset = null;
      setStatus(`Opened ${file.name}. Scene and workspace settings restored${project.asset ? ' with imported geometry' : ''}.`);
    } catch (error) {
      if (candidateAsset && candidateAsset.root !== importedAsset?.root) disposeImportedAsset(candidateAsset.root);
      setStatus(error instanceof Error ? `Could not open project: ${error.message}` : 'Could not open project file.');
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
      <p>Use WASD or arrow keys to walk and drag the viewport to look around. Click any door panel to open or close it. Stairs, furniture collision and AI reconstruction are not yet available.</p>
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
          <SceneRig gestureRef={gestureSceneRef} />
          <FrameStats onSample={setFrameStats} />
          <ambientLight intensity={1.5} />
          <directionalLight position={[4, 5, 5]} intensity={2} />
          <gridHelper args={[12, 12, '#234c66', '#183346']} position={[0, -3, 0]} />
          {importedAsset && <primitive object={importedAsset.root} onPointerDown={(event: any) => { event.stopPropagation(); setSelectedAssetNode(event.object.uuid); setStatus(`Selected imported component ${event.object.name || event.object.type}.`); }} />}
          {!importedAsset && parts.map((part: any) => {
            const size = part.attributes.legacySize as [number, number, number];
            const position = explodedPositions.get(part.id) ?? part.transform.translation;
            const material = materialsById.get(part.materialRefs?.[0]);
            const shape = part.attributes.shape ?? 'frustum';
            return <mesh
              key={part.id}
              name={part.id}
              position={position as [number, number, number]}
              quaternion={part.transform.rotation as [number, number, number, number]}
              scale={part.transform.scale as [number, number, number]}
              onClick={(event) => { event.stopPropagation(); setSelected(part.id); }}
            >
              {shape === 'box' ? <boxGeometry args={size} /> : shape === 'sphere' ? <sphereGeometry args={[size[0] / 2, 32, 24]} /> : <cylinderGeometry args={[size[0] / 2, size[2] / 2, size[1], 32]} />}
              <meshStandardMaterial
                color={selected === part.id ? '#ffce61' : material?.baseColor ?? '#aab9c4'}
                transparent
                opacity={part.name === 'body' ? 0.45 : 1}
              />
            </mesh>;
          })}
        </Canvas>
        {gestureStatus === 'active' && reticle && (
          <div className="reticle" aria-hidden="true" style={{ left: `${(reticle[0] + 1) * 50}%`, top: `${(1 - reticle[1]) * 50}%` }} />
        )}
        {gesturePreview && <div className="preview-badge">Preview — release pinch to commit, tracking loss cancels</div>}
      </section>
      <aside className="workspace-panel inspector-panel">
        <h2>Inspector</h2>
        <label className="field-label" htmlFor="ref-mm">Known longest side (mm)</label>
        <input id="ref-mm" type="number" min="1" max="5000" value={refMm} onChange={(event) => setRefMm(Math.min(5000, Math.max(1, Number(event.target.value) || 1)))} />
        <p className="muted">Calibration: {mmPerUnit > 0 ? `${mmPerUnit.toFixed(2)} mm per scene unit` : 'unavailable'} — enter a real dimension.</p>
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
          {selectedMetrics && originalMetrics ? <div className="metric-grid">
            <div><small>Geometry</small><b>{String(selectedMetrics.shape).toUpperCase()}</b></div>
            <div><small>Dimensions X × Y × Z (mm)</small><b>{selectedMetrics.dimensions.map((value: number) => value.toFixed(1)).join(' × ')}</b></div>
            <div><small>Volume</small><b>{(selectedMetrics.volume / 1000).toFixed(2)} cm³</b></div>
            <div><small>Estimated mass</small><b>{selectedMetrics.mass.toFixed(2)} g</b></div>
            <div><small>Density</small><b>{selectedMetrics.density.toFixed(2)} g/cm³</b></div>
            <div><small>Original mass</small><b>{originalMetrics.mass.toFixed(2)} g</b></div>
          </div> : <p className="muted">Primitive metrics unavailable — check calibration/material.</p>}
          <label className="field-label" htmlFor="part-material">Material</label>
          <select id="part-material" value={partMaterial} onChange={(event) => setPartMaterial(event.target.value)}>{Object.entries(MATERIALS).map(([name, info]: any) => <option key={name} value={name}>{name} · {info.density} g/cm³</option>)}</select>
          <p className="muted">What-if scale — visual preview only, applied via Move/Undo revisions after you commit with Apply scale</p>
          {(['X', 'Y', 'Z'] as const).map((axis, index) => (
            <label className="scale-row" key={axis}><span>{axis}</span><input aria-label={`Scale ${axis}`} type="range" min="50" max="200" step="5" value={partScale[index] * 100} onChange={(event) => setPartScale(partScale.map((value, axisIndex) => axisIndex === index ? Number(event.target.value) / 100 : value) as [number, number, number])} /><b>{partScale[index] * 100}%</b></label>
          ))}
          <div className="button-row">
            <button onClick={applyPartScale}>Apply scale</button>
            <button className="secondary" onClick={() => { setPartScale([1, 1, 1]); setPartMaterial(selectedLegacy?.material ?? 'ABS'); }}>Reset</button>
          </div>
          <h3>Variant comparison</h3>
          <div className="variant-save"><input aria-label="Variant name" placeholder="Name this variant" value={variantName} onChange={(event) => setVariantName(event.target.value)} /><button onClick={saveVariant}>Save</button></div>
          {variants.filter((variant: any) => variant.part === selected).map((variant: any) => (
            <div className="variant-row" key={variant.id}><b>{variant.name}</b><small>{variant.dims.map((value: number) => value.toFixed(1)).join(' × ')} mm · {variant.mass.toFixed(2)} g</small><button className="secondary small" onClick={() => { setPartScale(variant.scale); setPartMaterial(variant.material); }}>Preview</button></div>
          ))}
          <p className="muted">Variants are session-only snapshots. Primitive estimates only — not CAD validation.</p>
        </> : <p>Select a component in the model tree or viewport to inspect its properties.</p>}
        {importedAsset && <section className="panel-section">
          <div className="section-heading"><h2>Imported asset</h2><button className="secondary small" onClick={removeImportedAsset}>Remove</button></div>
          <b>{importedAsset.name}</b>
          <p className="muted">{String(importedAsset.format).toUpperCase()} · {(importedAsset.fileSize / 1024 / 1024).toFixed(2)} MB</p>
          <p className="muted" title={importedAsset.sourceSha256}>SHA-256 · {importedAsset.sourceSha256 ? importedAsset.sourceSha256.slice(0, 16) + '…' : 'Unavailable in this browser context'}</p>
          <div className="metric-grid">
            <div><small>{assetMmPerUnit ? 'Dimensions · mm' : 'Dimensions · source units'}</small><b>{assetMetrics?.dimensionsMm?.map((value: number) => value.toFixed(3)).join(' × ') ?? importedAsset.dimensions.map((value: number) => value.toFixed(3)).join(' × ')}</b></div>
            <div><small>Meshes / nodes</small><b>{importedAsset.meshCount} / {importedAsset.nodeCount}</b></div>
            <div><small>Vertices</small><b>{importedAsset.vertexCount.toLocaleString()}</b></div>
            <div><small>Triangles</small><b>{importedAsset.triangleCount.toLocaleString()}</b></div>
            <div><small>Surface area · {assetMmPerUnit ? 'mm²' : 'source units²'}</small><b>{assetMetrics?.surfaceAreaMm2 != null ? assetMetrics.surfaceAreaMm2.toFixed(3) : 'Unavailable'}</b></div>
            <div><small>Estimated mass</small><b>{assetMetrics?.massGrams != null ? `${assetMetrics.massGrams.toFixed(2)} g` : 'Unavailable'}</b></div>
          </div>
          <label className="field-label" htmlFor="asset-reference">Known longest side of source model (mm) · optional calibration<input id="asset-reference" type="number" min="0.01" max="5000" step="0.01" value={assetRefMm} onChange={(event) => setAssetRefMm(event.target.value)} /></label>
          <label className="field-label" htmlFor="asset-material">Material density · optional<select id="asset-material" value={assetMaterial} onChange={(event) => setAssetMaterial(event.target.value)}><option value="">Unknown material</option>{Object.entries(MATERIALS).map(([name, info]: any) => <option key={name} value={name}>{name} · {info.density} g/cm³</option>)}</select></label>
          <p className="muted">Selected node: {selectedAssetNode ? 'component selected in viewport' : 'Click a mesh in the viewport'} · Source units: {assetMmPerUnit ? 'user-calibrated' : 'unspecified'} · visual fit scale: {importedAsset.fitScale.toFixed(5)}×</p>
          {importedAsset.warnings?.map((warning: string, index: number) => <p className="muted" key={index}>• {warning}</p>)}
          <h3>Bill of materials · draft</h3>
          <p className="muted">Mesh-level quantity schedule. Instanced meshes contribute one quantity per instance; hidden components remain included. No cost is inferred.</p>
          <div className="metric-grid"><div><small>Mesh nodes</small><b>{assetBomSummary.components}</b></div><div><small>Effective quantity</small><b>{assetBomSummary.quantity}</b></div></div>
          <button className="secondary" disabled={!assetBomRows.length} onClick={exportBomCsv}>Export BOM CSV</button>
        </section>}
        <section className="panel-section">
          <h2>Local AI part draft</h2>
          <p className="muted">Uses the local draft service (Ollama if configured on this computer). Generates rough parametric parts; no cloud API. Verify all dimensions.</p>
          <label className="field-label" htmlFor="ai-model">Local model</label>
          <select id="ai-model" value={aiModel} onChange={(event) => setAiModel(event.target.value)}><option value="llama3.1:latest">llama3.1:latest</option><option value="gemma3:4b">gemma3:4b</option></select>
          <label className="field-label" htmlFor="ai-prompt">Describe the component or assembly</label>
          <textarea id="ai-prompt" rows={3} maxLength={1000} placeholder="Example: a two-part shaft coupling with a central spacer and two end collars" value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} />
          <button disabled={aiBusy || !aiPrompt.trim()} onClick={generateLocalAIDraft}>{aiBusy ? 'Generating locally…' : 'Generate local draft'}</button>
        </section>
      </aside>
    </div>
    <nav>
      <button onClick={() => assetInputRef.current?.click()}>Import 3D model</button>
      <input ref={assetInputRef} type="file" accept=".glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json,model/obj,model/stl" onChange={importAssetFile} hidden />
      <button onClick={saveProject}>Save project</button>
      <button className="secondary" onClick={savePortableProject}>Save portable package</button>
      <button onClick={() => projectInputRef.current?.click()}>Open project</button>
      <input ref={projectInputRef} type="file" accept=".json,.holo.json,.holo.zip,application/json,application/zip" onChange={openProjectFile} hidden />
      <button onClick={() => setExploded(!exploded)}>{exploded ? 'Assemble' : 'Explode'}</button>
      <select aria-label="Select part" value={selected} onChange={(event) => setSelected(event.target.value)}>
        <option value="">Select part</option>
        {parts.map((part: any) => <option key={part.id} value={part.id}>{part.name}</option>)}
      </select>
      <button disabled={!selected} onClick={moveSelected}>Move selected</button>
      <button disabled={history.length < 2} onClick={() => setHistory(history.slice(0, -1))}>Undo</button>
      <button onClick={loadDraft}>Load local draft</button>
      <button className={gestureStatus === 'active' ? 'gesture-active' : ''} onClick={toggleGestures} disabled={gestureStatus === 'starting'} aria-pressed={gestureStatus === 'active'}>
        {gestureStatus === 'active' ? '● Camera ON — stop gestures' : gestureStatus === 'starting' ? 'Starting camera…' : gestureStatus === 'error' ? 'Retry camera gestures' : 'Enable camera gestures'}
      </button>
    </nav>
    <p className="scene-status">Canonical scene v{scene.schemaVersion} · {scene.entities.length} entities · schema checks passed</p>
    <p>Point with your index finger to aim, dwell or pinch to select, hold a pinch and move to drag a part. Open hand toggles exploded view. Mouse and keyboard controls always work — no camera required.</p>
    <p role="status">{status}</p>
    </>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
