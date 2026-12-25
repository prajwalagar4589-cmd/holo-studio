import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { localApiUrl } from './localApi.mjs';
import { bytesToBase64 } from './imageEncoding.mjs';
import { imageDraftPartsToSceneUnits } from './imageDraftAdapter.mjs';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createGestureSession, createLandmarkSmoother, createTwoHandScaleSession } from './gestures.mjs';
import type { HandTracker, Landmark } from './handTracking';
import { createDoublePressDetector } from './activation.mjs';
import { getCameraFramingStatus } from './cameraFraming.mjs';
import { createMicrophoneMonitor, listAudioInputs, speakText } from './voice';
import type { MicrophoneMonitor } from './voice';
import { loadLocalAsset, disposeImportedAsset } from './assetLoader';
import type { ImportedAsset } from './assetLoader';
import { buildImportedBom, importedBomTotals, serializeImportedBomCsv } from './bom.mjs';
import { buildSceneBom, sceneBomSummary, serializeSceneBomCsv } from './domain/manufacturing/sceneBom.mjs';
import { buildBomRevisionDiff, serializeBomRevisionDiffCsv } from './domain/manufacturing/bomRevisionDiff.mjs';
import { buildInspectionReport, filterInspectionAnnotations, serializeInspectionReportCsv } from './domain/manufacturing/inspectionReport.mjs';
import { calibrateMeshAnalysis } from './meshCalibration.mjs';
import { createSurfaceDistanceMeasurement } from './domain/measurement/surfaceDistance.mjs';
import { applyLocalSectionPlane, createSectionPlane } from './sectionAnalysis.mjs';
import { applyNodeOverrides, captureNodeBaseState, getObjectAtPath, getObjectPath, restoreAllNodeBaseState } from './assetOverrides.mjs';
import { parseSceneDocument, serializeSceneDocument } from './domain/scene/projectIO.mjs';
import { createPortableScenePackage, openPortableScenePackage } from './domain/scene/portableProject.mjs';
import { pen } from './scene.mjs';
import { MATERIALS, partMetrics, sceneExtent } from './manufacturing.mjs';
import { createFrameMetrics } from './performance/frameMetrics.mjs';
import { convertLegacyPartsToScene } from './domain/scene/convertLegacyParts.mjs';
import { applySceneCommand } from './domain/scene/commands.mjs';
import { createEmbeddedSourceDocument, verifyEmbeddedSourceDocument, resolveSourceDocumentMediaType } from './domain/manufacturing/sourceDocument.mjs';
import { computeExplodedTransforms } from './domain/assembly/explodeTransforms.mjs';
import { buildAssemblyTree } from './domain/assembly/assemblyTree.mjs';
import { PropertyViewport } from './property/PropertyViewport';
import { PropertyPlanTraceEditor } from './property/PropertyPlanTraceEditor';
import type { PropertyPlanTraceEditorHandle } from './property/PropertyPlanTraceEditor';
import { inspectPropertyEvidenceFile } from './domain/property/inspectEvidenceFile.mjs';
import { createPropertyEvidenceManifest } from './domain/property/evidenceManifest.mjs';
import { calibrateScanRegistration } from './domain/property/scanRegistration.mjs';
import { createPropertyScanAlignmentDocument, parsePropertyScanAlignmentDocument } from './domain/property/scanAlignmentDocument.mjs';
import { createPropertyProjectPackage, parsePropertyProjectPackage } from './domain/property/propertyProjectPackage.mjs';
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

function createClippingRenderer(canvas: HTMLCanvasElement | OffscreenCanvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.localClippingEnabled = true;
  return renderer;
}

function App() {
  const [workspace, setWorkspace] = useState<'rnd' | 'property'>('rnd');
  const [walkMode, setWalkMode] = useState(false);
  const [activeRoom, setActiveRoom] = useState('living');
  const [openDoorIds, setOpenDoorIds] = useState<string[]>([]);
  const [evidenceItems, setEvidenceItems] = useState<any[]>([]);
  const [evidenceFiles, setEvidenceFiles] = useState<Map<string, File>>(() => new Map());
  const [propertyProjectName, setPropertyProjectName] = useState('Untitled property');
  const [propertyProjectId, setPropertyProjectId] = useState(() => `property-${crypto.randomUUID()}`);
  const [evidenceStatus, setEvidenceStatus] = useState('');
  const [floorPlanUrl, setFloorPlanUrl] = useState('');
  const [floorPlanName, setFloorPlanName] = useState('');
  const propertyTraceEditorRef = useRef<PropertyPlanTraceEditorHandle | null>(null);
  const [propertyDraft, setPropertyDraft] = useState<any | null>(null);
  const [traceSessionSnapshot, setTraceSessionSnapshot] = useState<any | null>(null);
  const traceSessionSnapshotRef = useRef<any | null>(null);
  const handleTraceSessionChange = useCallback((session: any | null) => {
    traceSessionSnapshotRef.current = session;
    setTraceSessionSnapshot(session);
  }, []);
  const [restoreTraceSession, setRestoreTraceSession] = useState<any | null>(null);
  const restoringPropertyProjectRef = useRef(false);
  const [propertyScanAsset, setPropertyScanAsset] = useState<ImportedAsset | null>(null);
  const [propertyScanKnownExtentMm, setPropertyScanKnownExtentMm] = useState('');
  const [propertyScanPosition, setPropertyScanPosition] = useState<[number, number, number]>([0, 0, 0]);
  const [propertyScanRotationY, setPropertyScanRotationY] = useState(0);
  const propertyScanRegistration = useMemo(() => {
    const knownExtent = Number(propertyScanKnownExtentMm);
    if (!propertyScanAsset || !Number.isFinite(knownExtent) || knownExtent <= 0) return null;
    try {
      return calibrateScanRegistration(propertyScanAsset.dimensions, knownExtent, propertyScanPosition, propertyScanRotationY);
    } catch {
      return null;
    }
  }, [propertyScanAsset, propertyScanKnownExtentMm, propertyScanPosition, propertyScanRotationY]);
  useEffect(() => () => { if (floorPlanUrl) URL.revokeObjectURL(floorPlanUrl); }, [floorPlanUrl]);
  useEffect(() => () => { if (propertyScanAsset) disposeImportedAsset(propertyScanAsset.root); }, [propertyScanAsset]);
  const handlePropertyChange = useCallback((property: any | null) => {
    if (property === null && restoringPropertyProjectRef.current) { restoringPropertyProjectRef.current = false; return; }
    setPropertyDraft(property);
    setOpenDoorIds([]);
    if (property?.entryRoomId) setActiveRoom(property.entryRoomId);
  }, []);
  const [exploded, setExploded] = useState(false);
  const [history, setHistory] = useState<any[]>(() => [convertLegacyPartsToScene(pen)]);
  const [selected, setSelected] = useState('');
  const [reparentTargetId, setReparentTargetId] = useState<string | null>(null);
  const [newAssemblyName, setNewAssemblyName] = useState('');
  const [newPartName, setNewPartName] = useState('New component');
  const [newPartShape, setNewPartShape] = useState('box');
  const [newPartSizeMm, setNewPartSizeMm] = useState(['40', '20', '12']);
  const [newPartPositionMm, setNewPartPositionMm] = useState(['0', '0', '0']);
  const [newPartColor, setNewPartColor] = useState('#57c7e8');
  const [newPartMaterial, setNewPartMaterial] = useState('ABS');
  const [newPartParent, setNewPartParent] = useState('');
  useEffect(() => setReparentTargetId(null), [selected]);
  const [status, setStatus] = useState('');
  const [frameStats, setFrameStats] = useState<FrameSnapshot | null>(null);
  const [refMm, setRefMm] = useState(140);
  const [partScale, setPartScale] = useState<[number, number, number]>([1, 1, 1]);
  const [partMaterial, setPartMaterial] = useState('ABS');
  const [partNumberDraft, setPartNumberDraft] = useState('');
  const [bomMaterialDraft, setBomMaterialDraft] = useState('');
  const [bomQuantityDraft, setBomQuantityDraft] = useState('1');
  const [assemblyQuantityDraft, setAssemblyQuantityDraft] = useState('1');
  const [partNumberEvidenceStatus, setPartNumberEvidenceStatus] = useState('observed');
  const [materialEvidenceStatus, setMaterialEvidenceStatus] = useState('observed');
  const [partNumberSourceRefs, setPartNumberSourceRefs] = useState<string[]>([]);
  const [materialSourceRefs, setMaterialSourceRefs] = useState<string[]>([]);
  const [fastenerSpecDraft, setFastenerSpecDraft] = useState({ standard: '', threadDesignation: '', nominalDiameterMm: '', lengthMm: '', grade: '', finish: '' });
  const [fastenerSpecEvidenceStatus, setFastenerSpecEvidenceStatus] = useState('observed');
  const [fastenerSpecSourceRefs, setFastenerSpecSourceRefs] = useState<string[]>([]);
  const [annotationDraft, setAnnotationDraft] = useState('');
  const [annotationSeverity, setAnnotationSeverity] = useState('info');
  const [annotationSeverityFilter, setAnnotationSeverityFilter] = useState('all');
  const [annotationStatusFilter, setAnnotationStatusFilter] = useState('all');
  const [annotationEditId, setAnnotationEditId] = useState<string | null>(null);
  const [annotationEditDraft, setAnnotationEditDraft] = useState('');
  const [annotationEditSeverity, setAnnotationEditSeverity] = useState('info');
  const [linkSourceToPartNumber, setLinkSourceToPartNumber] = useState(true);
  const [linkSourceToMaterial, setLinkSourceToMaterial] = useState(false);
  const [linkSourceToFastenerSpec, setLinkSourceToFastenerSpec] = useState(false);
  const [variants, setVariants] = useState<any[]>([]);
  const [variantName, setVariantName] = useState('');
  const [gestureStatus, setGestureStatus] = useState<GestureStatus>('off');
  const [reticle, setReticle] = useState<[number, number] | null>(null);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [cameraPreviewStream, setCameraPreviewStream] = useState<MediaStream | null>(null);
  const [cameraFraming, setCameraFraming] = useState(() => ({ state: 'idle', message: 'Activate the camera to check shirt-mounted framing.', handCount: 0 }));
  const cameraPreviewRef = useRef<HTMLVideoElement | null>(null);
  const [voiceFeedback, setVoiceFeedback] = useState(false);
  const [twoHandScaleEnabled, setTwoHandScaleEnabled] = useState(true);
  const [selectedAudioInputId, setSelectedAudioInputId] = useState('');
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [micLevel, setMicLevel] = useState(0);
  const [micMonitoring, setMicMonitoring] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiConversation, setAiConversation] = useState<any[]>([]);
  const [aiConversationPending, setAiConversationPending] = useState<any[] | null>(null);
  const [aiImageFile, setAiImageFile] = useState<File | null>(null);
  const [aiImageReferenceMm, setAiImageReferenceMm] = useState('');
  const [aiModel, setAiModel] = useState('llama3.1:latest');
  const [refineCurrent, setRefineCurrent] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiPreview, setAiPreview] = useState<any | null>(null);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [importedAsset, setImportedAsset] = useState<ImportedAsset | null>(null);
  const [assetKnownLongestExtentMm, setAssetKnownLongestExtentMm] = useState('');
  const [assetMaterial, setAssetMaterial] = useState('ABS');
  const [sectionEnabled, setSectionEnabled] = useState(false);
  const [sectionAxis, setSectionAxis] = useState<'x' | 'y' | 'z'>('x');
  const [sectionOffset, setSectionOffset] = useState(0);
  const [assetNodeOverrides, setAssetNodeOverrides] = useState<any[]>([]);
  const [selectedImportedNodePath, setSelectedImportedNodePath] = useState<string | null>(null);
  const assetNodeBaseStateRef = useRef<Map<string, any> | null>(null);
  const [assetStatus, setAssetStatus] = useState('');
  const [surfaceMeasureArmed, setSurfaceMeasureArmed] = useState(false);
  const [surfaceMeasureFirstPoint, setSurfaceMeasureFirstPoint] = useState<[number, number, number] | null>(null);
  const [surfaceMeasurement, setSurfaceMeasurement] = useState<any | null>(null);
  const activationDetectorRef = useRef(createDoublePressDetector());
  const activationGenerationRef = useRef(0);
  const toggleGesturesRef = useRef<() => Promise<void>>(async () => {});
  const micMonitorRef = useRef<MicrophoneMonitor | null>(null);
  const importedBomRows = useMemo(() => importedAsset ? buildImportedBom(importedAsset.root) : [], [importedAsset]);
  const importedBomSummary = useMemo(() => importedBomTotals(importedBomRows), [importedBomRows]);
  const importedAssetAnalysis = useMemo(() => {
    if (!importedAsset) return null;
    const knownLongestSideMm = Number(assetKnownLongestExtentMm);
    if (!Number.isFinite(knownLongestSideMm) || knownLongestSideMm <= 0) return null;
    try {
      const density = MATERIALS[assetMaterial as keyof typeof MATERIALS]?.density;
      return calibrateMeshAnalysis(importedAsset.geometryAnalysis, importedAsset.dimensions, knownLongestSideMm, density);
    } catch {
      return null;
    }
  }, [importedAsset, assetKnownLongestExtentMm, assetMaterial]);
  const surfaceMeasurementReady = Boolean(importedAsset && Number.isFinite(Number(assetKnownLongestExtentMm)) && Number(assetKnownLongestExtentMm) > 0);
  useEffect(() => {
    if (!importedAsset || !sectionEnabled) return;
    try {
      return applyLocalSectionPlane(importedAsset.root, createSectionPlane(sectionAxis, sectionOffset));
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not apply the section cut.');
    }
  }, [importedAsset, sectionEnabled, sectionAxis, sectionOffset]);

  const importedMeshRows = useMemo(() => {
    if (!importedAsset) return [];
    const rows: Array<{ path: string; name: string; visible: boolean; triangles: number; position: number[]; rotationDeg: number[]; scale: number[] }> = [];
    importedAsset.root.traverse((object: any) => {
      if (!object.isMesh) return;
      const path = getObjectPath(importedAsset.root, object);
      const position = object.geometry?.getAttribute?.('position');
      const indexCount = object.geometry?.index?.count ?? position?.count ?? 0;
      rows.push({
        path,
        name: object.name || object.type || 'Unnamed mesh',
        visible: Boolean(object.visible),
        triangles: Math.floor(indexCount / 3) * (object.isInstancedMesh ? object.count : 1),
        position: object.position.toArray(),
        rotationDeg: [object.rotation.x, object.rotation.y, object.rotation.z].map((value: number) => value * 180 / Math.PI),
        scale: object.scale.toArray()
      });
    });
    return rows;
  }, [importedAsset, assetNodeOverrides]);

  function mergeImportedNodeOverride(current: any[], path: string, patch: Record<string, unknown>) {
    const base = assetNodeBaseStateRef.current?.get(path);
    const existing = current.find(override => override.path === path) ?? { path };
    const merged: Record<string, any> = { ...existing, ...patch, path };
    for (const key of ['visible', 'position', 'rotationDeg', 'scale']) {
      const value = merged[key];
      const original = base?.[key];
      if (value === undefined || original === undefined) continue;
      const unchanged = Array.isArray(value) && Array.isArray(original)
        ? value.length === original.length && value.every((entry, index) => Math.abs(entry - original[index]) < 1e-9)
        : value === original;
      if (unchanged) delete merged[key];
    }
    const next = current.filter(override => override.path !== path);
    if (Object.keys(merged).length > 1) next.push(merged);
    return next;
  }

  function setImportedNodeVisibility(path: string, visible: boolean) {
    if (!importedAsset) return;
    try {
      applyNodeOverrides(importedAsset.root, [{ path, visible }]);
      setAssetNodeOverrides(current => mergeImportedNodeOverride(current, path, { visible }));
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not update component visibility.');
    }
  }

  function setImportedNodeTransform(path: string, key: 'position' | 'rotationDeg' | 'scale', axis: number, value: number) {
    if (!importedAsset || !Number.isFinite(value)) return;
    try {
      const object = getObjectAtPath(importedAsset.root, path);
      const vector = key === 'position'
        ? object.position.toArray()
        : key === 'rotationDeg'
          ? [object.rotation.x, object.rotation.y, object.rotation.z].map((entry: number) => entry * 180 / Math.PI)
          : object.scale.toArray();
      vector[axis] = value;
      const patch: Record<string, unknown> = { path };
      patch[key] = vector;
      applyNodeOverrides(importedAsset.root, [patch]);
      setAssetNodeOverrides(current => mergeImportedNodeOverride(current, path, { [key]: vector }));
      setAssetStatus('Component local transform updated. Position uses source-file units; calibrate the model before treating dimensions as millimetres.');
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not update component transform.');
    }
  }

  function isolateImportedNode(path: string) {
    if (!importedAsset) return;
    if (importedMeshRows.length > 5000) {
      setAssetStatus('Isolate is limited to assemblies with at most 5,000 mesh components. Use individual visibility controls instead.');
      return;
    }
    try {
      const changes = importedMeshRows.map(row => ({ path: row.path, visible: row.path === path }));
      applyNodeOverrides(importedAsset.root, changes);
      setAssetNodeOverrides(current => changes.reduce(
        (next, change) => mergeImportedNodeOverride(next, change.path, { visible: change.visible }),
        current
      ));
      setAssetStatus('Component isolated. Other mesh components are hidden; use Show all to restore the source visibility.');
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not isolate this component.');
    }
  }

  function restoreImportedAssembly() {
    if (!importedAsset || !assetNodeBaseStateRef.current) return;
    try {
      restoreAllNodeBaseState(importedAsset.root, assetNodeBaseStateRef.current);
      setAssetNodeOverrides([]);
      setSelectedImportedNodePath(null);
      setAssetStatus('Imported assembly visibility and transforms restored to source state.');
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not restore the imported assembly.');
    }
  }
  useEffect(() => { setSelectedImportedNodePath(null); }, [importedAsset]);
  useEffect(() => () => { if (importedAsset) disposeImportedAsset(importedAsset.root); }, [importedAsset]);
  const [gesturePreview, setGesturePreview] = useState<any | null>(null);
  const gestureSceneRef = useRef<{ camera: THREE.Camera | null; scene: THREE.Scene | null }>({ camera: null, scene: null });
  const gestureStateRef = useRef<{ pinchEntity: string; startNDC: [number, number] | null; startTranslation: [number, number, number] | null }>({ pinchEntity: '', startNDC: null, startTranslation: null });
  const trackerRef = useRef<HandTracker | null>(null);
  const smootherRef = useRef(createLandmarkSmoother());
  const secondarySmootherRef = useRef(createLandmarkSmoother());
  const sessionRef = useRef(createGestureSession());
  const twoHandScaleSessionRef = useRef(createTwoHandScaleSession());
  const scaleGestureRef = useRef<{ entityId: string; baseScene: any } | null>(null);
  const selectedRef = useRef(selected);
  const twoHandScaleEnabledRef = useRef(twoHandScaleEnabled);
  selectedRef.current = selected;
  twoHandScaleEnabledRef.current = twoHandScaleEnabled;
  const sceneRef = useRef<any>(null);
  const previewRef = useRef<any>(null);

  const commitGesturePreview = useCallback(() => {
    if (previewRef.current) setHistory((currentHistory: any[]) => [...currentHistory, previewRef.current]);
    previewRef.current = null;
    setGesturePreview(null);
  }, []);

  const cancelGesturePreview = useCallback(() => {
    gestureStateRef.current = { pinchEntity: '', startNDC: null, startTranslation: null };
    sessionRef.current = createGestureSession();
    twoHandScaleSessionRef.current.reset();
    scaleGestureRef.current = null;
    smootherRef.current(null);
    secondarySmootherRef.current(null);
    previewRef.current = null;
    setGesturePreview(null);
  }, []);

  const handleGestureLandmarks = useCallback((landmarks: Landmark[] | null, secondaryLandmarks?: Landmark[] | null) => {
    const framing = getCameraFramingStatus([landmarks, secondaryLandmarks]);
    setCameraFraming(current => current.state === framing.state ? current : framing);
    const smoothed = landmarks ? smootherRef.current(landmarks) : smootherRef.current(null);
    const smoothedSecondary = secondaryLandmarks ? secondarySmootherRef.current(secondaryLandmarks) : secondarySmootherRef.current(null);
    const scaleEvent = twoHandScaleEnabledRef.current
      ? twoHandScaleSessionRef.current([smoothed, smoothedSecondary])
      : null;
    if (scaleEvent) {
      if (scaleEvent.type === 'scale-start') {
        sessionRef.current = createGestureSession();
        gestureStateRef.current = { pinchEntity: '', startNDC: null, startTranslation: null };
        smootherRef.current(null);
        secondarySmootherRef.current(null);
        previewRef.current = null;
        setGesturePreview(null);
        const entityId = selectedRef.current;
        const target = sceneRef.current?.entities?.find((entity: any) => entity.id === entityId && entity.kind === 'part');
        if (target) {
          scaleGestureRef.current = { entityId, baseScene: sceneRef.current };
          setStatus(`Two-hand scaling ${entityId}. Move both pinched hands apart or together.`);
        } else {
          scaleGestureRef.current = null;
          setStatus('Select a 3D part before using two-hand scaling.');
        }
      } else if (scaleEvent.type === 'scale-change' && scaleGestureRef.current && sceneRef.current) {
        try {
          const next = applySceneCommand(scaleGestureRef.current.baseScene, {
            type: 'entity.scale',
            entityId: scaleGestureRef.current.entityId,
            factors: [scaleEvent.factor, scaleEvent.factor, scaleEvent.factor]
          });
          previewRef.current = next;
          setGesturePreview(next);
        } catch (error) {
          setStatus(error instanceof Error ? error.message : 'Two-hand scaling could not be applied.');
        }
      } else if (scaleEvent.type === 'scale-end') {
        if (previewRef.current) {
          commitGesturePreview();
          setStatus('Two-hand scale committed as an undoable scene revision. Release both hands to resume other gestures.');
        }
        scaleGestureRef.current = null;
      } else if (scaleEvent.type === 'scale-wait-release') {
        // Keep single-hand commands suppressed until both pinches are released.
      } else if (scaleEvent.type === 'scale-ready') {
        sessionRef.current = createGestureSession();
        smootherRef.current(null);
        secondarySmootherRef.current(null);
      }
      return;
    }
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
          const selectedEntity = sceneRef.current?.entities?.find((entity: any) => entity.id === id);
          state.startTranslation = selectedEntity ? [...selectedEntity.transform.translation] as [number, number, number] : null;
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

  async function refreshCameraDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput');
    setCameraDevices(devices);
    return devices;
  }

  async function refreshAudioInputs() {
    const devices = await listAudioInputs();
    setAudioDevices(devices);
    return devices;
  }

  async function startMicrophoneTest() {
    if (micMonitorRef.current) return;
    try {
      const monitor = await createMicrophoneMonitor(selectedAudioInputId || undefined, setMicLevel);
      micMonitorRef.current = monitor;
      setMicMonitoring(true);
      void refreshAudioInputs();
      setStatus('Microphone test active. Audio is analysed locally for input level only; it is not recorded or transcribed.');
    } catch (error) {
      setMicMonitoring(false);
      setStatus(error instanceof Error ? error.message : 'Could not open the selected microphone.');
    }
  }

  function stopMicrophoneTest() {
    micMonitorRef.current?.stop();
    micMonitorRef.current = null;
    setMicMonitoring(false);
    setMicLevel(0);
    setStatus('Microphone test stopped.');
  }

  async function toggleGestures() {
    if (gestureStatus !== 'active' && gestureStatus !== 'starting' && workspace === 'property') {
      setStatus('Camera gesture commands are currently mapped to Manufacturing R&D. Use keyboard and mouse controls in the property walkthrough.');
      return;
    }
    if (gestureStatus === 'active' || gestureStatus === 'starting') {
      activationGenerationRef.current += 1;
      trackerRef.current?.stop();
      trackerRef.current = null;
      cancelGesturePreview();
      setReticle(null);
      setCameraPreviewStream(null);
      setCameraFraming({ state: 'idle', message: 'Camera is in standby.', handCount: 0 });
      setGestureStatus('off');
      setStatus('Camera gestures off. Holo Studio is in standby; mouse and keyboard controls remain available.');
      if (voiceFeedback) speakText('Holo Studio standby');
      return;
    }
    if (aiPreview) {
      setStatus('Accept or discard the AI concept preview before activating gesture commands.');
      return;
    }
    const activationGeneration = ++activationGenerationRef.current;
    setGestureStatus('starting');
    setStatus('Starting hand tracking - camera stays on this device...');
    let tracker: HandTracker | null = null;
    try {
      const { createHandTracker } = await import('./handTracking');
      if (activationGenerationRef.current !== activationGeneration) return;
      tracker = createHandTracker(selectedCameraId || undefined, twoHandScaleEnabled ? 2 : 1);
      trackerRef.current = tracker;
      await tracker.start(handleGestureLandmarks, setCameraPreviewStream, () => {
        if (activationGenerationRef.current !== activationGeneration || trackerRef.current !== tracker) return;
        trackerRef.current = null;
        cancelGesturePreview();
        setReticle(null);
        setCameraPreviewStream(null);
        setCameraFraming({ state: 'idle', message: 'Camera disconnected. Reconnect it and activate tracking again.', handCount: 0 });
        setGestureStatus('error');
        setStatus('Camera disconnected or was unplugged. Reconnect it, select it if needed, then activate Holo Studio again. Mouse and keyboard controls remain available.');
      });
      if (activationGenerationRef.current !== activationGeneration || trackerRef.current !== tracker) {
        tracker.stop();
        return;
      }
      void refreshCameraDevices();
      setGestureStatus('active');
      setStatus(twoHandScaleEnabled ? 'Hand tracking active locally. Point to select, pinch-drag to move, two-hand pinch to scale, open hand to explode.' : 'Hand tracking active locally. Point to select, pinch-drag to move, open hand to explode.');
      if (voiceFeedback) speakText('Holo Studio online');
    } catch {
      if (activationGenerationRef.current !== activationGeneration || (tracker && trackerRef.current !== tracker)) return;
      trackerRef.current = null;
      setCameraPreviewStream(null);
      setGestureStatus('error');
      setStatus('Could not start the camera. Check browser permission - mouse and keyboard controls still work.');
    }
  }
  toggleGesturesRef.current = toggleGestures;

  useEffect(() => {
    const element = cameraPreviewRef.current;
    if (!element) return;
    element.srcObject = cameraPreviewStream;
    if (cameraPreviewStream) void element.play().catch(() => setStatus('Camera preview could not start; gesture tracking may still be active.'));
    return () => { element.srcObject = null; };
  }, [cameraPreviewStream]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.code !== 'KeyH' || !event.ctrlKey || !event.altKey || !event.shiftKey) return;
      event.preventDefault();
      if (activationDetectorRef.current.press()) void toggleGesturesRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    void refreshCameraDevices();
    void refreshAudioInputs();
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      trackerRef.current?.stop();
      micMonitorRef.current?.stop();
    };
  }, []);

  function handleActivationTestClick() {
    if (activationDetectorRef.current.press()) void toggleGesturesRef.current();
  }

  async function generateLocalAIDraft() {
    if (!aiPrompt.trim() || aiBusy) return;
    setAiBusy(true);
    setAiWarnings([]);
    setAiConversationPending(null);
    const acceptedConversation = refineCurrent ? aiConversation : [];
    setStatus('Sending the design brief and accepted refinement context to local Ollama…');
    try {
      const baseParts = refineCurrent
        ? scene.entities.filter((entity: any) => entity.kind === 'part' && Array.isArray(entity.attributes?.legacySize)).map((entity: any, index: number) => ({
            id: entity.attributes.sourcePartId || `part_${index + 1}`,
            size: [...entity.attributes.legacySize],
            position: [...entity.transform.translation],
            color: scene.materials.find((material: any) => material.id === entity.materialRefs?.[0])?.baseColor ?? '#aab9c4',
            material: entity.attributes.material ?? 'ABS',
            scale: [...(entity.transform.scale ?? [1, 1, 1])]
          }))
        : null;
      if (refineCurrent && !baseParts?.length) throw new Error('The current scene has no supported parametric parts to refine yet.');
      const response = await fetch(localApiUrl('/draft'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt.trim(), model: aiModel, base_parts: baseParts, conversation_history: acceptedConversation })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Local AI draft service is unavailable');
      const nextScene = convertLegacyPartsToScene(data.parts, `ai-draft-${Date.now()}`);
      nextScene.name = `AI concept: ${aiPrompt.trim().slice(0, 64)}`;
      setAiPreview(nextScene);
      const assistantSummary = `Proposed ${data.parts.length} component(s): ${data.parts.map((part: any) => part.id).slice(0, 12).join(', ')}.`;
      setAiConversationPending([
        ...acceptedConversation,
        { role: 'user', content: aiPrompt.trim() },
        { role: 'assistant', content: assistantSummary }
      ].slice(-12));
      setAiWarnings([
        ...(Array.isArray(data.warnings) ? data.warnings.filter((warning: unknown): warning is string => typeof warning === 'string') : []),
        'Concept geometry only. Source units are unspecified; dimensions, fit, strength and manufacturability are not verified.'
      ]);
      setSelected('');
      setExploded(true);
      setStatus(`Local model ${data.model || aiModel} returned a reviewable ${refineCurrent ? 'revision' : 'draft'}. Accept or discard it before changing the saved scene.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Local AI draft failed. Start Ollama and the local scene service.');
    } finally {
      setAiBusy(false);
    }
  }


  async function generateLocalImageDraft() {
    if (!aiImageFile || aiBusy) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(aiImageFile.type)) {
      setStatus('Choose a PNG, JPEG or WebP design image.');
      return;
    }
    if (aiImageFile.size <= 0 || aiImageFile.size > 6 * 1024 * 1024) {
      setStatus('Design images must be between 1 byte and 6 MB.');
      return;
    }
    const referenceDimension = aiImageReferenceMm.trim() ? Number(aiImageReferenceMm) : null;
    if (referenceDimension !== null && (!Number.isFinite(referenceDimension) || referenceDimension < 0.01 || referenceDimension > 100000)) {
      setStatus('Reference dimension must be between 0.01 and 100000 mm.');
      return;
    }
    setAiBusy(true);
    setAiWarnings([]);
    setAiConversationPending(null);
    setStatus('Sending the selected image to local Gemma 3 for concept reconstruction…');
    try {
      const encoded = bytesToBase64(new Uint8Array(await aiImageFile.arrayBuffer()));
      const response = await fetch(localApiUrl('/image/draft'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_base64: encoded,
          image_type: aiImageFile.type,
          image_name: aiImageFile.name,
          model: 'gemma3:4b',
          reference_dimension_mm: referenceDimension
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Local image-to-3D service is unavailable.');
      const nextScene = convertLegacyPartsToScene(imageDraftPartsToSceneUnits(data), `ai-image-draft-${Date.now()}`);
      nextScene.name = `Image concept: ${aiImageFile.name.slice(0, 48)}`;
      if (referenceDimension !== null) setRefMm(referenceDimension);
      setAiPreview(nextScene);
      setAiWarnings([
        ...(Array.isArray(data.warnings) ? data.warnings.filter((warning: unknown): warning is string => typeof warning === 'string') : []),
        data.unitSystem === 'mm'
          ? 'One user-supplied reference dimension anchors the scale; all other dimensions remain AI estimates.'
          : 'No physical reference was supplied; the generated model has no verified real-world scale.',
        'Only simple primitive geometry is generated. Review, edit and independently verify every component.'
      ]);
      setSelected('');
      setExploded(true);
      setStatus(`Local Gemma 3 returned a reviewable image-derived draft with ${data.parts.length} components. Accept or discard it before changing the saved scene.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Image-to-3D drafting failed. Check the local Ollama companion.');
    } finally {
      setAiBusy(false);
    }
  }

  function acceptAIDraft() {
    if (!aiPreview) return;
    setHistory(current => [...current, aiPreview]);
    if (aiConversationPending) setAiConversation(aiConversationPending);
    setAiConversationPending(null);
    setAiPreview(null);
    setExploded(false);
    setSelected('');
    setStatus('AI concept accepted as a new undoable scene revision. Verify dimensions independently.');
  }

  function rejectAIDraft() {
    setAiConversationPending(null);
    setAiPreview(null);
    setAiWarnings([]);
    setStatus('AI concept discarded. The committed scene was not changed.');
  }


  function clearAIConversation() {
    setAiConversation([]);
    setAiConversationPending(null);
    setStatus('Accepted AI refinement context cleared. The current scene is unchanged.');
  }

  function clearSurfaceMeasurement() {
    setSurfaceMeasureArmed(false);
    setSurfaceMeasureFirstPoint(null);
    setSurfaceMeasurement(null);
  }

  function armSurfaceMeasurement() {
    if (!surfaceMeasurementReady || !importedAsset) {
      setAssetStatus('Enter a measured longest bounding-box extent before measuring surface points.');
      return;
    }
    setSurfaceMeasurement(null);
    setSurfaceMeasureFirstPoint(null);
    setSurfaceMeasureArmed(true);
    setAssetStatus('Measurement armed. Click the first point on the imported mesh surface.');
  }

  function handleImportedSurfaceClick(event: any) {
    if (!surfaceMeasureArmed || !importedAsset) return;
    event.stopPropagation();
    const point = event.point?.toArray?.();
    if (!Array.isArray(point) || point.length !== 3 || !point.every(Number.isFinite)) {
      setAssetStatus('Could not read a valid surface point. Try another visible mesh face.');
      return;
    }
    if (!surfaceMeasureFirstPoint) {
      setSurfaceMeasureFirstPoint(point as [number, number, number]);
      setAssetStatus('First surface point captured. Click a second point on the imported mesh.');
      return;
    }
    try {
      const measurement = createSurfaceDistanceMeasurement({
        startWorld: surfaceMeasureFirstPoint,
        endWorld: point,
        fitScale: importedAsset.fitScale,
        dimensions: importedAsset.dimensions,
        knownLongestExtentMm: Number(assetKnownLongestExtentMm)
      });
      setSurfaceMeasurement(measurement);
      setSurfaceMeasureFirstPoint(null);
      setSurfaceMeasureArmed(false);
      setAssetStatus(`Picked surface-point distance: ${measurement.distanceMm.toFixed(2)} mm. This is a straight-line chord, not a surface path.`);
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not calculate the surface-point distance.');
    }
  }

  async function importAssetFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setAssetStatus(`Checking ${file.name} locally…`);
    try {
      const asset = await loadLocalAsset(file);
      asset.root.position.x += 4;
      assetNodeBaseStateRef.current = captureNodeBaseState(asset.root);
      setAssetNodeOverrides([]);
      setImportedAsset(asset);
      clearSurfaceMeasurement();
      setAssetKnownLongestExtentMm('');
      setAssetMaterial('ABS');
      setSectionEnabled(false);
      setSectionAxis('x');
      setSectionOffset(0);
      setAssetStatus(`Loaded ${asset.name}: ${asset.meshCount} meshes, ${asset.triangleCount.toLocaleString()} triangles. Source units remain unspecified.`);
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not import this 3D asset.');
    }
  }

  function exportImportedBom() {
    if (!importedAsset) return;
    const csv = serializeImportedBomCsv(importedBomRows);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${importedAsset.name.replace(/[^a-z0-9._-]+/gi, '-')}-bom.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAssetStatus(`Draft BOM exported: ${importedBomSummary.quantity} mesh instances. No cost or material is inferred.`);
  }

  function exportSceneBom() {
    try {
      const rows = buildSceneBom(scene);
      if (rows.length === 0) {
        setStatus('The current scene has no part or fastener entities to include in a BOM.');
        return;
      }
      const summary = sceneBomSummary(rows);
      const csv = serializeSceneBomCsv(rows);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${scene.name.replace(/[^a-z0-9._-]+/gi, '-')}-manufacturing-bom.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(`Draft manufacturing BOM exported: ${summary.quantity} units across ${summary.lines} lines; ${summary.missingPartNumbers} missing part numbers and ${summary.missingMaterials} unspecified materials. No cost is inferred.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not export the manufacturing BOM.');
    }
  }

  function exportBomRevisionDiff() {
    if (history.length < 2 || aiPreview || gesturePreview) return;
    try {
      const previousScene = history[history.length - 2];
      const changes = buildBomRevisionDiff(previousScene, scene);
      if (changes.length === 0) {
        setStatus('No part or fastener BOM changes between the previous and current scene revisions.');
        return;
      }
      const csv = serializeBomRevisionDiffCsv(changes);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${scene.name.replace(/[^a-z0-9._-]+/gi, '-')}-bom-revision-diff.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      const added = changes.filter(change => change.changeType === 'added').length;
      const removed = changes.filter(change => change.changeType === 'removed').length;
      const modified = changes.filter(change => change.changeType === 'modified').length;
      setStatus(`BOM revision diff exported: ${added} added, ${removed} removed, ${modified} modified component(s). Review the CSV before release.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not compare BOM revisions.');
    }
  }

  function exportInspectionReport() {
    try {
      const rows = buildInspectionReport(scene);
      if (rows.length === 0) {
        setStatus('The current scene has no inspection notes to export.');
        return;
      }
      const csv = serializeInspectionReportCsv(rows);
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${scene.name.replace(/[^a-z0-9._-]+/gi, '-')}-inspection-report.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(`Inspection report exported: ${rows.length} component note(s). Notes are not engineering approvals.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not export the inspection report.');
    }
  }

  async function exportCalibratedGlb() {
    if (!importedAsset || !importedAssetAnalysis) {
      setAssetStatus('Enter a known longest bounding-box extent before exporting a calibrated GLB.');
      return;
    }
    try {
      // The importer applies a visual fit transform. Remove it on a clone and apply
      // the user calibration as metres per source unit for the glTF output.
      const exportRoot = importedAsset.root.clone(true);
      exportRoot.position.set(0, 0, 0);
      exportRoot.scale.setScalar(importedAssetAnalysis.mmPerUnit / 1000);
      exportRoot.updateMatrixWorld(true);

      const exporter = new GLTFExporter();
      const binary = await new Promise<ArrayBuffer>((resolve, reject) => {
        exporter.parse(
          exportRoot,
          result => result instanceof ArrayBuffer
            ? resolve(result)
            : reject(new Error('GLB exporter did not return a binary asset.')),
          error => reject(error),
          { binary: true, onlyVisible: true, trs: true }
        );
      });
      const url = URL.createObjectURL(new Blob([binary], { type: 'model/gltf-binary' }));
      const link = document.createElement('a');
      const baseName = importedAsset.name.replace(/\\.[^.]+$/, '').replace(/[^a-z0-9_-]+/gi, '-') || 'holo-studio-assembly';
      link.href = url;
      link.download = `${baseName}-calibrated.glb`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setAssetStatus('Calibrated GLB exported in metres with visible mesh transforms. Visual section cuts are not baked; this is mesh interchange, not native CAD or engineering validation.');
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not export a calibrated GLB.');
    }
  }

  async function savePortableProject() {
    try {
      const archive = await createPortableScenePackage(history[history.length - 1], importedAsset?.sourceFile ?? null, assetNodeOverrides);
      const url = URL.createObjectURL(new Blob([archive], { type: 'application/zip' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `holo-studio-portable-${new Date().toISOString().replace(/[:.]/g, '-')}.holo.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(importedAsset
        ? 'Portable project exported with the committed scene, original asset and imported-node overrides.'
        : 'Portable project exported with the committed scene. No imported asset was attached.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not create the portable project.');
    }
  }

  async function openPortableProject(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    let candidateAsset: ImportedAsset | null = null;
    let candidateBaseState: Map<string, any> | null = null;
    try {
      if (file.size > 60 * 1024 * 1024) throw new Error('Portable project exceeds the 60 MB limit.');
      const result = await openPortableScenePackage(new Uint8Array(await file.arrayBuffer()));
      if (result.asset) {
        const sourceFile = new File([result.asset.bytes], result.asset.name);
        candidateAsset = await loadLocalAsset(sourceFile);
        if (candidateAsset.sourceSha256 !== result.asset.sha256) {
          disposeImportedAsset(candidateAsset.root);
          candidateAsset = null;
          throw new Error('Restored source asset SHA-256 did not match the portable manifest.');
        }
        candidateBaseState = captureNodeBaseState(candidateAsset.root);
        applyNodeOverrides(candidateAsset.root, result.assetOverrides ?? []);
        candidateAsset.root.position.x += 4;
      }
      assetNodeBaseStateRef.current = candidateBaseState;
      setAssetNodeOverrides(result.assetOverrides ?? []);
      setHistory(current => [...current, result.scene]);
      setImportedAsset(candidateAsset);
      clearSurfaceMeasurement();
      setAssetKnownLongestExtentMm('');
      setAssetMaterial('ABS');
      setSectionEnabled(false);
      setSectionAxis('x');
      setSectionOffset(0);
      setAiPreview(null);
      setSelected('');
      setExploded(false);
      setStatus(result.asset
        ? `Opened ${file.name}; scene and ${result.asset.name} asset verified.`
        : `Opened ${file.name}; canonical scene verified.`);
    } catch (error) {
      if (candidateAsset) disposeImportedAsset(candidateAsset.root);
      setStatus(error instanceof Error ? error.message : 'Could not open the portable project.');
    }
  }

  function saveSceneFile() {
    try {
      const json = serializeSceneDocument(history[history.length - 1]);
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `holo-studio-scene-${new Date().toISOString().replace(/[:.]/g, '-')}.holo-scene.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('Committed scene exported. Imported mesh assets are separate and are not embedded in this scene file.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not export the scene.');
    }
  }

  async function openSceneFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Scene file exceeds the 10 MB limit.');
      const nextScene = parseSceneDocument(await file.text());
      setHistory(current => [...current, nextScene]);
      setAiPreview(null);
      setSelected('');
      setExploded(false);
      setStatus(`Opened ${nextScene.name}. The previous scene remains available through Undo.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not open this scene file.');
    }
  }

  const scene = gesturePreview ?? aiPreview ?? history[history.length - 1];
  sceneRef.current = scene;
  const assemblyTree = useMemo(() => buildAssemblyTree(scene.entities.filter((entity: any) => entity.kind !== 'annotation')), [scene.entities]);
  const renderAssemblyTreeNode = (node: any, depth = 0): React.ReactNode => {
    const entity = node.entity;
    const quantityLabel = entity.attributes?.quantity && entity.attributes.quantity !== 1 ? ` ×${entity.attributes.quantity}` : '';
    return <div key={entity.id} style={{ paddingLeft: `${depth * 12}px` }}>
      {entity.kind === 'assembly'
        ? <button className={selected === entity.id || (selected === '' && depth === 0) ? 'tree-item active' : 'tree-item'} onClick={() => setSelected(entity.id)}>▣ {entity.name}{quantityLabel}</button>
        : entity.kind === 'part' || entity.kind === 'fastener'
          ? <button className={selected === entity.id ? 'tree-item active' : 'tree-item'} onClick={() => setSelected(entity.id)}>◈ {entity.name}{entity.kind === 'fastener' ? ' · fastener' : ''}{quantityLabel}</button>
          : <div className="tree-group">{entity.name} · {entity.kind}</div>}
      {node.children.map((child: any) => renderAssemblyTreeNode(child, depth + 1))}
    </div>;
  };
  const parts = scene.entities.filter((entity: any) => entity.kind === 'part');
  const assemblies = scene.entities.filter((entity: any) => entity.kind === 'assembly');
  const selectedPart = scene.entities.find((entity: any) => (entity.kind === 'part' || entity.kind === 'fastener') && entity.id === selected);
  const selectedSourceDocuments = scene.assets.filter((asset: any) => asset.kind === 'source_document');
  const selectedAnnotations = selectedPart ? scene.entities.filter((entity: any) => entity.kind === 'annotation' && scene.relationships.some((relationship: any) => relationship.kind === 'references' && relationship.from === entity.id && relationship.to === selectedPart.id)) : [];
  const visibleSelectedAnnotations = filterInspectionAnnotations(selectedAnnotations, { severity: annotationSeverityFilter, status: annotationStatusFilter });
  useEffect(() => {
    setPartNumberDraft(selectedPart?.attributes.partNumber ?? '');
    setBomMaterialDraft(selectedPart?.attributes.material ?? '');
    setBomQuantityDraft(String(selectedPart?.attributes?.quantity ?? 1));
    setPartNumberEvidenceStatus(selectedPart?.attributeEvidence?.partNumber?.status ?? 'observed');
    setMaterialEvidenceStatus(selectedPart?.attributeEvidence?.material?.status ?? 'observed');
    setPartNumberSourceRefs(selectedPart?.attributeEvidence?.partNumber?.sourceRefs ?? []);
    setMaterialSourceRefs(selectedPart?.attributeEvidence?.material?.sourceRefs ?? []);
    const fastenerSpec = selectedPart?.attributes?.fastenerSpecification ?? {};
    setFastenerSpecDraft({
      standard: fastenerSpec.standard ?? '',
      threadDesignation: fastenerSpec.threadDesignation ?? '',
      nominalDiameterMm: fastenerSpec.nominalDiameterMm === undefined ? '' : String(fastenerSpec.nominalDiameterMm),
      lengthMm: fastenerSpec.lengthMm === undefined ? '' : String(fastenerSpec.lengthMm),
      grade: fastenerSpec.grade ?? '',
      finish: fastenerSpec.finish ?? ''
    });
    setFastenerSpecEvidenceStatus(selectedPart?.attributeEvidence?.fastenerSpecification?.status ?? 'observed');
    setFastenerSpecSourceRefs(selectedPart?.attributeEvidence?.fastenerSpecification?.sourceRefs ?? []);
    setAnnotationDraft('');
    setAnnotationSeverity('info');
    setAnnotationSeverityFilter('all');
    setAnnotationStatusFilter('all');
    setAnnotationEditId(null);
    setAnnotationEditDraft('');
  }, [selectedPart?.id, selectedPart?.attributes?.partNumber, selectedPart?.attributes?.material, selectedPart?.attributes?.quantity, selectedPart?.attributeEvidence?.partNumber?.status, selectedPart?.attributeEvidence?.material?.status, selectedPart?.attributeEvidence?.partNumber?.sourceRefs?.join('|'), selectedPart?.attributeEvidence?.material?.sourceRefs?.join('|'), selectedPart?.attributes?.fastenerSpecification?.standard, selectedPart?.attributes?.fastenerSpecification?.threadDesignation, selectedPart?.attributes?.fastenerSpecification?.nominalDiameterMm, selectedPart?.attributes?.fastenerSpecification?.lengthMm, selectedPart?.attributes?.fastenerSpecification?.grade, selectedPart?.attributes?.fastenerSpecification?.finish, selectedPart?.attributeEvidence?.fastenerSpecification?.status, selectedPart?.attributeEvidence?.fastenerSpecification?.sourceRefs?.join('|')]);
  const selectedAssembly = assemblies.find((assembly: any) => assembly.id === selected);
  useEffect(() => setAssemblyQuantityDraft(String(selectedAssembly?.attributes?.quantity ?? 1)), [selectedAssembly?.id, selectedAssembly?.attributes?.quantity]);
  const selectedAssemblyHasChildren = selectedAssembly
    ? scene.entities.some((entity: any) => entity.parentId === selectedAssembly.id)
    : false;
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

  async function inspectEvidence(files: FileList | null, role: 'floor_plan' | 'photo' | 'scan') {
    if (!files || files.length === 0) return;
    setEvidenceStatus('Inspecting selected files locally…');
    try {
      const inspected: any[] = [];
      for (const file of Array.from(files)) {
        inspected.push(await inspectPropertyEvidenceFile(file, {
          id: `evidence-${crypto.randomUUID()}`,
          role
        }));
      }
      const next = [...evidenceItems, ...inspected];
      const manifest = createPropertyEvidenceManifest(next);
      setEvidenceItems(manifest.assets);
      setEvidenceFiles(current => { const nextFiles = new Map(current); Array.from(files).forEach((file, index) => nextFiles.set(inspected[index].id, file)); return nextFiles; });
      setEvidenceStatus(`Local checks passed for ${inspected.length} file(s). Nothing has been uploaded or transmitted.`);
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not inspect selected evidence.');
    }
  }

  function removeEvidence(id: string) {
    const next = evidenceItems.filter((item) => item.id !== id);
    setEvidenceItems(next);
    setEvidenceFiles(current => { const files = new Map(current); files.delete(id); return files; });
    setEvidenceStatus(next.length ? 'Evidence list updated locally.' : 'Local evidence list cleared.');
  }

  async function openPropertyScan(file: File) {
    try {
      const asset = await loadLocalAsset(file);
      setPropertyScanAsset(asset);
      const inspected = await inspectPropertyEvidenceFile(file, { id: `evidence-${crypto.randomUUID()}`, role: 'scan' });
      if (!evidenceItems.some(item => item.sha256 === inspected.sha256)) {
        const manifest = createPropertyEvidenceManifest([...evidenceItems, inspected]);
        setEvidenceItems(manifest.assets);
        setEvidenceFiles(current => new Map(current).set(inspected.id, file));
      }
      setPropertyScanKnownExtentMm('');
      setPropertyScanPosition([0, 0, 0]);
      setPropertyScanRotationY(0);
      setWalkMode(false);
      setEvidenceStatus(`Loaded local 3D scan preview: ${asset.name} · ${asset.meshCount} meshes · ${asset.triangleCount.toLocaleString()} triangles. Enter a known dimension to align it over the property draft.`);
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not load this 3D scan preview.');
    }
  }

  function updatePropertyScanOffset(axis: number, value: number) {
    if (!Number.isFinite(value)) return;
    setPropertyScanPosition(current => {
      const next: [number, number, number] = [...current];
      next[axis] = value;
      return next;
    });
  }

  function exportPropertyScanAlignment() {
    if (!propertyScanAsset?.sourceSha256 || !propertyScanRegistration) {
      setEvidenceStatus('Load a scan with a SHA-256 hash and enter a known dimension before exporting alignment settings.');
      return;
    }
    try {
      const alignmentDocument = createPropertyScanAlignmentDocument({
        sourceName: propertyScanAsset.name,
        sourceSha256: propertyScanAsset.sourceSha256,
        sourceDimensions: propertyScanAsset.dimensions,
        knownLongestExtentMm: Number(propertyScanKnownExtentMm),
        position: propertyScanPosition,
        rotationYDeg: propertyScanRotationY
      });
      const url = URL.createObjectURL(new Blob([JSON.stringify(alignmentDocument, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'holo-studio-scan-alignment.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setEvidenceStatus('Scan alignment settings exported with source SHA-256 binding. This file does not contain the scan or property project.');
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not export scan alignment settings.');
    }
  }

  async function openPropertyScanAlignment(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!propertyScanAsset?.sourceSha256) {
      setEvidenceStatus('Load the original scan before opening its alignment settings.');
      return;
    }
    try {
      if (file.size > 64 * 1024) throw new Error('Scan alignment settings file exceeds the 64 KB limit.');
      const alignment = parsePropertyScanAlignmentDocument(await file.text(), propertyScanAsset.sourceSha256);
      setPropertyScanKnownExtentMm(String(alignment.alignment.knownLongestExtentMm));
      setPropertyScanPosition([alignment.alignment.position[0], alignment.alignment.position[1], alignment.alignment.position[2]]);
      setPropertyScanRotationY(alignment.alignment.rotationYDeg);
      setEvidenceStatus('Scan alignment restored. The source SHA-256 matches the currently loaded scan.');
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not open scan alignment settings.');
    }
  }

  async function savePropertyProject() {
    try {
      if (evidenceItems.length > 9) throw new Error('Portable property projects currently support up to 9 evidence files. Remove unused evidence before saving.');
      const assets = await Promise.all(evidenceItems.map(async item => {
        const file = evidenceFiles.get(item.id);
        if (!file) throw new Error(`Original file bytes are unavailable for ${item.name}. Re-select that evidence before saving a portable project.`);
        return { id: item.id, bytes: new Uint8Array(await file.arrayBuffer()) };
      }));
      const scanAlignment = propertyScanAsset?.sourceSha256 && propertyScanRegistration
        ? createPropertyScanAlignmentDocument({
            sourceName: propertyScanAsset.name,
            sourceSha256: propertyScanAsset.sourceSha256,
            sourceDimensions: propertyScanAsset.dimensions,
            knownLongestExtentMm: Number(propertyScanKnownExtentMm),
            position: propertyScanPosition,
            rotationYDeg: propertyScanRotationY
          })
        : null;
      const archive = await createPropertyProjectPackage({
        project: { id: propertyProjectId, name: propertyProjectName },
        propertyDraft,
        evidence: evidenceItems,
        assets,
        scanAlignment,
        traceSession: propertyTraceEditorRef.current?.getSessionSnapshot() ?? traceSessionSnapshotRef.current
      });
      const url = URL.createObjectURL(new Blob([archive], { type: 'application/zip' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${propertyProjectName.trim().replace(/[^a-z0-9_-]+/gi, '-') || 'holo-property'}.holo-property`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setEvidenceStatus(`Portable property project saved with ${evidenceItems.length} verified evidence file(s). Floor-plan tracing edits not yet built into a 3D draft are not included.`);
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not save property project.');
    }
  }

  async function openPropertyProject(file: File) {
    try {
      if (file.size > 60 * 1024 * 1024) throw new Error('Property project exceeds the 60 MB package limit.');
      const parsed = await parsePropertyProjectPackage(new Uint8Array(await file.arrayBuffer()));
      const restoredFiles = new Map<string, File>();
      for (const asset of parsed.assets) {
        const metadata = parsed.evidence.find(item => item.id === asset.id);
        if (!metadata) throw new Error('Property package contains an unindexed evidence file.');
        restoredFiles.set(asset.id, new File([asset.bytes], metadata.name, { type: metadata.mimeType }));
      }
      const plan = parsed.evidence.find(item => item.role === 'floor_plan' && item.mimeType.startsWith('image/'));
      let nextPlanUrl = '';
      if (plan) {
        const planFile = restoredFiles.get(plan.id)!;
        nextPlanUrl = URL.createObjectURL(planFile);
      }
      const scan = parsed.evidence.find(item => item.role === 'scan');
      let nextScan: ImportedAsset | null = null;
      if (scan) {
        const scanFile = restoredFiles.get(scan.id)!;
        nextScan = await loadLocalAsset(scanFile);
      }
      if (floorPlanUrl) URL.revokeObjectURL(floorPlanUrl);
      if (propertyScanAsset) disposeImportedAsset(propertyScanAsset.root);
      restoringPropertyProjectRef.current = !!nextPlanUrl;
      setFloorPlanUrl(nextPlanUrl);
      setFloorPlanName(plan?.name ?? '');
      setPropertyDraft(parsed.propertyDraft);
      traceSessionSnapshotRef.current = parsed.traceSession;
      setTraceSessionSnapshot(parsed.traceSession);
      setRestoreTraceSession(parsed.traceSession);
      setEvidenceItems(parsed.evidence);
      setEvidenceFiles(restoredFiles);
      setPropertyProjectId(parsed.project.id);
      setPropertyProjectName(parsed.project.name);
      setPropertyScanAsset(nextScan);
      setWalkMode(false);
      if (parsed.scanAlignment && nextScan) {
        setPropertyScanKnownExtentMm(String(parsed.scanAlignment.alignment.knownLongestExtentMm));
        setPropertyScanPosition([parsed.scanAlignment.alignment.position[0], parsed.scanAlignment.alignment.position[1], parsed.scanAlignment.alignment.position[2]]);
        setPropertyScanRotationY(parsed.scanAlignment.alignment.rotationYDeg);
      } else {
        setPropertyScanKnownExtentMm('');
        setPropertyScanPosition([0, 0, 0]);
        setPropertyScanRotationY(0);
      }
      setEvidenceStatus(`Opened ${parsed.project.name}: ${parsed.evidence.length} evidence file(s) and ${parsed.propertyDraft ? 'a saved 3D property draft' : 'no generated 3D draft'} restored. Unbuilt tracing edits are not part of this package version.`);
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not open property project.');
    }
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
        setEvidenceFiles(current => new Map(current).set(inspected.id, file));
      }
      setFloorPlanUrl(URL.createObjectURL(file));
      setFloorPlanName(file.name);
      traceSessionSnapshotRef.current = null;
      setTraceSessionSnapshot(null);
      setRestoreTraceSession(null);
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

  function savePartMetadata() {
    if (!selectedPart) return;
    try {
      const next = applySceneCommand(scene, {
        type: 'entity.updatePartMetadata',
        entityId: selectedPart.id,
        partNumber: partNumberDraft.trim() || null,
        material: bomMaterialDraft.trim() || null,
        partNumberEvidenceStatus,
        materialEvidenceStatus,
        partNumberSourceRefs,
        materialSourceRefs,
        quantity: bomQuantityDraft === '' ? null : Number(bomQuantityDraft)
      });
      setHistory([...history, next]);
      setStatus(`Saved BOM metadata for ${selectedPart.name}. Part number evidence: ${partNumberEvidenceStatus}; material evidence: ${materialEvidenceStatus}. Undo is available.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save part metadata.');
    }
  }

  function saveAssemblyQuantity() {
    if (!selectedAssembly) return;
    try {
      const next = applySceneCommand(scene, {
        type: 'entity.updateAssemblyQuantity',
        entityId: selectedAssembly.id,
        quantity: assemblyQuantityDraft === '' ? null : Number(assemblyQuantityDraft)
      });
      setHistory(current => [...current, next]);
      setStatus(`Saved ${selectedAssembly.name} assembly quantity ${assemblyQuantityDraft || 1}. Descendant part and fastener quantities are multiplied, including nested assemblies.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save assembly quantity.');
    }
  }

  function updateFastenerSpecDraft(field: keyof typeof fastenerSpecDraft, value: string) {
    setFastenerSpecDraft(current => ({ ...current, [field]: value }));
    if (fastenerSpecEvidenceStatus === 'measured') setFastenerSpecEvidenceStatus('observed');
  }

  function saveFastenerSpecification() {
    if (!selectedPart || selectedPart.kind !== 'fastener') return;
    try {
      const next = applySceneCommand(scene, {
        type: 'entity.updateFastenerSpecification',
        entityId: selectedPart.id,
        specification: {
          standard: fastenerSpecDraft.standard || null,
          threadDesignation: fastenerSpecDraft.threadDesignation || null,
          nominalDiameterMm: fastenerSpecDraft.nominalDiameterMm === '' ? null : Number(fastenerSpecDraft.nominalDiameterMm),
          lengthMm: fastenerSpecDraft.lengthMm === '' ? null : Number(fastenerSpecDraft.lengthMm),
          grade: fastenerSpecDraft.grade || null,
          finish: fastenerSpecDraft.finish || null
        },
        evidenceStatus: fastenerSpecEvidenceStatus,
        sourceRefs: fastenerSpecSourceRefs
      });
      setHistory(current => [...current, next]);
      setStatus(`Saved typed fastener specification for ${selectedPart.name}. The values remain user-declared and are not engineering-certified.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save fastener specification.');
    }
  }

  async function attachPartSourceDocument(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || !selectedPart) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('Source documents are limited to 2 MB each.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const sha256 = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
      const asset = createEmbeddedSourceDocument({
        id: `source-${crypto.randomUUID()}`,
        name: file.name,
        mediaType: resolveSourceDocumentMediaType(file.type, file.name),
        bytes,
        sha256
      });
      const next = applySceneCommand(scene, { type: 'asset.attachSourceDocument', asset });
      setHistory(current => [...current, next]);
      if (linkSourceToPartNumber) setPartNumberSourceRefs(current => [...new Set([...current, asset.id])]);
      if (linkSourceToMaterial) setMaterialSourceRefs(current => [...new Set([...current, asset.id])]);
      if (linkSourceToFastenerSpec && selectedPart.kind === 'fastener') setFastenerSpecSourceRefs(current => [...new Set([...current, asset.id])]);
      setStatus(`Attached ${file.name} to the scene. Link it to the selected metadata fields, then save BOM metadata. The file is embedded in the scene; its contents are not independently verified.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not attach the source document.');
    }
  }

  async function downloadPartSourceDocument(asset: any) {
    try {
      const bytes = await verifyEmbeddedSourceDocument(asset);
      const blob = new Blob([bytes], { type: asset.mediaType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = asset.name || 'source-document';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not open the embedded source document.');
    }
  }

  function removePartSourceDocument(asset: any) {
    try {
      const next = applySceneCommand(scene, { type: 'asset.detachSourceDocument', assetId: asset.id });
      setHistory(current => [...current, next]);
      setStatus(`Removed ${asset.name || asset.id} from the scene. Undo is available.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not remove the source document.');
    }
  }

  function addInspectionAnnotation() {
    if (!selectedPart || !annotationDraft.trim()) return;
    try {
      const next = applySceneCommand(scene, {
        type: 'annotation.create',
        annotationId: `annotation-${crypto.randomUUID()}`,
        targetEntityId: selectedPart.id,
        text: annotationDraft,
        severity: annotationSeverity,
        createdAt: new Date().toISOString()
      });
      setHistory(current => [...current, next]);
      setAnnotationDraft('');
      setStatus(`Added ${annotationSeverity} inspection note to ${selectedPart.name}. Undo is available.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not add the inspection note.');
    }
  }

  function beginEditingInspectionAnnotation(annotation: any) {
    setAnnotationEditId(annotation.id);
    setAnnotationEditDraft(annotation.attributes.text);
    setAnnotationEditSeverity(annotation.attributes.severity);
  }

  function cancelEditingInspectionAnnotation() {
    setAnnotationEditId(null);
    setAnnotationEditDraft('');
  }

  function saveEditedInspectionAnnotation(annotation: any) {
    if (!annotationEditDraft.trim()) {
      setStatus('Inspection note text cannot be empty.');
      return;
    }
    try {
      const next = applySceneCommand(scene, {
        type: 'annotation.update',
        annotationId: annotation.id,
        text: annotationEditDraft,
        severity: annotationEditSeverity
      });
      setHistory(current => [...current, next]);
      cancelEditingInspectionAnnotation();
      setStatus('Updated inspection note. Undo is available.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not update the inspection note.');
    }
  }

  function updateInspectionAnnotation(annotation: any, updates: any) {
    try {
      const next = applySceneCommand(scene, {
        type: 'annotation.update',
        annotationId: annotation.id,
        ...updates
      });
      setHistory(current => [...current, next]);
      setStatus(`Updated inspection note for ${selectedPart?.name ?? 'component'}. Undo is available.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not update the inspection note.');
    }
  }

  function deleteInspectionAnnotation(annotation: any) {
    try {
      const next = applySceneCommand(scene, { type: 'annotation.delete', annotationId: annotation.id });
      setHistory(current => [...current, next]);
      setStatus('Deleted inspection note. Undo is available.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not delete the inspection note.');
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


  function deleteSelectedPart() {
    if (!selectedPart) return;
    try {
      const next = applySceneCommand(scene, {
        type: 'entity.deletePart',
        entityId: selectedPart.id
      });
      setHistory([...history, next]);
      setSelected('');
      setStatus(`Deleted ${selectedPart.name}. Undo is available.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not delete the selected component.');
    }
  }

  function reparentSelected() {
    const selectedHierarchyEntity = selectedPart ?? selectedAssembly;
    if (!selectedHierarchyEntity) return;
    const currentParentId = selectedHierarchyEntity.parentId ?? null;
    const parentId = reparentTargetId === null ? currentParentId : (reparentTargetId || null);
    if (parentId === currentParentId) {
      setStatus(`${selectedHierarchyEntity.name} is already under that assembly.`);
      return;
    }
    try {
      const next = applySceneCommand(scene, {
        type: 'entity.reparent',
        entityId: selectedHierarchyEntity.id,
        parentId
      });
      setHistory([...history, next]);
      setStatus(parentId
        ? `${selectedHierarchyEntity.name} moved under ${assemblies.find((item: any) => item.id === parentId)?.name ?? 'the selected assembly'}. Undo is available.`
        : `${selectedHierarchyEntity.name} moved to the top level. Undo is available.`);
      setReparentTargetId(null);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not reparent the selected item.');
    }
  }


  function createPrimitivePart() {
    const name = newPartName.trim();
    const sizeMm = newPartSizeMm.map(Number);
    const positionMm = newPartPositionMm.map(Number);
    if (!name) {
      setStatus('Enter a component name before creating it.');
      return;
    }
    if (sizeMm.some(value => !Number.isFinite(value) || value <= 0 || value > 1000000)) {
      setStatus('Enter three positive component dimensions in millimetres (maximum 1,000,000 mm each).');
      return;
    }
    if (positionMm.some(value => !Number.isFinite(value) || Math.abs(value) > 1000000)) {
      setStatus('Enter finite component position coordinates within ±1,000,000 mm.');
      return;
    }
    const entityId = `part-${crypto.randomUUID()}`;
    try {
      const next = applySceneCommand(scene, {
        type: 'entity.createPart',
        entityId,
        name,
        shape: newPartShape,
        size: sizeMm.map(value => value / 1000),
        position: positionMm.map(value => value / 1000),
        color: newPartColor,
        material: newPartMaterial,
        parentId: newPartParent || null
      });
      setHistory([...history, next]);
      setSelected(entityId);
      setStatus(`Created ${name} as an editable parametric component. Dimensions are user-entered and not independently measured; Undo is available.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not create the component.');
    }
  }

  function createSubassembly() {
    if (!selectedPart) return;
    const name = newAssemblyName.trim();
    if (!name) return;
    const entityId = `assembly-${crypto.randomUUID()}`;
    const parentId = selectedPart.parentId ?? null;
    try {
      const next = applySceneCommand(scene, {
        type: 'assembly.create',
        entityId,
        name,
        parentId
      });
      setHistory([...history, next]);
      setReparentTargetId(entityId);
      setNewAssemblyName('');
      setStatus(`Created subassembly ${name}. Reparent the selected part into it; both changes are undoable.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not create the subassembly.');
    }
  }

  function deleteSelectedAssembly() {
    if (!selectedAssembly || selectedAssemblyHasChildren) return;
    try {
      const next = applySceneCommand(scene, {
        type: 'assembly.delete',
        entityId: selectedAssembly.id
      });
      setHistory([...history, next]);
      setSelected('');
      setStatus(`Deleted empty assembly ${selectedAssembly.name}. Undo is available.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not delete the assembly.');
    }
  }

  async function loadDraft() {
    setStatus('Loading local draft…');
    try {
      const response = await fetch(localApiUrl('/draft'), {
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
    <section className={`activation-panel activation-panel--${gestureStatus}`} aria-live="polite">
      <div className="activation-copy">
        <span className="panel-kicker">WEARABLE DOUBLE-CLICK · PROTOTYPE 1</span>
        <strong>{gestureStatus === 'active' ? 'HOLO STUDIO ONLINE' : gestureStatus === 'starting' ? 'INITIALIZING' : gestureStatus === 'error' ? 'CAMERA ERROR' : 'SYSTEM STANDBY'}</strong>
        <p>Clip-on USB button: send Ctrl + Alt + Shift + H twice. The app must already be open. Camera and hand tracking stay off in standby.</p>
      </div>
      <button className="activation-test" onClick={handleActivationTestClick}>Double-click to {gestureStatus === 'active' ? 'stand by' : 'activate'}</button>
      <label className="voice-feedback"><input type="checkbox" checked={voiceFeedback} onChange={(event) => setVoiceFeedback(event.target.checked)} /> Voice status feedback</label>
      <label className="voice-feedback"><input type="checkbox" checked={twoHandScaleEnabled} disabled={gestureStatus === 'active' || gestureStatus === 'starting'} onChange={(event) => setTwoHandScaleEnabled(event.target.checked)} /> Two-hand pinch scaling</label>
      <div className="camera-source">
        <label htmlFor="holo-camera-source">Gesture camera</label>
        <select id="holo-camera-source" value={selectedCameraId} onChange={(event) => setSelectedCameraId(event.target.value)}>
          <option value="">System default camera</option>
          {cameraDevices.map((device, index) => <option key={device.deviceId || index} value={device.deviceId}>{device.label || `Camera ${index + 1}`}</option>)}
        </select>
        <button className="secondary small" onClick={() => void refreshCameraDevices()}>Refresh</button>
      </div>
      {cameraPreviewStream && <div className="camera-preview">
        <video ref={cameraPreviewRef} autoPlay muted playsInline aria-label="Live local gesture camera preview" />
        <small>LIVE CAMERA PREVIEW · LOCAL ONLY</small>
        <div className={`camera-framing camera-framing--${cameraFraming.state}`} role="status" aria-live="polite">
          <span className="camera-framing-dot" aria-hidden="true" />
          <span>FRAMING CHECK · {cameraFraming.message}</span>
        </div>
      </div>}
      <div className="audio-source">
        <label htmlFor="holo-audio-source">Microphone input</label>
        <select id="holo-audio-source" value={selectedAudioInputId} onChange={(event) => setSelectedAudioInputId(event.target.value)}>
          <option value="">System default microphone</option>
          {audioDevices.map((device, index) => <option key={device.deviceId || index} value={device.deviceId}>{device.label || `Microphone ${index + 1}`}</option>)}
        </select>
        <button className="secondary small" onClick={() => void refreshAudioInputs()}>Refresh</button>
        <button className="secondary small" onClick={micMonitoring ? stopMicrophoneTest : () => void startMicrophoneTest()}>{micMonitoring ? 'Stop mic test' : 'Test microphone'}</button>
        <div className="mic-meter" role="meter" aria-label="Microphone input level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(micLevel * 100)}><span style={{ width: `${Math.round(micLevel * 100)}%` }} /></div>
        <button className="secondary small" onClick={() => speakText('Holo Studio audio test. Systems online.')}>Test speaker / earpiece</button>
      </div>
      <small>Screen test: double-click the button. Keyboard test: Ctrl + Alt + Shift + H twice. Single presses are ignored. The mic meter does not record or transcribe audio. Speech output uses the system default audio device.</small>
    </section>
    <div className="workspace-tabs" role="tablist" aria-label="Workspace">
      <button role="tab" aria-selected={workspace === 'rnd'} onClick={() => { setWorkspace('rnd'); setWalkMode(false); }}>Manufacturing R&D</button>
      <button role="tab" aria-selected={workspace === 'property'} onClick={() => { setWorkspace('property'); setWalkMode(false); if (gestureStatus === 'active') void toggleGestures(); }}>Real-estate studio</button>
    </div>
    {workspace === 'property' ? <>
      <section className="viewport property-viewport" aria-label="Full-colour synthetic property preview">
        <PropertyViewport property={propertyDraft ?? undefined} scanAsset={propertyScanAsset ?? undefined} scanRegistration={propertyScanRegistration} walkMode={walkMode} openDoorIds={openDoorIds} onDoorToggle={(openingId) => setOpenDoorIds((current) => current.includes(openingId) ? current.filter((id) => id !== openingId) : [...current, openingId])} onRoomChange={setActiveRoom} />
        <div className="property-hud">{propertyScanAsset ? propertyScanRegistration ? 'SCAN-TO-PLAN ALIGNMENT · CALIBRATED OVERLAY · DRAG TO ORBIT' : 'IMPORTED 3D SCAN PREVIEW · DRAG TO ORBIT · SCROLL TO ZOOM' : walkMode ? 'FIRST-PERSON WALK · WASD / ARROWS TO MOVE · DRAG TO LOOK' : propertyDraft ? 'USER-TRACED PROPERTY DRAFT · FULL-COLOUR GEOMETRY PREVIEW' : 'PROPERTY PREVIEW · SYNTHETIC FOUR-ROOM APARTMENT'}</div>
      </section>
      <nav>
        <button disabled={!!propertyScanAsset} onClick={() => setWalkMode(!walkMode)}>{walkMode ? 'Exit walkthrough' : 'Start first-person walkthrough'}</button>
      </nav>
      <p className="scene-status">Active room: {activeRoom} · Full-colour material preview · Synthetic test data, not an actual property</p>
      <section className="evidence-panel">
        <div><h2>Property project</h2><p>Portable local project archive · original evidence, verified hashes, generated 3D draft and scan alignment.</p></div>
        <label>Project name <input value={propertyProjectName} maxLength={120} onChange={event => setPropertyProjectName(event.target.value)} /></label>
        <div className="panel-actions"><button onClick={() => void savePropertyProject()}>Save property project</button><label className="file-picker">Open property project<input type="file" accept=".holo-property,.zip,application/zip" onChange={async event => { const input = event.currentTarget; const file = input.files?.[0]; input.value = ''; if (file) await openPropertyProject(file); }} /></label></div>
        <div><h2>Property evidence intake</h2><p>Files are inspected locally for type and SHA-256. AI analysis is never automatic; if requested in the floor-plan editor, the selected image is sent only to local Ollama on this computer.</p></div>
        <label>Floor plan <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'floor_plan'); input.value = ''; }} /></label>
        <label>Open a floor-plan image for tracing <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (event) => { const input = event.currentTarget; const file = input.files?.[0]; if (file) await openFloorPlanForTracing(file); input.value = ''; }} /></label>
        <label>Property photos <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'photo'); input.value = ''; }} /></label>
        <label>3D scan/model <input type="file" accept=".glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json,model/obj,model/stl,application/sla" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'scan'); input.value = ''; }} /></label>
        <label className="property-scan-picker">Preview a 3D scan locally <input type="file" accept=".glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json,model/obj,model/stl,application/sla" onChange={async (event) => { const input = event.currentTarget; const file = input.files?.[0]; input.value = ''; if (file) await openPropertyScan(file); }} /></label>
        {propertyScanAsset && <>
          <div className="evidence-item">
            <span>{propertyScanAsset.name} · {propertyScanAsset.meshCount} meshes · {propertyScanAsset.triangleCount.toLocaleString()} triangles</span>
            <button onClick={() => { setPropertyScanAsset(null); setPropertyScanKnownExtentMm(''); setPropertyScanPosition([0, 0, 0]); setPropertyScanRotationY(0); setEvidenceStatus('3D scan preview closed.'); }}>Close scan preview</button>
          </div>
          <div className="scan-alignment-controls" data-testid="scan-alignment-controls">
            <strong>Register scan against the property draft</strong>
            <p>Enter the scan's known longest bounding-box extent to convert it to metres, then adjust its position and Y rotation to align it with the traced property. This is manual registration, not AI reconstruction.</p>
            <label>Known longest scan extent (mm)
              <input type="number" min="0.01" step="1" aria-label="Known longest scan extent (mm)" value={propertyScanKnownExtentMm} onChange={event => setPropertyScanKnownExtentMm(event.currentTarget.value)} />
            </label>
            <div className="scan-alignment-offsets">
              {(['X', 'Y', 'Z'] as const).map((axis, index) => <label key={axis}>Scan offset {axis} (m)
                <input type="number" step="0.1" aria-label={`Scan offset ${axis} (m)`} value={propertyScanPosition[index]} onChange={event => { if (event.currentTarget.value.trim() !== '') updatePropertyScanOffset(index, Number(event.currentTarget.value)); }} />
              </label>)}
              <label>Scan rotation Y (degrees)
                <input type="number" step="1" aria-label="Scan rotation Y (degrees)" value={propertyScanRotationY} onChange={event => { if (event.currentTarget.value.trim() !== '') setPropertyScanRotationY(Number(event.currentTarget.value)); }} />
              </label>
            </div>
            <div className="panel-actions">
              <button className="secondary" onClick={() => { setPropertyScanPosition([0, 0, 0]); setPropertyScanRotationY(0); }}>Reset alignment</button>
              <button onClick={exportPropertyScanAlignment} disabled={!propertyScanRegistration || !propertyScanAsset.sourceSha256}>Export alignment settings</button>
              <label className="file-picker">Open alignment settings<input type="file" accept="application/json,.json" onChange={openPropertyScanAlignment} /></label>
            </div>
            <p className="muted">{propertyScanRegistration ? `Calibrated at ${propertyScanRegistration.scaleMetersPerSourceUnit.toFixed(6)} m per source unit. Scan overlay and property draft share metre coordinates.` : 'Scan remains in standalone preview mode until a valid known extent is entered.'} Source asset remains unchanged and local to this session.</p>
          </div>
        </>}
        {evidenceItems.length > 0 ? <div className="evidence-list">
          <p>{evidenceItems.length} local evidence item(s) · {(evidenceItems.reduce((sum, item) => sum + item.sizeBytes, 0) / (1024 * 1024)).toFixed(2)} MB</p>
          {evidenceItems.map((item) => <div className="evidence-item" key={item.id}><span>{item.name} · {item.role} · {item.mimeType}</span><button onClick={() => removeEvidence(item.id)}>Remove</button></div>)}
          <button onClick={() => { setEvidenceItems([]); setEvidenceFiles(new Map()); setEvidenceStatus('Local evidence list cleared.'); }}>Clear evidence list</button>
        </div> : <p>No property evidence selected yet.</p>}
        <p role="status">{evidenceStatus}</p>
      </section>
      {floorPlanUrl ? <PropertyPlanTraceEditor ref={propertyTraceEditorRef} imageUrl={floorPlanUrl} imageName={floorPlanName} onPropertyChange={handlePropertyChange} onSessionChange={handleTraceSessionChange} restoreSession={restoreTraceSession} restoredPropertyDraft={propertyDraft} /> : <section className="plan-trace-empty"><h2>Build from a real floor plan</h2><p>Choose a floor-plan image to start local scale calibration, room tracing and door/window annotation. The synthetic apartment remains available as a reference until you build a draft.</p></section>}
      <p>Use WASD or arrow keys to walk and drag the viewport to look around. Click any door panel to open or close it. Stairs, furniture collision and AI reconstruction are not yet available.</p>
    </> : <>
    <div className="rnd-layout">
      <aside className="workspace-panel parts-panel">
        <h2>Model hierarchy</h2>
        <p className="panel-kicker">Assembly · {parts.length} components</p>
        <div aria-label="Nested assembly hierarchy">
          {assemblyTree.map((node: any) => renderAssemblyTreeNode(node))}
        </div>
      </aside>
      <section className="viewport" aria-label="Interactive 3D assembly test bench">
        <div className="performance-readout" aria-live="off">
          {!frameStats || frameStats.fps === null
            ? 'FPS: measuring…'
            : `FPS: ${frameStats.fps.toFixed(1)} · P95: ${frameStats.p95FrameTimeMs?.toFixed(1) ?? '—'} ms`}
        </div>
        <Canvas gl={createClippingRenderer} camera={{ position: [3, 2, 6], fov: 42 }} onPointerMissed={() => setSelected('')}>
          <SceneRig gestureRef={gestureSceneRef} />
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
              name={part.id}
              position={position as [number, number, number]}
              quaternion={part.transform.rotation as [number, number, number, number]}
              scale={part.transform.scale as [number, number, number]}
              onClick={(event) => { event.stopPropagation(); setSelected(part.id); }}
            >
              {(part.attributes.shape ?? 'frustum') === 'box'
                ? <boxGeometry args={[size[0], size[1], size[2]]} />
                : (part.attributes.shape ?? 'frustum') === 'sphere'
                  ? <sphereGeometry args={[size[0] / 2, 24, 16]} />
                  : <cylinderGeometry args={[size[0] / 2, size[2] / 2, size[1], 32]} />}
              <meshStandardMaterial
                color={selected === part.id ? '#ffce61' : material?.baseColor ?? '#aab9c4'}
                transparent
                opacity={part.name === 'body' ? 0.45 : 1}
              />
            </mesh>;
          })}
          {importedAsset && <primitive object={importedAsset.root} onClick={handleImportedSurfaceClick} />}
          {surfaceMeasureFirstPoint && <mesh position={surfaceMeasureFirstPoint}>
            <sphereGeometry args={[0.055, 16, 12]} />
            <meshBasicMaterial color="#ffce61" depthTest={false} />
          </mesh>}
          {surfaceMeasurement && <>
            <mesh position={surfaceMeasurement.startWorld}>
              <sphereGeometry args={[0.055, 16, 12]} />
              <meshBasicMaterial color="#ffce61" depthTest={false} />
            </mesh>
            <mesh position={surfaceMeasurement.endWorld}>
              <sphereGeometry args={[0.055, 16, 12]} />
              <meshBasicMaterial color="#58d6e6" depthTest={false} />
            </mesh>
          </>}
        </Canvas>
        {gestureStatus === 'active' && reticle && (
          <div className="reticle" aria-hidden="true" style={{ left: `${(reticle[0] + 1) * 50}%`, top: `${(1 - reticle[1]) * 50}%` }} />
        )}
        {gesturePreview && <div className="preview-badge">Preview — release pinch to commit, tracking loss cancels</div>}
      </section>
      <aside className="workspace-panel inspector-panel">
        <h2>Inspector</h2>
        <label className="field-label" htmlFor="ref-mm">Known longest bounding-box extent (mm)</label>
        <input id="ref-mm" type="number" min="1" max="5000" value={refMm} onChange={(event) => setRefMm(Math.min(5000, Math.max(1, Number(event.target.value) || 1)))} />
        <p className="muted">Calibration: {mmPerUnit > 0 ? `${mmPerUnit.toFixed(2)} mm per scene unit` : 'unavailable'} — enter a real dimension.</p>
        {selectedPart ? <>
          <p className="panel-kicker">Selected component</p>
          <h3>{selectedPart.name}</h3>
          <section className="metadata-form" aria-label="Manufacturing BOM metadata">
            <h4>Manufacturing metadata</h4>
            <label className="field-label" htmlFor="bom-part-number">Part number</label>
            <input id="bom-part-number" maxLength={128} value={partNumberDraft} onChange={(event) => { setPartNumberDraft(event.target.value); if (partNumberEvidenceStatus === 'measured') setPartNumberEvidenceStatus('observed'); }} placeholder="Enter a verified part number" />
            <label className="field-label" htmlFor="bom-physical-material">Physical material</label>
            <select id="bom-physical-material" value={bomMaterialDraft} onChange={(event) => { setBomMaterialDraft(event.target.value); if (materialEvidenceStatus === 'measured') setMaterialEvidenceStatus('observed'); }}>
              <option value="">Unspecified</option>
              {bomMaterialDraft && !Object.prototype.hasOwnProperty.call(MATERIALS, bomMaterialDraft) && <option value={bomMaterialDraft}>{bomMaterialDraft} · existing</option>}
              {Object.keys(MATERIALS).map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <label className="field-label" htmlFor="bom-quantity">Quantity per modeled component</label>
            <input id="bom-quantity" type="number" min="1" max="1000000" step="1" value={bomQuantityDraft} onChange={(event) => setBomQuantityDraft(event.target.value)} />
            <h5>Source documents</h5>
            <p className="muted">Attach a drawing, datasheet or supplier document (PDF, image, CSV, JSON, STEP or DXF). Files up to 2 MB each (4 MB total per scene) are embedded so they travel with the scene export.</p>
            <label className="field-label" htmlFor="bom-source-document">Attach source document</label>
            <input id="bom-source-document" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json,.step,.stp,.dxf,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/csv,application/json,model/step,application/step,application/dxf" onChange={attachPartSourceDocument} />
            <label className="check-row"><input type="checkbox" checked={linkSourceToPartNumber} onChange={(event) => setLinkSourceToPartNumber(event.target.checked)} /> Link new documents to part-number evidence</label>
            <label className="check-row"><input type="checkbox" checked={linkSourceToMaterial} onChange={(event) => setLinkSourceToMaterial(event.target.checked)} /> Link new documents to material evidence</label>
            {selectedPart.kind === 'fastener' && <label className="check-row"><input type="checkbox" checked={linkSourceToFastenerSpec} onChange={(event) => setLinkSourceToFastenerSpec(event.target.checked)} /> Link new documents to fastener specification evidence</label>}
            {selectedSourceDocuments.length > 0 && <div className="source-document-list">
              {selectedSourceDocuments.map((asset: any) => <div className="source-document-row" key={asset.id}>
                <span>{asset.name || asset.id} · {Math.round((asset.embeddedData?.data?.length ?? 0) * 0.75 / 1024)} KB</span>
                <div className="source-document-actions"><button className="secondary small" type="button" onClick={() => downloadPartSourceDocument(asset)}>Open</button><button className="secondary small" type="button" onClick={() => removePartSourceDocument(asset)}>Remove</button></div>
                <div className="source-document-links">
                  <label><input type="checkbox" checked={partNumberSourceRefs.includes(asset.id)} onChange={(event) => { const checked = event.target.checked; setPartNumberSourceRefs(current => checked ? [...new Set([...current, asset.id])] : current.filter(id => id !== asset.id)); if (!checked && partNumberSourceRefs.length === 1 && partNumberEvidenceStatus === 'measured') setPartNumberEvidenceStatus('observed'); }} /> Part number</label>
                  <label><input type="checkbox" checked={materialSourceRefs.includes(asset.id)} onChange={(event) => { const checked = event.target.checked; setMaterialSourceRefs(current => checked ? [...new Set([...current, asset.id])] : current.filter(id => id !== asset.id)); if (!checked && materialSourceRefs.length === 1 && materialEvidenceStatus === 'measured') setMaterialEvidenceStatus('observed'); }} /> Material</label>
                  {selectedPart.kind === 'fastener' && <label><input type="checkbox" checked={fastenerSpecSourceRefs.includes(asset.id)} onChange={(event) => { const checked = event.target.checked; setFastenerSpecSourceRefs(current => checked ? [...new Set([...current, asset.id])] : current.filter(id => id !== asset.id)); if (!checked && fastenerSpecSourceRefs.length === 1 && fastenerSpecEvidenceStatus === 'measured') setFastenerSpecEvidenceStatus('observed'); }} /> Fastener spec</label>}
                </div>
              </div>)}
            </div>}
            <label className="field-label" htmlFor="bom-part-number-evidence">Part number evidence</label>
            <select id="bom-part-number-evidence" value={partNumberEvidenceStatus} onChange={(event) => setPartNumberEvidenceStatus(event.target.value)}>
              {partNumberSourceRefs.length > 0 && <option value="measured">Measured · linked source</option>}
              <option value="observed">User observed / entered</option>
              <option value="inferred">Inferred</option>
              <option value="ai_suggested">AI suggested</option>
              <option value="unknown">Unknown</option>
            </select>
            <label className="field-label" htmlFor="bom-material-evidence">Physical material evidence</label>
            <select id="bom-material-evidence" value={materialEvidenceStatus} onChange={(event) => setMaterialEvidenceStatus(event.target.value)}>
              {materialSourceRefs.length > 0 && <option value="measured">Measured · linked source</option>}
              <option value="observed">User observed / entered</option>
              <option value="inferred">Inferred</option>
              <option value="ai_suggested">AI suggested</option>
              <option value="unknown">Unknown</option>
            </select>
            <button className="secondary small" onClick={savePartMetadata}>Save BOM metadata</button>
            <p className="muted">This metadata is saved in the scene and included in BOM exports. Choose an evidence state honestly; measured status requires an attached source record, and Holo Studio does not verify entered values.</p>
          </section>
          {selectedPart.kind === 'fastener' && <section className="metadata-form" aria-label="Fastener specification">
            <h4>Fastener specification</h4>
            <p className="muted">Enter values from a drawing, datasheet or physical measurement. Holo Studio does not infer standards, threads or grades from mesh geometry.</p>
            <label className="field-label" htmlFor="fastener-standard">Standard</label>
            <select id="fastener-standard" value={fastenerSpecDraft.standard} onChange={(event) => updateFastenerSpecDraft('standard', event.target.value)}>
              <option value="">Unspecified</option>
              <option value="ISO_4014">ISO 4014 · Hexagon head bolts</option>
              <option value="ISO_4762">ISO 4762 · Hexagon socket head cap screws</option>
              <option value="ISO_4032">ISO 4032 · Hexagon nuts</option>
              <option value="ISO_7380">ISO 7380 · Button head screws</option>
              <option value="DIN_933">DIN 933 · Hexagon head screws</option>
              <option value="DIN_912">DIN 912 · Socket head cap screws</option>
              <option value="ASME_B18_2_1">ASME B18.2.1 · Inch bolts/screws</option>
              <option value="ASME_B18_2_2">ASME B18.2.2 · Inch nuts</option>
              <option value="OTHER">Other (specify in notes)</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
            <label className="field-label" htmlFor="fastener-thread">Thread designation</label>
            <input id="fastener-thread" maxLength={64} value={fastenerSpecDraft.threadDesignation} onChange={(event) => updateFastenerSpecDraft('threadDesignation', event.target.value)} placeholder="e.g. M6 × 1 or 1/4-20 UNC" />
            <label className="field-label" htmlFor="fastener-diameter">Nominal diameter (mm)</label>
            <input id="fastener-diameter" type="number" min="0.001" max="1000" step="any" value={fastenerSpecDraft.nominalDiameterMm} onChange={(event) => updateFastenerSpecDraft('nominalDiameterMm', event.target.value)} placeholder="e.g. 6" />
            <label className="field-label" htmlFor="fastener-length">Nominal length (mm)</label>
            <input id="fastener-length" type="number" min="0.001" max="10000" step="any" value={fastenerSpecDraft.lengthMm} onChange={(event) => updateFastenerSpecDraft('lengthMm', event.target.value)} placeholder="e.g. 25" />
            <label className="field-label" htmlFor="fastener-grade">Grade / property class</label>
            <input id="fastener-grade" maxLength={64} value={fastenerSpecDraft.grade} onChange={(event) => updateFastenerSpecDraft('grade', event.target.value)} placeholder="e.g. 8.8, 10.9, A2-70" />
            <label className="field-label" htmlFor="fastener-finish">Finish / coating</label>
            <input id="fastener-finish" maxLength={64} value={fastenerSpecDraft.finish} onChange={(event) => updateFastenerSpecDraft('finish', event.target.value)} placeholder="e.g. zinc plated, black oxide" />
            <label className="field-label" htmlFor="fastener-spec-evidence">Specification evidence</label>
            <select id="fastener-spec-evidence" value={fastenerSpecEvidenceStatus} onChange={(event) => setFastenerSpecEvidenceStatus(event.target.value)}>
              {fastenerSpecSourceRefs.length > 0 && <option value="measured">Measured · linked source</option>}
              <option value="observed">User observed / entered</option><option value="inferred">Inferred</option><option value="ai_suggested">AI suggested</option><option value="unknown">Unknown</option>
            </select>
            <p className="muted">{fastenerSpecSourceRefs.length} linked source document(s) for this specification.</p>
            <button className="secondary small" onClick={saveFastenerSpecification}>Save fastener specification</button>
          </section>}
          <section className="metadata-form" aria-label="Inspection annotations">
            <h4>Inspection notes</h4>
            <label className="field-label" htmlFor="inspection-note">Add a finding or design question</label>
            <textarea id="inspection-note" maxLength={1000} value={annotationDraft} onChange={(event) => setAnnotationDraft(event.target.value)} placeholder="e.g. Check clearance around the shaft before release" />
            <label className="field-label" htmlFor="inspection-severity">Severity</label>
            <select id="inspection-severity" value={annotationSeverity} onChange={(event) => setAnnotationSeverity(event.target.value)}>
              <option value="info">Information</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>
            <button className="secondary small" onClick={addInspectionAnnotation} disabled={!annotationDraft.trim()}>Add inspection note</button>
            {selectedAnnotations.length === 0 ? <p className="muted">No inspection notes for this component yet.</p> : <>
              <div className="inspection-filter-row">
                <label className="field-label" htmlFor="inspection-filter-severity">Filter severity</label>
                <select id="inspection-filter-severity" aria-label="Filter inspection notes by severity" value={annotationSeverityFilter} onChange={(event) => setAnnotationSeverityFilter(event.target.value)}>
                  <option value="all">All severities</option><option value="critical">Critical</option><option value="warning">Warning</option><option value="info">Information</option>
                </select>
                <label className="field-label" htmlFor="inspection-filter-status">Filter status</label>
                <select id="inspection-filter-status" aria-label="Filter inspection notes by status" value={annotationStatusFilter} onChange={(event) => setAnnotationStatusFilter(event.target.value)}>
                  <option value="all">All statuses</option><option value="open">Open</option><option value="resolved">Resolved</option>
                </select>
              </div>
              <p className="muted">Showing {visibleSelectedAnnotations.length} of {selectedAnnotations.length} notes.</p>
              {visibleSelectedAnnotations.length === 0 ? <p className="muted">No notes match these filters.</p> : visibleSelectedAnnotations.map((annotation: any) => <article className="inspection-note" key={annotation.id}>
                {annotationEditId === annotation.id ? <>
                  <label className="field-label" htmlFor={`inspection-edit-text-${annotation.id}`}>Edit note</label>
                  <textarea id={`inspection-edit-text-${annotation.id}`} aria-label="Edit inspection note text" maxLength={1000} value={annotationEditDraft} onChange={(event) => setAnnotationEditDraft(event.target.value)} />
                  <label className="field-label" htmlFor={`inspection-edit-severity-${annotation.id}`}>Edit severity</label>
                  <select id={`inspection-edit-severity-${annotation.id}`} aria-label="Edit inspection note severity" value={annotationEditSeverity} onChange={(event) => setAnnotationEditSeverity(event.target.value)}>
                    <option value="info">Information</option><option value="warning">Warning</option><option value="critical">Critical</option>
                  </select>
                  <div className="button-row">
                    <button className="secondary small" onClick={() => saveEditedInspectionAnnotation(annotation)} disabled={!annotationEditDraft.trim()}>Save note changes</button>
                    <button className="secondary small" onClick={cancelEditingInspectionAnnotation}>Cancel edit</button>
                  </div>
                </> : <>
                  <div className="inspection-note-heading"><b>{annotation.attributes.severity.toUpperCase()}</b><span>{annotation.attributes.status}</span></div>
                  <p>{annotation.attributes.text}</p>
                  <small>{new Date(annotation.attributes.createdAt).toLocaleString()}</small>
                  <div className="button-row">
                    <button className="secondary small" onClick={() => beginEditingInspectionAnnotation(annotation)}>Edit note</button>
                    <button className="secondary small" onClick={() => updateInspectionAnnotation(annotation, { status: annotation.attributes.status === 'open' ? 'resolved' : 'open' })}>{annotation.attributes.status === 'open' ? 'Resolve note' : 'Reopen note'}</button>
                    <button className="secondary small" onClick={() => deleteInspectionAnnotation(annotation)}>Delete note</button>
                  </div>
                </>}
              </article>)}
            </>}
            <p className="muted">Notes are attached to this component in the scene and remain separate from engineering certification or automated safety decisions.</p>
          </section>
          <dl>
            <dt>Entity ID</dt><dd>{selectedPart.id}</dd>
            <dt>Position</dt><dd>{selectedPart.transform.translation.map((value: number) => value.toFixed(2)).join(', ')}</dd>
            <dt>Dimensions</dt><dd>{(selectedPart.attributes.legacySize ?? []).map((value: number) => value.toFixed(2)).join(' × ') || 'Not specified'}</dd>
            <dt>Physical material</dt><dd>{selectedPart.attributes.material ?? materialsById.get(selectedPart.materialRefs?.[0])?.name ?? 'Unassigned'}</dd>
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
          <label className="field-label" htmlFor="part-material">Preview material (visual only)</label>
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
      </aside>
    </div>
    <nav>
      <button onClick={() => setExploded(!exploded)}>{exploded ? 'Assemble' : 'Explode'}</button>
      <button onClick={exportSceneBom}>Export manufacturing BOM</button>
      <button onClick={exportBomRevisionDiff} disabled={history.length < 2 || Boolean(aiPreview || gesturePreview)}>Export BOM revision diff</button>
      <button onClick={exportInspectionReport} disabled={!scene.entities.some((entity: any) => entity.kind === 'annotation')}>Export inspection report</button>
      <select aria-label="Select part" value={selectedPart?.id ?? ''} onChange={(event) => setSelected(event.target.value)}>
        <option value="">Select part</option>
        {parts.map((part: any) => <option key={part.id} value={part.id}>{part.name}</option>)}
      </select>
      <button disabled={!selectedPart} onClick={moveSelected}>Move selected</button>
      <button disabled={!selectedPart} onClick={deleteSelectedPart}>Delete selected component</button>
      <input aria-label="New subassembly name" placeholder="New subassembly name" value={newAssemblyName} onChange={(event) => setNewAssemblyName(event.target.value)} />
      <button disabled={!selectedPart || !newAssemblyName.trim()} onClick={createSubassembly}>Create subassembly</button>
      <select aria-label="Reparent selected item to assembly" value={reparentTargetId ?? selectedPart?.parentId ?? selectedAssembly?.parentId ?? ''} onChange={(event) => setReparentTargetId(event.target.value)}>
        <option value="">Top level</option>
        {assemblies.filter((assembly: any) => assembly.id !== selectedAssembly?.id).map((assembly: any) => <option key={assembly.id} value={assembly.id}>{assembly.name}</option>)}
      </select>
      <button disabled={!selectedPart && !selectedAssembly} onClick={reparentSelected}>Reparent selected</button>
      <button disabled={!selectedAssembly || selectedAssemblyHasChildren} onClick={deleteSelectedAssembly}>Delete empty assembly</button>
      <button disabled={history.length < 2} onClick={() => setHistory(history.slice(0, -1))}>Undo</button>
      <button onClick={loadDraft}>Load local draft</button>
      <button className={gestureStatus === 'active' ? 'gesture-active' : ''} onClick={toggleGestures} disabled={gestureStatus === 'starting'} aria-pressed={gestureStatus === 'active'}>
        {gestureStatus === 'active' ? '● Camera ON — stop gestures' : gestureStatus === 'starting' ? 'Starting camera…' : gestureStatus === 'error' ? 'Retry camera gestures' : 'Enable camera gestures'}
      </button>
    </nav>
    {selectedAssembly && <section className="assembly-quantity-editor">
      <h3>Assembly BOM quantity</h3>
      <label className="field-label" htmlFor="assembly-quantity">Instances of this assembly</label>
      <input id="assembly-quantity" type="number" min="1" max="1000000" step="1" value={assemblyQuantityDraft} onChange={(event) => setAssemblyQuantityDraft(event.target.value)} />
      <button onClick={saveAssemblyQuantity}>Save assembly quantity</button>
      <p>Descendant part and fastener quantities are multiplied by this value, including nested assembly multipliers.</p>
    </section>}
    <section className="part-create-panel" aria-label="Create primitive component">
      <div className="panel-heading"><div><h2>Build a component</h2><p>Create a new editable primitive directly in the current assembly. Dimensions and positions are entered in millimetres and stored in the scene's metre units.</p></div><span className="panel-kicker">MANUAL MODELLING</span></div>
      <div className="part-create-grid">
        <label>Component name<input aria-label="New component name" maxLength={200} value={newPartName} onChange={(event) => setNewPartName(event.target.value)} /></label>
        <label>Primitive shape<select aria-label="New component shape" value={newPartShape} onChange={(event) => setNewPartShape(event.target.value)}><option value="box">Box</option><option value="cylinder">Cylinder</option><option value="frustum">Frustum</option><option value="sphere">Sphere</option></select></label>
        {newPartSizeMm.map((value, index) => <label key={index}>Size {['A', 'B', 'C'][index]} (mm)<input aria-label={`New component size ${['A', 'B', 'C'][index]} mm`} type="number" min="0.01" max="1000000" step="any" value={value} onChange={(event) => setNewPartSizeMm(current => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /></label>)}
        {newPartPositionMm.map((value, index) => <label key={index}>Position {['X', 'Y', 'Z'][index]} (mm)<input aria-label={`New component position ${['X', 'Y', 'Z'][index]} mm`} type="number" min="-1000000" max="1000000" step="any" value={value} onChange={(event) => setNewPartPositionMm(current => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /></label>)}
        <label>Physical material<select aria-label="New component material" value={newPartMaterial} onChange={(event) => setNewPartMaterial(event.target.value)}>{Object.keys(MATERIALS).map(name => <option key={name} value={name}>{name}</option>)}</select></label>
        <label>Preview color<input aria-label="New component color" type="color" value={newPartColor} onChange={(event) => setNewPartColor(event.target.value)} /></label>
        <label>Parent assembly<select aria-label="New component parent assembly" value={newPartParent} onChange={(event) => setNewPartParent(event.target.value)}><option value="">Top level</option>{assemblies.map((assembly: any) => <option key={assembly.id} value={assembly.id}>{assembly.name}</option>)}</select></label>
        <button onClick={createPrimitivePart} disabled={!newPartName.trim()}>Add component to workspace</button>
      </div>
      <p className="muted">Cylinder requires Size A = Size C. Sphere requires all three sizes to match. Frustum uses A as top diameter, B as height and C as bottom diameter. User-entered values are not measurements.</p>
    </section>
    <section className="ai-draft-panel">
      <div className="panel-heading">
        <div><h2>Local AI concept drafting</h2><p>Generate a preliminary parametric assembly using Ollama on this computer. No prompt is sent to a cloud model.</p></div>
        <span className="panel-kicker">LOCAL MODEL</span>
      </div>
      <textarea aria-label="Design prompt" maxLength={1000} rows={3} value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} placeholder="Describe a component or assembly, e.g. a click pen with barrel, refill, spring, clicker and tip…" />
      <div className="panel-actions">
        <select aria-label="Local AI model" value={aiModel} onChange={(event) => setAiModel(event.target.value)}>
          <option value="llama3.1:latest">llama3.1:latest</option>
          <option value="gemma3:4b">gemma3:4b</option>
        </select>
        <label className="refine-toggle"><input aria-label="Refine current assembly" type="checkbox" checked={refineCurrent} onChange={(event) => setRefineCurrent(event.target.checked)} /> Refine current assembly</label>
        {aiConversation.length > 0 && <div className="ai-conversation-context" aria-label="Accepted AI conversation history">
          <div><strong>Accepted refinement context · {aiConversation.filter((message: any) => message.role === 'user').length} user turn(s)</strong><button className="secondary small" onClick={clearAIConversation}>Clear context</button></div>
          {aiConversation.map((message: any, index: number) => <p key={index}><b>{message.role === 'user' ? 'You' : 'Draft'}</b> · {message.content}</p>)}
        </div>}
        <button onClick={generateLocalAIDraft} disabled={!aiPrompt.trim() || aiBusy || gestureStatus === 'active' || gestureStatus === 'starting'}>{aiBusy ? 'Generating locally…' : refineCurrent ? 'Generate revision' : 'Generate concept'}</button>
        <span className="muted">Type your design brief. Local speech-to-text is a later integration; no browser cloud transcription is used.</span>
      </div>
      {aiPreview && <div className="ai-preview">
        <strong>Draft ready for review · {aiPreview.entities.filter((entity: any) => entity.kind === 'part').length} parts</strong>
        <p>{aiPreview.name}</p>
        <ul>{aiWarnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
        <div className="panel-actions"><button onClick={acceptAIDraft}>Accept draft</button><button className="secondary" onClick={rejectAIDraft}>Discard draft</button></div>
      </div>}
      <div className="image-draft-controls">
        <div><strong>Image / blueprint to 3D concept</strong><p className="muted">Upload a mechanical sketch, product photo or technical drawing. Local Gemma 3 converts visible features into a simple, editable primitive assembly.</p></div>
        <label className="file-picker">Choose design image<input aria-label="Design image" type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" onChange={(event) => setAiImageFile(event.target.files?.[0] ?? null)} /></label>
        {aiImageFile && <span className="muted">Selected: {aiImageFile.name} · {(aiImageFile.size / 1024).toFixed(0)} KB</span>}
        <label className="field-label" htmlFor="ai-image-reference-mm">Known longest overall extent (mm) · optional</label>
        <input id="ai-image-reference-mm" type="number" min="0.01" max="100000" step="any" value={aiImageReferenceMm} onChange={(event) => setAiImageReferenceMm(event.target.value)} placeholder="e.g. overall length 120" />
        <button onClick={generateLocalImageDraft} disabled={!aiImageFile || aiBusy || gestureStatus === 'active' || gestureStatus === 'starting'}>{aiBusy ? 'Generating locally…' : 'Generate 3D draft from image'}</button>
        <p className="muted">Image bytes stay on this computer and are sent only to its local Ollama service. The optional reference anchors one dimension; other geometry remains estimated.</p>
      </div>
      <p className="muted">The local AI companion must be running at 127.0.0.1:8000 and Ollama at 127.0.0.1:11434. AI output is illustrative, schema-checked and never engineering-certified.</p>
    </section>
    <section className="asset-panel">
      <div className="panel-heading"><div><h2>Import an existing 3D asset</h2><p>Local-only import of self-contained GLB, glTF, OBJ or STL files.</p></div><span className="panel-kicker">R&D INSPECTION</span></div>
      <label className="file-picker">Choose 3D model<input type="file" accept=".glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json,model/obj,model/stl,application/sla" onChange={importAssetFile} /></label>
      {importedAsset ? <>
        <div className="asset-metrics">
          <div><small>Meshes</small><b>{importedAsset.meshCount}</b></div>
          <div><small>Triangles</small><b>{importedAsset.triangleCount.toLocaleString()}</b></div>
          <div><small>Vertices</small><b>{importedAsset.vertexCount.toLocaleString()}</b></div>
          <div><small>Source size</small><b>{(importedAsset.fileSize / (1024 * 1024)).toFixed(2)} MB</b></div>
        </div>
        <p className="muted">{importedAsset.name} · Bounds {importedAsset.dimensions.map(value => value.toFixed(3)).join(' × ')} source units · unit scale unknown until calibrated</p>
        <div className="asset-analysis-controls">
          <label className="field-label" htmlFor="asset-known-longest-extent">Known longest bounding-box extent (mm)</label>
          <input id="asset-known-longest-extent" type="number" min="0.01" max="100000" step="any" value={assetKnownLongestExtentMm} onChange={(event) => { setAssetKnownLongestExtentMm(event.target.value); clearSurfaceMeasurement(); }} placeholder="Measure the largest displayed bound" />
          <label className="field-label" htmlFor="asset-assumed-material">Material assumption (mass estimate only)</label>
          <select id="asset-assumed-material" value={assetMaterial} onChange={(event) => setAssetMaterial(event.target.value)}>
            {Object.entries(MATERIALS).map(([name, info]: any) => <option key={name} value={name}>{name} · {info.density} g/cm³</option>)}
          </select>
        </div>
        {importedAssetAnalysis ? <div className="asset-analysis" data-testid="imported-mesh-analysis">
          <div className="metric-grid">
            <div><small>Calibrated bounds (mm)</small><b>{importedAssetAnalysis.dimensionsMm.map((value: number) => value.toFixed(2)).join(' × ')}</b></div>
            <div><small>Surface area</small><b>{importedAssetAnalysis.surfaceAreaMm2.toFixed(2)} mm²</b></div>
            <div><small>Enclosed volume</small><b>{importedAssetAnalysis.volumeMm3 === null ? 'Withheld' : `${(importedAssetAnalysis.volumeMm3 / 1000).toFixed(3)} cm³`}</b></div>
            <div><small>Estimated mass</small><b>{importedAssetAnalysis.massGrams === null ? 'Unavailable' : `${importedAssetAnalysis.massGrams.toFixed(2)} g`}</b></div>
            <div><small>Topology screen</small><b>{importedAssetAnalysis.edgeClosed && importedAssetAnalysis.consistentWinding ? 'Closed · consistent winding' : 'Open / invalid'}</b></div>
          </div>
          <p className="muted">Calibration: {importedAssetAnalysis.mmPerUnit.toFixed(4)} mm/source unit. Mass assumes {assetMaterial} density. Mesh estimates are not CAD validation.</p>
          {importedAssetAnalysis.warnings.map((warning: string, index: number) => <p className="asset-warning" key={index}>{warning}</p>)}
        </div> : <p className="muted">Enter a measured longest-side dimension to calibrate this model. Volume and mass are withheld unless the mesh passes the topology screen.</p>}
        <div className="surface-measure-controls" data-testid="surface-measure-controls">
          <div><strong>Two-point surface measurement</strong><p className="muted">Pick two visible points on the imported mesh. Distance is a straight-line chord, calibrated from the user-known longest bounding-box extent.</p></div>
          <div className="panel-actions">
            <button onClick={surfaceMeasureArmed ? clearSurfaceMeasurement : armSurfaceMeasurement} disabled={!surfaceMeasurementReady && !surfaceMeasureArmed}>{surfaceMeasureArmed ? 'Cancel measurement' : 'Measure two surface points'}</button>
            <button className="secondary" onClick={clearSurfaceMeasurement} disabled={!surfaceMeasureArmed && !surfaceMeasureFirstPoint && !surfaceMeasurement}>Clear</button>
          </div>
          {surfaceMeasureArmed ? <p role="status">{surfaceMeasureFirstPoint ? 'First point captured · click a second surface point.' : 'Click the first surface point in the 3D viewport.'}</p> : null}
          {surfaceMeasurement ? <div className="surface-measure-result" data-testid="surface-measurement-result"><span>Picked point distance</span><strong>{surfaceMeasurement.distanceMm.toFixed(2)} mm</strong><small>Calibration: {surfaceMeasurement.mmPerSourceUnit.toFixed(4)} mm/source unit · {surfaceMeasurement.sourceDistance.toFixed(4)} source units</small></div> : null}
        </div>
        {importedAsset.warnings.map((warning, index) => <p className="asset-warning" key={index}>{warning}</p>)}
        <div className="section-controls" data-testid="section-controls">
          <label><input type="checkbox" aria-label="Enable section cut" checked={sectionEnabled} onChange={(event) => setSectionEnabled(event.target.checked)} /> Enable visual section cut</label>
          <label>Section axis
            <select aria-label="Section axis" value={sectionAxis} onChange={(event) => setSectionAxis(event.target.value as 'x' | 'y' | 'z')} disabled={!sectionEnabled}>
              <option value="x">X axis</option><option value="y">Y axis</option><option value="z">Z axis</option>
            </select>
          </label>
          <label>Section offset · {sectionOffset.toFixed(2)} scene units
            <input aria-label="Section offset" type="range" min={-(importedAsset.fitScale * Math.max(...importedAsset.dimensions) / 2)} max={importedAsset.fitScale * Math.max(...importedAsset.dimensions) / 2} step={Math.max(0.01, importedAsset.fitScale * Math.max(...importedAsset.dimensions) / 100)} value={sectionOffset} onChange={(event) => setSectionOffset(Number(event.target.value))} disabled={!sectionEnabled} />
          </label>
          <button className="secondary" onClick={() => setSectionOffset(0)} disabled={!sectionEnabled}>Center cut</button>
          <p className="muted">Visual half-space clipping only. The cut is not capped and is not a CAD section, volume calculation or engineering validation.</p>
        </div>
        <div className="asset-tree" data-testid="imported-assembly-tree">
          <div className="asset-tree-header">
            <strong>Assembly components · {importedMeshRows.length}</strong>
            <button className="secondary" onClick={restoreImportedAssembly}>Show all / reset</button>
          </div>
          {importedMeshRows.slice(0, 500).map(row => <div className="asset-tree-row-wrap" key={row.path}>
            <div className="asset-tree-row">
              <div><b>{row.name}</b><small>Path {row.path} · {row.triangles.toLocaleString()} triangles</small></div>
              <div>
                <button className="secondary" onClick={() => setImportedNodeVisibility(row.path, !row.visible)}>{row.visible ? 'Hide' : 'Show'}</button>
                <button className="secondary" onClick={() => isolateImportedNode(row.path)}>Isolate</button>
                <button className="secondary" aria-expanded={selectedImportedNodePath === row.path} onClick={() => setSelectedImportedNodePath(current => current === row.path ? null : row.path)}>{selectedImportedNodePath === row.path ? 'Close editor' : 'Edit transform'}</button>
              </div>
            </div>
            {selectedImportedNodePath === row.path ? <div className="asset-transform-editor" data-testid="asset-transform-editor">
              <p className="muted">Local transform · position is in source-file units (not calibrated millimetres). Rotation is degrees; scale is relative.</p>
              {([
                ['position', 'Position', row.position],
                ['rotationDeg', 'Rotation', row.rotationDeg],
                ['scale', 'Scale', row.scale]
              ] as const).map(([field, label, values]) => <div className="asset-transform-group" key={field}>
                <strong>{label}</strong>
                {(['X', 'Y', 'Z'] as const).map((axis, index) => <label key={axis}>{axis}
                  <input
                    type="number"
                    step={field === 'rotationDeg' ? 1 : 0.1}
                    aria-label={`${label} ${axis}`}
                    value={Number(values[index].toFixed(4))}
                    onChange={event => {
                      if (event.currentTarget.value.trim() === '') return;
                      const value = Number(event.currentTarget.value);
                      if (Number.isFinite(value)) setImportedNodeTransform(row.path, field, index, value);
                    }}
                  />
                </label>)}
              </div>)}
            </div> : null}
          </div>)}
          {importedMeshRows.length > 500 ? <p className="muted">Showing the first 500 mesh nodes. The complete model remains loaded; visibility and transform overrides can target up to 5,000 nodes.</p> : null}
        </div>
        <div className="panel-actions">
          <button onClick={exportImportedBom}>Export draft BOM (CSV)</button>
          <button onClick={exportCalibratedGlb} disabled={!importedAssetAnalysis}>Export calibrated GLB</button>
          <button className="secondary" onClick={() => { disposeImportedAsset(importedAsset.root); setImportedAsset(null); clearSurfaceMeasurement(); assetNodeBaseStateRef.current = null; setAssetNodeOverrides([]); setSelectedImportedNodePath(null); setAssetKnownLongestExtentMm(''); setSectionEnabled(false); setSectionOffset(0); setAssetStatus('Imported model removed from the viewport.'); }}>Remove model</button>
        </div>
        <p className="muted">GLB export requires a user-known longest extent for metre conversion. Only visible meshes are exported; visual section cuts are not baked into the file.</p>
      </> : <p className="muted">No external asset loaded. The pen assembly remains available as the starter scene.</p>}
      <p role="status">{assetStatus}</p>
    </section>
    <section className="project-panel">
      <div className="panel-heading"><div><h2>Scene project files</h2><p>Save a scene-only JSON file or a portable ZIP containing the committed scene, original imported mesh, SHA-256 verification and component visibility and local-transform overrides.</p></div><span className="panel-kicker">LOCAL FILES</span></div>
      <div className="panel-actions">
        <button onClick={saveSceneFile}>Export scene</button>
        <label className="file-picker">Open scene<input type="file" accept=".holo-scene.json,application/json" onChange={openSceneFile} /></label>
        <button onClick={savePortableProject}>Save portable project</button>
        <label className="file-picker">Open portable project<input type="file" accept=".holo.zip,application/zip" onChange={openPortableProject} /></label>
      </div>
    </section>
    <p className="scene-status">Canonical scene v{scene.schemaVersion} · {scene.entities.length} entities · schema checks passed</p>
    <p>Point with your index finger to aim, dwell or pinch to select, hold a pinch and move to drag a part. Open hand toggles exploded view. Mouse and keyboard controls always work — no camera required.</p>
    <p role="status">{status}</p>
    </>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<App/>);
