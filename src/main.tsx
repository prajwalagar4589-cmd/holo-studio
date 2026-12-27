import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree, extend } from '@react-three/fiber';
// @ts-ignore - three examples ship untyped JS in this version
import { OrbitControls as OrbitControlsImpl } from 'three/examples/jsm/controls/OrbitControls.js';
const OrbitControls = OrbitControlsImpl as any;
import * as THREE from 'three';
import { createGestureSession, createLandmarkSmoother, createTwoHandScaleSession } from './gestures.mjs';
import type { HandTracker, Landmark } from './handTracking';
import { createDoublePressDetector } from './activation.mjs';
import { getCameraFramingStatus } from './cameraFraming.mjs';
import { createMicrophoneMonitor, listAudioInputs, speakText } from './voice';
import type { MicrophoneMonitor } from './voice';
import { loadLocalAsset, disposeImportedAsset } from './assetLoader';
import type { ImportedAsset } from './assetLoader';
import { buildImportedBom, importedBomTotals, serializeImportedBomCsv } from './bom.mjs';
import { calibrateMeshAnalysis } from './meshCalibration.mjs';
import { applyLocalSectionPlane, createSectionPlane } from './sectionAnalysis.mjs';
import { applyNodeOverrideSnapshot, applyNodeOverrides, captureNodeBaseState, getObjectAtPath, getObjectPath, mergeNodeOverride, mergeNodeOverrideBatch, restoreAllNodeBaseState, validateNodeOverrides } from './assetOverrides.mjs';
import { parseSceneDocument, serializeSceneDocument } from './domain/scene/projectIO.mjs';
import { createPortableScenePackage, openPortableScenePackage } from './domain/scene/portableProject.mjs';
import { pen } from './scene.mjs';
import { buildSuit, SUIT_SECTIONS, SUIT_SYSTEMS, sectionExplodeOffset, disposeSuit, type SuitSectionId, type SuitSystemId } from './suitGeometry';
import { KestrelView, KESTREL_PART_COUNT, REST_JOINTS, type KestrelPose } from './KestrelView';
import { MATERIALS, partMetrics, sceneExtent } from './manufacturing.mjs';
import { createFrameMetrics } from './performance/frameMetrics.mjs';
import { convertLegacyPartsToScene } from './domain/scene/convertLegacyParts.mjs';
import { applySceneCommand } from './domain/scene/commands.mjs';
import { createSceneDiff, summarizeSceneDiff, assertSceneSnapshotCurrent } from './domain/scene/sceneDiff.mjs';
import { computeExplodedTransforms } from './domain/assembly/explodeTransforms.mjs';
import { PropertyViewport } from './property/PropertyViewport';
import { PropertyPlanTraceEditor } from './property/PropertyPlanTraceEditor';
import { createReferenceTwoStoreyHouse } from './domain/property/referenceTwoStoreyHouse.mjs';
import { createPropertyReconstructionPreview, acceptPropertyReconstruction } from './domain/property/aiReconstruction.mjs';
import { inspectPropertyEvidenceFile } from './domain/property/inspectEvidenceFile.mjs';
import { createPropertyEvidenceManifest } from './domain/property/evidenceManifest.mjs';
import { inspectPropertyElement } from './domain/property/inspectPropertyElement.mjs';
import { buildPropertyNavigationGraph } from './domain/property/navigationGraph.mjs';
import { computeSolarPosition } from './domain/property/solarPosition.mjs';
import { createPropertyLayers, withLayerEnabled, isLayerEnabled, PROPERTY_LAYER_IDS } from './property/propertyLayers.mjs';
import { parsePropertyViewHash, buildPropertyViewHash } from './property/propertyViewHash.mjs';
import { createGuidedTour, tourCaptionForRoom, findTourPath } from './domain/property/guidedTour.mjs';
import { matchVoiceCommand, VOICE_COMMANDS } from './domain/property/voiceCommands.mjs';
import { preflightScene } from './domain/scene/scenePreflight.mjs';
import { exportSceneToStl } from './domain/scene/exportStl.mjs';
import { sequencedPositions } from './domain/assembly/sequencedExplode.mjs';
import { distanceBetween, deltaBetween } from './measure.mjs';
import { VIEWS, viewPosition, fitDistance, boundsRadius, boundsCentre } from './camera.mjs';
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

// Code-built smooth armor mesh (lofted/lathed geometry in suitGeometry.ts).
// Sections are named groups: click solos a section, double-click explodes
// just that section; whole-suit explode moves every section outward.
// This replaces the primitive-part rendering entirely when the suit is on.
function SuitView({ solo, explodedSection, wholeExplode, sequence, systems, thrustOn, flightMode, onSelect, onDouble }: {
  solo: string; explodedSection: string; wholeExplode: boolean; sequence: number;
  systems: Record<SuitSystemId, boolean>; thrustOn: boolean; flightMode: boolean;
  onSelect: (id: SuitSectionId, meshName: string) => void;
  onDouble: (id: SuitSectionId) => void;
}) {
  const suit = useMemo(() => buildSuit(), []);
  const flight = useRef({ hover: 0 });
  useEffect(() => () => disposeSuit(suit), [suit]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    // Smoothly ease into hover pose; flaps/thrust pulse while flying.
    flight.current.hover += ((flightMode && systems.flight ? 1 : 0) - flight.current.hover) * 0.06;
    const h = flight.current.hover;
    suit.group.position.y = h * (0.32 + Math.sin(t * 1.6) * 0.04);
    suit.group.rotation.x = h * (-0.18 + Math.sin(t * 0.9) * 0.02);
    suit.group.rotation.z = h * Math.sin(t * 1.1) * 0.02;
    suit.flapMeshes.forEach((m, i) => {
      if (m.userData.baseRx === undefined) m.userData.baseRx = m.rotation.x;
      if (m.userData.baseRz === undefined) m.userData.baseRz = m.rotation.z;
      m.rotation.x = m.userData.baseRx + h * Math.sin(t * 2.2 + i * 0.7) * 0.4;
      m.rotation.z = m.userData.baseRz + h * Math.sin(t * 2.2 + i) * 0.15;
    });
    suit.thrustMeshes.forEach((m, i) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      const pulse = thrustOn && systems.flight ? 1 + h * Math.sin(t * 8 + i * 1.4) * 0.35 : 1;
      m.scale.set(pulse, pulse, pulse);
      if (mat.emissiveIntensity !== undefined) mat.emissiveIntensity = (m.name.includes('cone') ? 1.2 : 2.4) * (thrustOn && systems.flight ? 0.8 + h * 0.5 + Math.sin(t * 9 + i) * 0.2 : 0.6);
    });
  });
  useEffect(() => {
    suit.sections.forEach((grp, id) => {
      grp.visible = !solo || solo === id;
      let offset: [number, number, number] = [0, 0, 0];
      if (wholeExplode) offset = sectionExplodeOffset(id, Math.max(0, Math.min(1, sequence)) * 1.6);
      else if (explodedSection === id) offset = sectionExplodeOffset(id, Math.max(0, Math.min(1, sequence)));
      grp.position.set(...offset);
    });
    suit.systems.forEach((groups, id) => {
      groups.forEach((g) => { g.visible = systems[id]; });
    });
    suit.thrustMeshes.forEach((m) => { m.visible = thrustOn && systems.flight; });
    suit.meshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      const isSoloMesh = !solo || (m.userData.section as string) === solo;
      mat.opacity = isSoloMesh ? 0.94 : 0.94;
    });
  }, [solo, explodedSection, wholeExplode, sequence, systems, thrustOn, suit]);
  const handle = (event: any, dbl: boolean) => {
    let node: any = event.object;
    while (node && !node.userData?.section) node = node.parent;
    const sectionId = node?.userData?.section as SuitSectionId | undefined;
    if (!sectionId) return;
    event.stopPropagation();
    if (dbl) onDouble(sectionId);
    else onSelect(sectionId, event.object.name || sectionId);
  };
  return <primitive object={suit.group}
    onClick={(e: any) => handle(e, false)}
    onDoubleClick={(e: any) => handle(e, true)} />;
}

function SceneRig({ gestureRef }: { gestureRef: React.MutableRefObject<{ camera: THREE.Camera | null; scene: THREE.Scene | null }> }) {
  const { camera, scene } = useThree();
  useEffect(() => {
    gestureRef.current.camera = camera;
    gestureRef.current.scene = scene;
  }, [camera, scene, gestureRef]);
  return null;
}

extend({ OrbitControls: OrbitControlsImpl });

// Three r170 OrbitControls is an ES class; R3F extend would call it as a plain
// function ("Class constructor ... cannot be invoked without 'new'"), blanking
// the whole app. Wire it imperatively instead, mirroring PropertyViewport.
function OrbitControlsView() {
  const { camera, gl, set } = useThree() as any;
  const controls = useMemo(() => {
    const c = new OrbitControlsImpl(camera as any, gl.domElement);
    // Frame the full life-sized figure by default (target at mid-body),
    // otherwise the camera looks at the floor and crops the helmet.
    c.target.set(0, 0.95, 0);
    c.minDistance = 0.4;
    c.maxDistance = 12;
    c.update();
    return c;
  }, [camera, gl]);
  useEffect(() => {
    set({ controls });
    return () => { controls.dispose(); set({ controls: null }); };
  }, [controls, set]);
  useFrame(() => controls.update());
  return null;
}

function CameraRig({ autoRotate, viewRequest, focusRequest }: {
  autoRotate: boolean;
  viewRequest: { view: string; centre: [number, number, number]; dist: number; nonce: number } | null;
  focusRequest: { centre: [number, number, number]; dist: number; nonce: number } | null;
}) {
  const { camera, controls } = useThree() as any;
  const orbit = controls ?? null;
  useEffect(() => {
    if (orbit) { orbit.autoRotate = autoRotate; orbit.autoRotateSpeed = 1.6; }
  }, [orbit, autoRotate]);
  useEffect(() => {
    if (!viewRequest || !orbit) return;
    const pos = viewPosition(viewRequest.view as any, viewRequest.centre, viewRequest.dist);
    camera.position.set(pos[0], pos[1], pos[2]);
    orbit.target.set(viewRequest.centre[0], viewRequest.centre[1], viewRequest.centre[2]);
    orbit.update();
  }, [viewRequest, camera, orbit]);
  useEffect(() => {
    if (!focusRequest || !orbit) return;
    const dir = new THREE.Vector3().subVectors(camera.position, orbit.target);
    if (dir.lengthSq() < 1e-9) dir.set(0.6, 0.35, 0.75);
    dir.normalize();
    const target = new THREE.Vector3(...focusRequest.centre);
    camera.position.copy(target.clone().addScaledVector(dir, focusRequest.dist));
    orbit.target.copy(target);
    orbit.update();
  }, [focusRequest, camera, orbit]);
  return null;
}

function FrameStats({ onSample }: { onSample: (value: FrameSnapshot) => void }) {
  const meter = useRef(createFrameMetrics({ sampleLimit: 180 }));
  const lastPublish = useRef(0);
  useFrame(({ clock }) => {
    const seconds = clock.elapsedTime;
    // R3F may call useFrame callbacks twice per render in dev/virtual-time;
    // the meter throws on non-increasing timestamps, so guard it here.
    let snapshot;
    try { snapshot = meter.current.record(seconds * 1000); }
    catch { snapshot = meter.current.snapshot(); }
    if (seconds - lastPublish.current >= 0.5) {
      onSample(snapshot);
      lastPublish.current = seconds;
    }
  });
  return null;
}

function createClippingRenderer(canvas: HTMLCanvasElement | OffscreenCanvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.localClippingEnabled = true;
  return renderer;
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
  const [propertyPreview, setPropertyPreview] = useState<any | null>(null);
  const [propertySource, setPropertySource] = useState<'reference' | 'two-storey' | 'traced' | 'ai'>('reference');
  const [propertyScanAsset, setPropertyScanAsset] = useState<ImportedAsset | null>(null);
  const [propertyInspectId, setPropertyInspectId] = useState('');
  const [propertyLayers, setPropertyLayers] = useState<any>(() => createPropertyLayers());
  const [propertyVisualMode, setPropertyVisualMode] = useState<'realistic' | 'blueprint' | 'clay' | 'seeThrough'>('realistic');
  const [sunEnabled, setSunEnabled] = useState(false);
  const [sunLatitude, setSunLatitude] = useState(28.6);
  const [sunHour, setSunHour] = useState(10);
  const [sunDayOfYear, setSunDayOfYear] = useState(172);
  const [sunNorthDegrees, setSunNorthDegrees] = useState(0);
  const [tourActive, setTourActive] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [tourRoomId, setTourRoomId] = useState('');
  const [tourRequestId, setTourRequestId] = useState(0);
  const [voiceCommandStatus, setVoiceCommandStatus] = useState('');
  const [voiceCommandText, setVoiceCommandText] = useState('');
  useEffect(() => () => { if (floorPlanUrl) URL.revokeObjectURL(floorPlanUrl); }, [floorPlanUrl]);
  useEffect(() => () => { if (propertyScanAsset) disposeImportedAsset(propertyScanAsset.root); }, [propertyScanAsset]);
  // --- Property 7-item follow-ups: inspect card, layers/modes, sun, tour, voice, hash links ---
  const activeProperty: any = propertyPreview?.property ?? propertyDraft ?? undefined;
  const inspectCard = useMemo(
    () => (propertyInspectId && activeProperty ? inspectPropertyElement(activeProperty, propertyInspectId) : null),
    [propertyInspectId, activeProperty],
  );
  const sunPosition: any = useMemo(() => {
    try {
      return computeSolarPosition({ latitudeDeg: sunLatitude, dayOfYear: sunDayOfYear, hour: sunHour, northDegrees: sunNorthDegrees });
    } catch { return null; }
  }, [sunLatitude, sunDayOfYear, sunHour, sunNorthDegrees]);
  const sunLight = useMemo(() => {
    if (!sunEnabled || !sunPosition) return null;
    const [x, y, z] = sunPosition.lightPosition;
    return { position: [x, Math.max(y, 0.8), z] as [number, number, number], intensity: sunPosition.intensityScale, color: sunHour < 9 || sunHour > 16 ? '#ffb26b' : '#fff3d6' };
  }, [sunEnabled, sunPosition, sunHour]);
  const guidedTour = useMemo(() => {
    if (!activeProperty) return null;
    try { return createGuidedTour(activeProperty); } catch { return null; }
  }, [activeProperty]);
  const tourStop = guidedTour?.stops[Math.max(0, Math.min(guidedTour.stops.length - 1, tourIndex))] ?? null;
  const goToTourStop = useCallback((index: number) => {
    if (!guidedTour) return;
    const clamped = Math.max(0, Math.min(guidedTour.stops.length - 1, index));
    setTourIndex(clamped);
    setTourRoomId(guidedTour.stops[clamped].roomId);
    setTourRequestId((v) => v + 1);
    setActiveRoom(guidedTour.stops[clamped].roomId);
  }, [guidedTour]);
  const startTour = useCallback(() => { setTourActive(true); goToTourStop(0); }, [goToTourStop]);
  const stopTour = useCallback(() => { setTourActive(false); setTourRoomId(''); }, []);
  // Evidence markers: feed the intake list into the evidence layer data.
  const layersWithEvidence = useMemo(() => {
    const layers = { ...propertyLayers };
    layers.evidence = { ...(layers.evidence ?? {}), data: evidenceItems };
    return layers;
  }, [propertyLayers, evidenceItems]);
  const enabledLayerIds = PROPERTY_LAYER_IDS.filter((id) => isLayerEnabled(propertyLayers, id));
  // Shareable view link: keep the hash in sync with floor-less view state (mode/selection/layers/walk).
  useEffect(() => {
    if (workspace !== 'property') return;
    const hash = buildPropertyViewHash({
      propertyId: activeProperty?.id, visualMode: propertyVisualMode,
      selection: propertyInspectId || undefined, layers: enabledLayerIds, walkMode,
    });
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace, propertyVisualMode, propertyInspectId, enabledLayerIds.join(','), walkMode, activeProperty?.id]);
  // Restore view from a shared link on first load / hash change.
  useEffect(() => {
    const applyHash = () => {
      const view: any = parsePropertyViewHash(window.location.hash);
      if (!view) return;
      setWorkspace('property');
      if (view.visualMode) setPropertyVisualMode(view.visualMode);
      if (view.selection) setPropertyInspectId(view.selection);
      if (view.walkMode != null) setWalkMode(view.walkMode);
      if (Array.isArray(view.layers)) {
        setPropertyLayers((cur: any) => {
          let next = cur;
          for (const id of PROPERTY_LAYER_IDS) next = withLayerEnabled(next, id, view.layers!.includes(id));
          return next;
        });
      }
      // Note: camera/floor are parsed by the hash module for future use; the
      // orbit camera is not restored (no camera readout hook). Property id
      // must match the opened scene — unknown ids are ignored, not faked.
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);
  // Clear selection/tour state when the property source changes.
  useEffect(() => {
    setPropertyInspectId(''); setTourActive(false); setTourIndex(0); setTourRoomId('');
  }, [propertySource, propertyDraft?.id]);
  const runVoiceCommand = useCallback((text: string) => {
    const prop: any = activeProperty;
    const rooms = (prop?.rooms ?? []).map((r: any) => ({ id: r.id, name: r.name }));
    const openings = (prop?.walls ?? []).flatMap((w: any) => (w.openings ?? []).filter((o: any) => o.type === 'door' || o.connectsRoomIds).map((o: any) => ({ id: o.id })));
    const result: any = matchVoiceCommand(text, { rooms, openings });
    if (!result) { setVoiceCommandStatus(`No match for “${text}”. Try: ${VOICE_COMMANDS.slice(0, 6).join(', ')}…`); return; }
    switch (result.type) {
      case 'layer':
        setPropertyLayers((cur: any) => withLayerEnabled(cur, result.layer, result.enabled));
        setVoiceCommandStatus(`Layer ${result.layer} ${result.enabled ? 'shown' : 'hidden'}.`);
        break;
      case 'visualMode':
        setPropertyVisualMode(result.mode);
        setVoiceCommandStatus(`View mode: ${result.mode}.`);
        break;
      case 'sun':
        setSunEnabled(result.enabled);
        setVoiceCommandStatus(`Sunlight ${result.enabled ? 'on' : 'off'}.`);
        break;
      case 'walk':
        setWalkMode(result.enabled);
        setVoiceCommandStatus(result.enabled ? 'Walkthrough started.' : 'Walkthrough exited.');
        break;
      case 'tour':
        if (result.action === 'start') { startTour(); setVoiceCommandStatus('Guided tour started.'); }
        else if (result.action === 'next') { goToTourStop(tourIndex + 1); setVoiceCommandStatus('Next room.'); }
        else if (result.action === 'previous') { goToTourStop(tourIndex - 1); setVoiceCommandStatus('Previous room.'); }
        else { stopTour(); setVoiceCommandStatus('Tour exited.'); }
        break;
      case 'gotoRoom': {
        const path = prop ? findTourPath(prop, activeRoom, result.roomId) : [];
        setPropertyInspectId(result.roomId);
        setActiveRoom(result.roomId);
        setTourRoomId(result.roomId); setTourRequestId((v) => v + 1);
        setVoiceCommandStatus(path.length > 1
          ? `Going to ${result.roomId} via ${path.join(' → ')}.`
          : `Now viewing ${result.roomId} (no traversable path from ${activeRoom} — door may be closed).`);
        break;
      }
      case 'edit':
        // Scene edits never apply directly from voice — they go through the
        // same explicit door toggle the user clicks, announced here first.
        setVoiceCommandStatus(`“${result.action === 'openDoor' ? 'Open' : 'Close'} ${result.openingId}” is a scene edit — confirm by clicking the door in the view (or say it again after checking). No change made yet.`);
        break;
      case 'unknown':
        setVoiceCommandStatus(result.hint ?? `No match for “${text}”.`);
        break;
      default:
        setVoiceCommandStatus(`Heard: ${text}`);
    }
  }, [activeProperty, activeRoom, tourIndex, startTour, goToTourStop, stopTour]);
  const handlePropertyChange = useCallback((property: any | null) => {
    setPropertyDraft(property);
    setPropertySource(property ? 'traced' : 'reference');
    setPropertyPreview(null);
    setOpenDoorIds([]);
    if (property?.entryRoomId) setActiveRoom(property.entryRoomId);
  }, []);
  const loadTwoStoreyDemo = useCallback(() => {
    const house = createReferenceTwoStoreyHouse();
    setPropertyDraft(house);
    setPropertySource('two-storey');
    setPropertyPreview(null);
    setOpenDoorIds(['g-door', 'landing-opening']);
    setActiveRoom(house.entryRoomId);
    setEvidenceStatus('Two-storey demo loaded: walk to the west-wall stair in the living room and climb to the upper bedroom/landing.');
  }, []);
  const runAiReconstruction = useCallback(() => {
    try {
      // Demo evidence: a traced two-storey plan (pixels at 100 px/m).
      const preview = createPropertyReconstructionPreview({
        id: 'ai-demo-house',
        name: 'AI reconstruction — demo two-storey plan',
        transform: { metersPerPixel: 0.01, imageOrigin: [0, 0], worldOrigin: [0, 0], rotationRadians: 0, evidenceStatus: 'inferred' },
        entryRoomId: 'living',
        rooms: [
          { id: 'living', name: 'Living room', pixelBoundary: [[0, 0], [600, 0], [600, 500], [0, 500]], stairFoot: true },
          { id: 'kitchen', name: 'Kitchen', pixelBoundary: [[600, 0], [900, 0], [900, 500], [600, 500]] },
          { id: 'bedroom', name: 'Bedroom', floor: 1, pixelBoundary: [[0, 0], [600, 0], [600, 500], [0, 500]] },
          { id: 'bathroom', name: 'Bathroom', floor: 1, pixelBoundary: [[600, 0], [900, 0], [900, 500], [600, 500]] },
        ],
      });
      setPropertyPreview(preview);
      setEvidenceStatus(`${preview.summary} Review the suggestions, then Accept.`);
    } catch (error: any) {
      setEvidenceStatus(`AI reconstruction failed: ${error?.message ?? error}`);
    }
  }, []);
  const acceptAiReconstruction = useCallback(() => {
    if (!propertyPreview) return;
    try {
      const { property } = acceptPropertyReconstruction(propertyPreview);
      const doors = (property.walls ?? []).flatMap((w: any) => (w.openings ?? []).filter((o: any) => o.type === 'door').map((o: any) => o.id));
      setPropertyDraft(property);
      setPropertySource('ai');
      setOpenDoorIds(doors);
      setPropertyPreview(null);
      setWalkMode(false);
      if (property.entryRoomId) setActiveRoom(property.entryRoomId);
      setEvidenceStatus('AI reconstruction accepted as the property draft. Walk the stair flight to the upper floor to verify levels.');
    } catch (error: any) {
      setEvidenceStatus(`Could not accept reconstruction: ${error?.message ?? error}`);
    }
  }, [propertyPreview]);
  const [exploded, setExploded] = useState(false);
  // Default scene: the pen primitives remain the canonical scene/history
  // for tools/BOM, but the viewport now shows Claude's Kestrel exosuit
  // (armor.tsx model, embedded in KestrelView) by default — it replaces
  // the pen AND the earlier code-built suitGeometry hologram as the hero
  // model. Toggle `showSuitMesh` off to see the pen scene again.
  const [showSuitMesh, setShowSuitMesh] = useState(true);
  const [kestrelSelected, setKestrelSelected] = useState('');
  const [history, setHistory] = useState<any[]>(() => [convertLegacyPartsToScene(pen)]);
  const [selected, setSelected] = useState('');
  const [status, setStatus] = useState('');
  const [frameStats, setFrameStats] = useState<FrameSnapshot | null>(null);
  const [refMm, setRefMm] = useState(1900);
  const [partScale, setPartScale] = useState<[number, number, number]>([1, 1, 1]);
  const [partMaterial, setPartMaterial] = useState('ABS');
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
  const [aiModel, setAiModel] = useState('llama3.1:latest');
  const [refineCurrent, setRefineCurrent] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiPreview, setAiPreview] = useState<any | null>(null);
  const [aiPreviewBase, setAiPreviewBase] = useState<any | null>(null);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [importedAsset, setImportedAsset] = useState<ImportedAsset | null>(null);
  const [assetKnownLongestExtentMm, setAssetKnownLongestExtentMm] = useState('');
  const [assetMaterial, setAssetMaterial] = useState('ABS');
  const [sectionEnabled, setSectionEnabled] = useState(false);
  const [sectionAxis, setSectionAxis] = useState<'x' | 'y' | 'z'>('x');
  const [sectionOffset, setSectionOffset] = useState(0);
  const [assetNodeOverrides, setAssetNodeOverrides] = useState<any[]>([]);
  const [assetNodeHistory, setAssetNodeHistory] = useState<any[][]>([]);
  const [assetNodeFuture, setAssetNodeFuture] = useState<any[][]>([]);
  const [selectedAssetNodePath, setSelectedAssetNodePath] = useState('');
  const [assetTransformDraft, setAssetTransformDraft] = useState({ position: [0, 0, 0], rotationDeg: [0, 0, 0], scale: [1, 1, 1] });
  const assetNodeBaseStateRef = useRef<Map<string, any> | null>(null);
  const [assetStatus, setAssetStatus] = useState('');
  const activationDetectorRef = useRef(createDoublePressDetector());
  const activationGenerationRef = useRef(0);
  const toggleGesturesRef = useRef<() => Promise<void>>(async () => {});
  const undoSceneRef = useRef(() => {});
  const redoSceneRef = useRef(() => {});
  const removeSelectedRef = useRef(() => {});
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
    const rows: Array<{ path: string; name: string; visible: boolean; triangles: number }> = [];
    importedAsset.root.traverse((object: any) => {
      if (!object.isMesh) return;
      const path = getObjectPath(importedAsset.root, object);
      const position = object.geometry?.getAttribute?.('position');
      const indexCount = object.geometry?.index?.count ?? position?.count ?? 0;
      rows.push({
        path,
        name: object.name || object.type || 'Unnamed mesh',
        visible: Boolean(object.visible),
        triangles: Math.floor(indexCount / 3) * (object.isInstancedMesh ? object.count : 1)
      });
    });
    return rows;
  }, [importedAsset, assetNodeOverrides]);

  function commitImportedNodeOverrides(nextOverrides: any[]) {
    if (!importedAsset || !assetNodeBaseStateRef.current) return;
    const validated = validateNodeOverrides(nextOverrides);
    setAssetNodeHistory(current => [...current, structuredClone(assetNodeOverrides)].slice(-100));
    setAssetNodeFuture([]);
    applyNodeOverrideSnapshot(importedAsset.root, assetNodeBaseStateRef.current, validated);
    setAssetNodeOverrides(validated);
  }

  function undoImportedNodeEdit() {
    if (!importedAsset || !assetNodeBaseStateRef.current || !assetNodeHistory.length) return;
    const previous = assetNodeHistory[assetNodeHistory.length - 1];
    setAssetNodeHistory(current => current.slice(0, -1));
    setAssetNodeFuture(current => [...current, structuredClone(assetNodeOverrides)]);
    applyNodeOverrideSnapshot(importedAsset.root, assetNodeBaseStateRef.current, previous);
    setAssetNodeOverrides(previous);
    if (selectedAssetNodePath) syncAssetTransformDraft(selectedAssetNodePath);
    setAssetStatus('Imported component edit undone.');
  }

  function redoImportedNodeEdit() {
    if (!importedAsset || !assetNodeBaseStateRef.current || !assetNodeFuture.length) return;
    const next = assetNodeFuture[assetNodeFuture.length - 1];
    setAssetNodeFuture(current => current.slice(0, -1));
    setAssetNodeHistory(current => [...current, structuredClone(assetNodeOverrides)]);
    applyNodeOverrideSnapshot(importedAsset.root, assetNodeBaseStateRef.current, next);
    setAssetNodeOverrides(next);
    if (selectedAssetNodePath) syncAssetTransformDraft(selectedAssetNodePath);
    setAssetStatus('Imported component edit redone.');
  }

  function syncAssetTransformDraft(path: string) {
    if (!importedAsset) return;
    const object = getObjectAtPath(importedAsset.root, path);
    setAssetTransformDraft({
      position: object.position.toArray(),
      rotationDeg: [object.rotation.x, object.rotation.y, object.rotation.z].map(value => value * 180 / Math.PI),
      scale: object.scale.toArray()
    });
  }

  function selectImportedNode(path: string) {
    try {
      setSelectedAssetNodePath(path);
      syncAssetTransformDraft(path);
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not select this imported component.');
    }
  }

  function updateAssetTransformDraft(field: 'position' | 'rotationDeg' | 'scale', axis: number, value: string) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return;
    setAssetTransformDraft(current => ({
      ...current,
      [field]: current[field].map((entry, index) => index === axis ? numeric : entry)
    }));
  }

  function applySelectedImportedTransform() {
    if (!importedAsset || !selectedAssetNodePath || !assetNodeBaseStateRef.current) return;
    try {
      const next = mergeNodeOverride(assetNodeOverrides, selectedAssetNodePath, {
        position: assetTransformDraft.position,
        rotationDeg: assetTransformDraft.rotationDeg,
        scale: assetTransformDraft.scale
      }, assetNodeBaseStateRef.current);
      commitImportedNodeOverrides(next);
      setAssetStatus('Imported component transform applied. Use node Undo/Redo to review this edit.');
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not apply this component transform.');
    }
  }

  function resetSelectedImportedTransform() {
    if (!importedAsset || !selectedAssetNodePath || !assetNodeBaseStateRef.current) return;
    try {
      const base = assetNodeBaseStateRef.current.get(selectedAssetNodePath);
      if (!base) throw new Error('Original imported-node transform is unavailable');
      const next = mergeNodeOverride(assetNodeOverrides, selectedAssetNodePath, {
        position: base.position, rotationDeg: base.rotationDeg, scale: base.scale
      }, assetNodeBaseStateRef.current);
      commitImportedNodeOverrides(next);
      syncAssetTransformDraft(selectedAssetNodePath);
      setAssetStatus('Selected component transform reset to its source state.');
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not reset this component transform.');
    }
  }

  function setImportedNodeVisibility(path: string, visible: boolean) {
    if (!importedAsset || !assetNodeBaseStateRef.current) return;
    try {
      const next = mergeNodeOverride(assetNodeOverrides, path, { visible }, assetNodeBaseStateRef.current);
      commitImportedNodeOverrides(next);
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not update component visibility.');
    }
  }

  function isolateImportedNode(path: string) {
    if (!importedAsset || !assetNodeBaseStateRef.current) return;
    if (importedMeshRows.length > 5000) {
      setAssetStatus('Isolate is limited to assemblies with at most 5,000 mesh components. Use individual visibility controls instead.');
      return;
    }
    try {
      const changes = importedMeshRows.map(row => ({ path: row.path, visible: row.path === path }));
      const next = mergeNodeOverrideBatch(assetNodeOverrides, changes, assetNodeBaseStateRef.current);
      commitImportedNodeOverrides(next);
      setAssetStatus('Component isolated. Other mesh components are hidden; use Show all to restore the source visibility.');
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not isolate this component.');
    }
  }

  function restoreImportedAssembly() {
    if (!importedAsset || !assetNodeBaseStateRef.current) return;
    try {
      commitImportedNodeOverrides([]);
      setAssetStatus('Imported assembly visibility and transforms restored to source state. This reset can be undone.');
    } catch (error) {
      setAssetStatus(error instanceof Error ? error.message : 'Could not restore the imported assembly.');
    }
  }
  useEffect(() => () => { if (importedAsset) disposeImportedAsset(importedAsset.root); }, [importedAsset]);
  const [gesturePreview, setGesturePreview] = useState<any | null>(null);
  const [future, setFuture] = useState<any[]>([]);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  const [isolatedId, setIsolatedId] = useState('');
  // Section-level display for the armor hologram: isolate a whole section
  // (helmet / reactor / torso / each limb) or explode just that section.
  const [isolatedSection, setIsolatedSection] = useState('');
  const [explodedSection, setExplodedSection] = useState('');
  // Suit systems: exoskeleton hydraulics, flight surfaces/thrust, life support
  const [suitSystems, setSuitSystems] = useState<Record<SuitSystemId, boolean>>({ exoskeleton: true, flight: true, lifesupport: true });
  const [thrustOn, setThrustOn] = useState(true);
  const [flightMode, setFlightMode] = useState(false);
  // Kestrel pose + reactor power (0..1, ramps smoothly in the view)
  const [pose, setPose] = useState<KestrelPose>(() => ({ joints: JSON.parse(JSON.stringify(REST_JOINTS)), grip: 0.2 }));
  const [powerOn, setPowerOn] = useState(false);
  const [power, setPower] = useState(0);
  const [showHud, setShowHud] = useState(true);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      let done = true;
      setPower((p) => {
        const target = powerOn ? 1 : 0;
        const next = p + (target - p) * 0.04;
        if (Math.abs(target - next) < 0.002) return target;
        done = false;
        return next;
      });
      if (!done) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [powerOn]);
  const [autoRotate, setAutoRotate] = useState(false);
  const [viewRequest, setViewRequest] = useState<any>(null);
  const [focusRequest, setFocusRequest] = useState<any>(null);
  const [sequence, setSequence] = useState(1);
  const [seqPlaying, setSeqPlaying] = useState(false);
  const [measureOn, setMeasureOn] = useState(false);
  const [measurePoints, setMeasurePoints] = useState<[number, number, number][]>([]);
  const [showPreflight, setShowPreflight] = useState(false);
  const [inspectorPos, setInspectorPos] = useState('');
  const [inspectorSize, setInspectorSize] = useState('');
  const [inspectorName, setInspectorName] = useState('');
  const [addShape, setAddShape] = useState('plate');
  const [addName, setAddName] = useState('');
  const [addSize, setAddSize] = useState('1.2,0.08,0.8');
  const [addPos, setAddPos] = useState('0,0,0');
  const [addMaterial, setAddMaterial] = useState('ABS');
  const [addHostId, setAddHostId] = useState('');
  const glRef = useRef<any>(null);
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

  // Single history path: every committed scene revision goes through here so
  // Undo/Redo (future stack) stays consistent for gestures, AI, imports, edits.
  const pushScene = useCallback((next: any) => {
    setHistory((currentHistory: any[]) => [...currentHistory.slice(-49), next]);
    setFuture([]);
  }, []);

  const commitGesturePreview = useCallback(() => {
    if (previewRef.current) pushScene(previewRef.current);
    previewRef.current = null;
    setGesturePreview(null);
  }, [pushScene]);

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
      await tracker.start(handleGestureLandmarks, setCameraPreviewStream);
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
  undoSceneRef.current = undoScene;
  redoSceneRef.current = redoScene;
  removeSelectedRef.current = removeSelectedPart;

  useEffect(() => {
    const element = cameraPreviewRef.current;
    if (!element) return;
    element.srcObject = cameraPreviewStream;
    if (cameraPreviewStream) void element.play().catch(() => setStatus('Camera preview could not start; gesture tracking may still be active.'));
    return () => { element.srcObject = null; };
  }, [cameraPreviewStream]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Editing shortcuts (ignored while typing in inputs/textareas/selects).
      const target = event.target as HTMLElement | null;
      const typing = !!target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      if (!typing && !event.repeat) {
        if ((event.ctrlKey || event.metaKey) && event.code === 'KeyZ' && !event.shiftKey) { event.preventDefault(); undoSceneRef.current(); return; }
        if (((event.ctrlKey || event.metaKey) && event.code === 'KeyY') || ((event.ctrlKey || event.metaKey) && event.shiftKey && event.code === 'KeyZ')) { event.preventDefault(); redoSceneRef.current(); return; }
        if (event.code === 'Delete' || event.code === 'Backspace') { event.preventDefault(); removeSelectedRef.current(); return; }
      }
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
    setAiPreview(null);
    setAiPreviewBase(null);
    setStatus('Sending the design brief to local Ollama…');
    try {
      const baseScene = structuredClone(history[history.length - 1]);
      const baseParts = refineCurrent
        ? baseScene.entities.filter((entity: any) => entity.kind === 'part' && Array.isArray(entity.attributes?.legacySize)).map((entity: any, index: number) => ({
            id: entity.attributes.sourcePartId || `part_${index + 1}`,
            shape: entity.attributes.shape ?? 'frustum',
            size: [...entity.attributes.legacySize],
            position: [...entity.transform.translation],
            color: baseScene.materials.find((material: any) => material.id === entity.materialRefs?.[0])?.baseColor ?? '#aab9c4',
            material: entity.attributes.material ?? 'ABS',
            scale: [...(entity.transform.scale ?? [1, 1, 1])],
            ...(entity.attributes.shape === 'hole' && entity.attributes.hostId
              ? { host: scene.entities.find((e: any) => e.id === entity.attributes.hostId)?.attributes?.sourcePartId
                  ?? scene.entities.find((e: any) => e.id === entity.attributes.hostId)?.name
                  ?? entity.attributes.hostId }
              : {})
          }))
        : null;
      if (refineCurrent && !baseParts?.length) throw new Error('The current scene has no supported parametric parts to refine yet.');
      const response = await fetch('/api/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt.trim(), model: aiModel, base_parts: baseParts })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Local AI draft service is unavailable');
      const nextScene = convertLegacyPartsToScene(data.parts, `ai-draft-${Date.now()}`);
      nextScene.name = `AI concept: ${aiPrompt.trim().slice(0, 64)}`;
      setAiPreviewBase(baseScene);
      setAiPreview(nextScene);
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

  function acceptAIDraft() {
    if (!aiPreview || !aiPreviewBase) return;
    try {
      assertSceneSnapshotCurrent(history[history.length - 1], aiPreviewBase);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The scene changed; regenerate the AI draft before accepting it.');
      return;
    }
    pushScene(aiPreview);
    setAiPreview(null);
    setAiPreviewBase(null);
    setExploded(false);
    setExplodedSection('');
    setSelected('');
    setStatus('AI concept accepted as a new undoable scene revision. Verify dimensions independently.');
  }

  function rejectAIDraft() {
    setAiPreview(null);
    setAiPreviewBase(null);
    setAiWarnings([]);
    setStatus('AI concept discarded. The committed scene was not changed.');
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
      setAssetNodeHistory([]);
      setAssetNodeFuture([]);
      setSelectedAssetNodePath('');
      setImportedAsset(asset);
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
      pushScene(result.scene);
      setImportedAsset(candidateAsset);
      setAssetKnownLongestExtentMm('');
      setAssetMaterial('ABS');
      setSectionEnabled(false);
      setSectionAxis('x');
      setSectionOffset(0);
      setAiPreview(null);
      setSelected('');
      setExploded(false);
      setExplodedSection('');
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
      pushScene(nextScene);
      setAiPreview(null);
      setSelected('');
      setExploded(false);
      setExplodedSection('');
      setStatus(`Opened ${nextScene.name}. The previous scene remains available through Undo.`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not open this scene file.');
    }
  }

  const committedScene = history[history.length - 1];
  const scene = gesturePreview ?? aiPreview ?? committedScene;
  const aiPreviewDiff = useMemo(() => aiPreview && aiPreviewBase ? createSceneDiff(aiPreviewBase, aiPreview) : null, [aiPreview, aiPreviewBase]);
  sceneRef.current = scene;
  const parts = scene.entities.filter((entity: any) => entity.kind === 'part');
  const selectedPart = parts.find((part: any) => part.id === selected);
  const materialsById = useMemo(() => {
    const index = new Map<string, any>();
    scene.materials.forEach((material: any) => index.set(material.id, material));
    return index;
  }, [scene]);
  const explodedPositions = useMemo(() => {
    if (!exploded || showSuitMesh) return new Map();
    const ends = computeExplodedTransforms(scene.entities, 'legacy-assembly-root', 0.9);
    return sequencedPositions(parts, ends, sequence);
  }, [scene, exploded, sequence, parts, showSuitMesh]);

  // Sequence playback (0->1 over ~3s) while exploded view is on.
  useEffect(() => {
    if (!seqPlaying || (!exploded && !explodedSection)) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setSequence((s) => {
        const next = s + dt / 3;
        if (next >= 1) { setSeqPlaying(false); return 1; }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seqPlaying, exploded, explodedSection]);
  useEffect(() => { if (!exploded && !explodedSection) setSequence(1); }, [exploded, explodedSection]);

  const sceneChecks = useMemo(() => {
    try { return preflightScene(scene); }
    catch (e: any) { return { issues: [{ level: 'error', code: 'preflight-failed', message: e?.message || 'Preflight failed' }], summary: { errors: 1, warnings: 0, ready: false } }; }
  }, [scene]);
  const isVisible = (id: string) => {
    if (hiddenIds.has(id)) return false;
    if (isolatedId && isolatedId !== id) return false;
    return true;
  };
  const visibleParts = parts.filter((p: any) => isVisible(p.id));

  useEffect(() => {
    if (selectedPart) {
      setInspectorPos(selectedPart.transform.translation.map((v: number) => v.toFixed(2)).join(','));
      setInspectorSize((selectedPart.attributes.legacySize ?? []).map((v: number) => v.toFixed(3)).join(','));
      setInspectorName(selectedPart.name ?? selectedPart.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, selectedPart?.transform.translation.join(','), selectedPart?.attributes.legacySize?.join(',')]);

  function undoScene() {
    if (history.length < 2) return;
    const currentScene = history[history.length - 1];
    setFuture((f: any[]) => [currentScene, ...f]);
    setHistory(history.slice(0, -1));
    setStatus('Undone. Previous revision restored.');
  }
  function redoScene() {
    if (!future.length) return;
    const [next, ...rest] = future;
    setFuture(rest);
    setHistory((current: any[]) => [...current, next]);
    setStatus('Redone.');
  }
  function toggleHidden(id: string) {
    setHiddenIds((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  function toggleIsolate(id: string) { setIsolatedId((cur) => (cur === id ? '' : id)); }
  function showAll() { setHiddenIds(new Set()); setIsolatedId(''); setIsolatedSection(''); }
  // Click a suit section (tree row, section chip, or the part itself):
  // selects its first part and toggles solo display of the whole section.
  function focusSection(sectionId: string, solo = true) {
    const section = SUIT_SECTIONS.find((s) => s.id === sectionId);
    if (!section) return;
    if (solo) setIsolatedSection((cur) => (cur === sectionId ? '' : sectionId));
    setStatus(`${section.label} — click again to show the whole suit. Use ✦ to explode just this section.`);
  }
  function onSuitSelect(sectionId: SuitSectionId, meshName: string) {
    const section = SUIT_SECTIONS.find((s) => s.id === sectionId);
    setSelected(meshName);
    setIsolatedSection(sectionId);
    setStatus(`${section?.label ?? sectionId} · ${meshName} — solo display. Click the section again to restore.`);
  }
  function toggleSectionExplode(sectionId: string) {
    setExplodedSection((cur) => (cur === sectionId ? '' : sectionId));
    setSequence(0);
    setSeqPlaying(true);
  }

  function sceneFrame() {
    const pool = visibleParts.length ? visibleParts : parts;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of pool) {
      const size = p.attributes.legacySize ?? [0.2, 0.2, 0.2];
      const c = p.transform.translation;
      for (let a = 0; a < 3; a++) {
        min[a] = Math.min(min[a], c[a] - size[a] / 2);
        max[a] = Math.max(max[a], c[a] + size[a] / 2);
      }
    }
    if (!Number.isFinite(min[0])) return { centre: [0, 0, 0] as [number, number, number], radius: 2 };
    const bounds = { min, max, size: max.map((v, i) => v - min[i]) };
    return { centre: boundsCentre(bounds as any) as [number, number, number], radius: boundsRadius(bounds as any) };
  }
  function requestView(view: string) {
    const { centre, radius } = sceneFrame();
    setViewRequest({ view, centre, dist: fitDistance(radius), nonce: Date.now() });
  }
  function focusSelected() {
    if (!selectedPart) return;
    const size = selectedPart.attributes.legacySize ?? [0.2, 0.2, 0.2];
    const radius = 0.5 * Math.hypot(size[0], size[1], size[2]);
    setFocusRequest({ centre: [...selectedPart.transform.translation], dist: Math.max(0.8, fitDistance(radius, 42, 1.1)), nonce: Date.now() });
  }
  function exportStl() {
    try {
      const { stl, triangleCount, exported, skipped } = exportSceneToStl(scene);
      if (!exported.length) { setStatus('STL export: no solid parts to export (markers alone export nothing).'); return; }
      const blob = new Blob([stl as BlobPart], { type: 'model/stl' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `holo-studio-${Date.now()}.stl`; a.click();
      URL.revokeObjectURL(url);
      const markerNote = skipped.filter((x: any) => ['hole','slot'].includes(x.shape)).map((x: any) => x.name).join(', ');
      setStatus(`STL exported: ${exported.length} solid part(s), ${triangleCount} triangles.${markerNote ? ` Excluded markers (cut annotations, export manually in CAD): ${markerNote}.` : ''} Units as in scene — calibrate before printing.`);
    } catch (e) { setStatus(`STL export failed: ${e instanceof Error ? e.message : 'unknown error'}`); }
  }
  function takeScreenshot() {
    const canvas = glRef.current?.domElement as HTMLCanvasElement | undefined;
    if (!canvas) { setStatus('Screenshot unavailable — 3D view not initialised.'); return; }
    try {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'holo-view.png';
      a.click();
      setStatus('Saved PNG screenshot of the 3D view.');
    } catch (e) {
      setStatus(`Screenshot failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
  }
  function applyInspector() {
    if (!selectedPart) return;
    const pos = inspectorPos.split(',').map((s) => parseFloat(s.trim()));
    const size = inspectorSize.split(',').map((s) => parseFloat(s.trim()));
    if (pos.length === 3 && pos.some((n) => !Number.isFinite(n))) { setStatus('Inspector: position must be three numbers.'); return; }
    if (size.length === 3 && size.some((n) => !Number.isFinite(n) || n <= 0)) { setStatus('Inspector: size must be three positive numbers.'); return; }
    try {
      let next = scene;
      if (pos.length === 3) {
        const cur = selectedPart.transform.translation;
        next = applySceneCommand(next, { type: 'entity.translate', entityId: selected, delta: pos.map((v, i) => v - cur[i]) });
      }
      if (size.length === 3) next = applySceneCommand(next, { type: 'entity.resize', entityId: selected, size });
      const name = inspectorName.trim();
      if (name && name !== selectedPart.name) next = applySceneCommand(next, { type: 'entity.rename', entityId: selected, name });
      pushScene(next);
      setStatus(`Inspector applied to “${selectedPart.name}”.`);
    } catch (e) {
      setStatus(`Inspector failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    }
  }
  function addPrimitivePart() {
    const size = addSize.split(',').map((v) => parseFloat(v.trim()));
    const position = addPos.split(',').map((v) => parseFloat(v.trim()));
    if (size.length !== 3 || size.some((n) => !Number.isFinite(n) || n <= 0)) { setStatus('Add part: size must be three positive numbers.'); return; }
    if (position.length !== 3 || position.some((n) => !Number.isFinite(n))) { setStatus('Add part: position must be three numbers.'); return; }
    if ((addShape === 'shaft' || addShape === 'hole') && Math.abs(size[0] - size[2]) > 1e-9) { setStatus('Add part: shaft/hole diameter must match (x = z size).'); return; }
    if (addShape === 'slot' && Math.abs(size[0] - size[2]) > 1e-9) { setStatus('Add part: slot width must match (x = z size).'); return; }
    if (addShape === 'slot' && size[1] < size[0]) { setStatus('Add part: slot length (y) must be at least its width.'); return; }
    if (addShape === 'plate' && Math.min(size[0], size[2]) < 4 * size[1]) { setStatus('Add part: plate must be thin — smallest face dimension at least 4× thickness.'); return; }
    const name = addName.trim() || `${addShape}-${parts.length + 1}`;
    const id = `part-${addShape}-${Date.now().toString(36)}`;
    try {
      const next = applySceneCommand(scene, { type: 'entity.add', entity: { id, name, shape: addShape, size, position, material: addMaterial, parentId: 'legacy-assembly-root', ...((addShape === 'hole' || addShape === 'slot') ? { hostId: addHostId || selected } : {}) } });
      pushScene(next); setSelected(id);
      setStatus((addShape === 'hole' || addShape === 'slot') ? `${addShape === 'slot' ? 'Slot' : 'Hole'} marker “${name}” added — check Preflight for host placement.` : `Added ${addShape} “${name}” as an undoable revision.`);
    } catch (e) { setStatus(`Add part failed: ${e instanceof Error ? e.message : 'unknown error'}`); }
  }
  function removeSelectedPart() {
    if (!selectedPart) return;
    const name = selectedPart.name;
    try {
      const next = applySceneCommand(scene, { type: 'entity.remove', entityId: selected });
      pushScene(next); setSelected('');
      setStatus(`Removed “${name}” (and anything hosted on it). Undo restores it.`);
    } catch (e) { setStatus(`Remove failed: ${e instanceof Error ? e.message : 'unknown error'}`); }
  }
  function duplicateSelectedPart() {
    if (!selectedPart) return;
    try {
      const next = applySceneCommand(scene, { type: 'entity.duplicate', entityId: selected });
      const copy = next.entities[next.entities.length - 1];
      pushScene(next); if (copy) setSelected(copy.id);
      setStatus(`Duplicated “${selectedPart.name}” with an offset.`);
    } catch (e) { setStatus(`Duplicate failed: ${e instanceof Error ? e.message : 'unknown error'}`); }
  }
  function handleMeasurePoint(point: THREE.Vector3) {
    const pt: [number, number, number] = [point.x, point.y, point.z];
    setMeasurePoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
  }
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

  async function openPropertyScan(file: File) {
    try {
      const asset = await loadLocalAsset(file);
      setPropertyScanAsset(asset);
      setWalkMode(false);
      setEvidenceStatus(`Loaded local 3D scan preview: ${asset.name} · ${asset.meshCount} meshes · ${asset.triangleCount.toLocaleString()} triangles. Use mouse drag to orbit and scroll to zoom.`);
    } catch (error) {
      setEvidenceStatus(error instanceof Error ? error.message : 'Could not load this 3D scan preview.');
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
      pushScene(next);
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
      pushScene(next);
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
      pushScene(nextScene);
      setSelected('');
      setExploded(false);
      setExplodedSection('');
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
        <PropertyViewport property={propertyPreview?.property ?? propertyDraft ?? undefined} scanAsset={propertyScanAsset?.root} walkMode={walkMode} openDoorIds={openDoorIds} onDoorToggle={(openingId) => setOpenDoorIds((current) => current.includes(openingId) ? current.filter((id) => id !== openingId) : [...current, openingId])} onRoomChange={setActiveRoom} onInspectElement={setPropertyInspectId} selectedElementId={propertyInspectId || undefined} layers={layersWithEvidence} visualMode={propertyVisualMode} sunLight={sunLight} tourRoomId={tourRoomId || undefined} tourRequestId={tourRequestId} />
        <div className="property-hud">{propertyScanAsset ? 'IMPORTED 3D SCAN PREVIEW · DRAG TO ORBIT · SCROLL TO ZOOM' : walkMode ? 'FIRST-PERSON WALK · WASD / ARROWS TO MOVE · DRAG TO LOOK' : propertyDraft ? 'USER-TRACED PROPERTY DRAFT · FULL-COLOUR GEOMETRY PREVIEW' : 'PROPERTY PREVIEW · SYNTHETIC FOUR-ROOM APARTMENT'}</div>
      </section>
      <nav>
        <button disabled={!!propertyScanAsset} onClick={() => setWalkMode(!walkMode)}>{walkMode ? 'Exit walkthrough' : 'Start first-person walkthrough'}</button>
        <button disabled={!!propertyScanAsset} onClick={loadTwoStoreyDemo}>Load two-storey stair demo</button>
        <button disabled={!!propertyScanAsset} onClick={runAiReconstruction}>AI reconstruction (preview)</button>
        {propertyPreview && <button onClick={acceptAiReconstruction}>Accept reconstruction</button>}
        {propertyPreview && <button onClick={() => { setPropertyPreview(null); setEvidenceStatus('AI reconstruction preview discarded.'); }}>Discard preview</button>}
      </nav>
      <p className="scene-status">Active room: {activeRoom} · {propertySource === 'two-storey' ? 'Two-storey demo · 2 floors · main stair 0 m → 3 m · synthetic test data' : propertySource === 'ai' ? 'AI reconstruction draft (suggested doors/windows/stairs/furniture — not detected)' : propertySource === 'traced' ? 'User-traced property draft' : 'Synthetic four-room apartment'} · Full-colour material preview</p>
      <section className="evidence-panel" aria-label="Click to inspect">
        <h2>Click to inspect</h2>
        <p>Click a wall, door, window, room floor or furniture piece in the view. Dimensions and evidence status appear here.</p>
        {inspectCard ? <>
          <div className="evidence-item">
            <span><b>{inspectCard.kind === 'room' ? '⌂' : inspectCard.kind === 'wall' ? '▦' : inspectCard.kind === 'door' ? '▭' : inspectCard.kind === 'window' ? '⊞' : '◈'} {inspectCard.title}</b> · {inspectCard.id}</span>
            <span className={`status-badge status-${inspectCard.status}`}>{inspectCard.status}</span>
            <button onClick={() => setPropertyInspectId('')}>Clear</button>
          </div>
          <p>{inspectCard.dimensions.map((d: any) => `${d.label}: ${Number(d.value).toFixed(2)}`).join(' · ') || 'No dimensions recorded.'}</p>
          {inspectCard.details?.filter(Boolean).map((d: string) => <p key={d}>{d}</p>)}
          <p className="panel-note">{inspectCard.note}</p>
        </> : <p>Nothing selected — click any element in the 3D view.</p>}
      </section>
      <section className="evidence-panel" aria-label="Layers and visual modes">
        <h2>Layers &amp; visual mode</h2>
        <div className="evidence-list">
          {PROPERTY_LAYER_IDS.map((id) => (
            <label className="refine-toggle" key={id}>
              <input type="checkbox" checked={isLayerEnabled(propertyLayers, id)}
                onChange={(e) => setPropertyLayers((cur: any) => withLayerEnabled(cur, id, e.target.checked))} /> {id === 'navigationGraph' ? 'navigation graph' : id === 'roomLabels' ? 'room labels' : id}
            </label>
          ))}
        </div>
        <div className="evidence-list" role="radiogroup" aria-label="Visual mode">
          {(['realistic', 'blueprint', 'clay', 'seeThrough'] as const).map((mode) => (
            <label className="refine-toggle" key={mode}>
              <input type="radio" name="property-visual-mode" checked={propertyVisualMode === mode} onChange={() => setPropertyVisualMode(mode)} />
              {mode === 'seeThrough' ? 'see-through walls' : mode}
            </label>
          ))}
        </div>
        <small>Blueprint = blue/white line style · Clay = uniform matte · See-through = walls transparent (selection stays solid).</small>
      </section>
      <section className="evidence-panel" aria-label="Sunlight">
        <h2>Sunlight by time of day</h2>
        <label className="refine-toggle"><input type="checkbox" checked={sunEnabled} onChange={(e) => setSunEnabled(e.target.checked)} /> Sunlight on</label>
        <div className="evidence-list">
          <label>Time (solar) <input type="range" min={0} max={24} step={0.25} value={sunHour} aria-label="Solar time" onChange={(e) => setSunHour(Number(e.target.value))} /> <b>{sunHour.toFixed(2)}h</b></label>
          <label>Latitude <input type="range" min={-66} max={66} step={0.5} value={sunLatitude} aria-label="Latitude" onChange={(e) => setSunLatitude(Number(e.target.value))} /> <b>{sunLatitude.toFixed(1)}°</b></label>
          <label>Day of year <input type="range" min={1} max={365} step={1} value={sunDayOfYear} aria-label="Day of year" onChange={(e) => setSunDayOfYear(Number(e.target.value))} /> <b>{sunDayOfYear}</b></label>
          <label>Plan north <input type="range" min={0} max={360} step={5} value={sunNorthDegrees} aria-label="Plan north degrees" onChange={(e) => setSunNorthDegrees(Number(e.target.value))} /> <b>{sunNorthDegrees}°</b></label>
        </div>
        {sunPosition && <p>Altitude {sunPosition.altitudeDeg.toFixed(1)}° · azimuth {sunPosition.azimuthDeg.toFixed(1)}° · {sunPosition.isDaytime ? 'daytime' : 'below horizon (no direct sun)'} · declination {sunPosition.declinationDeg.toFixed(1)}°</p>}
        <small>Altitude from sin h = sin φ sin δ + cos φ cos δ cos H. No neighbouring buildings, weather, or equation-of-time correction — a light direction, not a daylight guarantee.</small>
      </section>
      <section className="evidence-panel" aria-label="Guided tour">
        <h2>Guided tour</h2>
        {guidedTour ? <>
          <p>Room-to-room along traversable doors{activeProperty ? ` (entry: ${guidedTour.entryRoomId})` : ''}.</p>
          {tourActive && tourStop ? <>
            <p role="status"><b>Stop {tourIndex + 1}/{guidedTour.stops.length}: {tourStop.name}</b> — {tourCaptionForRoom(guidedTour, tourIndex)}</p>
            <p><button disabled={tourIndex === 0} onClick={() => goToTourStop(tourIndex - 1)}>← Previous</button>{' '}
            <button disabled={tourIndex >= guidedTour.stops.length - 1} onClick={() => goToTourStop(tourIndex + 1)}>Next room →</button>{' '}
            <button onClick={stopTour}>Exit tour</button></p>
          </> : <p><button onClick={startTour}>▶ Start guided tour</button></p>}
        </> : <p>Load a property to start a tour.</p>}
      </section>
      <section className="evidence-panel" aria-label="Voice commands">
        <h2>Voice commands</h2>
        <p>Say or type: {VOICE_COMMANDS.join(' · ')}</p>
        <label>Command <input type="text" value={voiceCommandText} placeholder="e.g. go to kitchen" onChange={(e) => setVoiceCommandText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && voiceCommandText.trim()) { runVoiceCommand(voiceCommandText); setVoiceCommandText(''); } }} /></label>{' '}
        <button disabled={!voiceCommandText.trim()} onClick={() => { runVoiceCommand(voiceCommandText); setVoiceCommandText(''); }}>Run command</button>
        <p role="status">{voiceCommandStatus || 'No command yet.'}</p>
        <small>Typed commands use the same matcher as speech. Anything that edits the scene (open/close a door) is announced first and never applied by voice alone — confirm by clicking the door.</small>
      </section>
      <section className="evidence-panel" aria-label="Shareable view link">
        <h2>Shareable view link</h2>
        <p>Floor, camera, visual mode, selection, layers and walk state live in the URL hash — copy the address bar link to share this exact view. Imported projects still need the project file opened; the link stores view state only.</p>
        <p><code>{typeof window !== 'undefined' ? window.location.hash || '#/property' : '#/property'}</code></p>
        <button onClick={() => { if (typeof navigator !== 'undefined' && navigator.clipboard) void navigator.clipboard.writeText(window.location.href); }}>Copy view link</button>
      </section>
      {propertyPreview && <section className="evidence-panel">
        <h2>AI reconstruction preview — not applied</h2>
        <p>{propertyPreview.summary}</p>
        <p>{propertyPreview.suggestions.length} suggestion(s): {propertyPreview.suggestions.map((s: any) => `${s.kind} ${s.id}`).join(' · ')}</p>
        <p>Validation: {propertyPreview.validation.valid ? 'geometry valid' : `INVALID — ${propertyPreview.validation.errors.join('; ')}`} · Sources are traced polygons only; nothing is auto-detected or measured.</p>
      </section>}
      <section className="evidence-panel">
        <div><h2>Property evidence intake</h2><p>Files are inspected locally for type and SHA-256. AI analysis is never automatic; if requested in the floor-plan editor, the selected image is sent only to local Ollama on this computer.</p></div>
        <label>Floor plan <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'floor_plan'); input.value = ''; }} /></label>
        <label>Open a floor-plan image for tracing <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (event) => { const input = event.currentTarget; const file = input.files?.[0]; if (file) await openFloorPlanForTracing(file); input.value = ''; }} /></label>
        <label>Property photos <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'photo'); input.value = ''; }} /></label>
        <label>3D scan/model <input type="file" accept=".glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json,model/obj,model/stl,application/sla" multiple onChange={async (event) => { const input = event.currentTarget; await inspectEvidence(input.files, 'scan'); input.value = ''; }} /></label>
        <label className="property-scan-picker">Preview a 3D scan locally <input type="file" accept=".glb,.gltf,.obj,.stl,model/gltf-binary,model/gltf+json,model/obj,model/stl,application/sla" onChange={async (event) => { const input = event.currentTarget; const file = input.files?.[0]; input.value = ''; if (file) await openPropertyScan(file); }} /></label>
        {propertyScanAsset && <div className="evidence-item">
          <span>{propertyScanAsset.name} · {propertyScanAsset.meshCount} meshes · {propertyScanAsset.triangleCount.toLocaleString()} triangles</span>
          <button onClick={() => { setPropertyScanAsset(null); setEvidenceStatus('3D scan preview closed.'); }}>Close scan preview</button>
        </div>}
        {evidenceItems.length > 0 ? <div className="evidence-list">
          <p>{evidenceItems.length} local evidence item(s) · {(evidenceItems.reduce((sum, item) => sum + item.sizeBytes, 0) / (1024 * 1024)).toFixed(2)} MB</p>
          {evidenceItems.map((item) => <div className="evidence-item" key={item.id}><span>{item.name} · {item.role} · {item.mimeType}</span><button onClick={() => removeEvidence(item.id)}>Remove</button></div>)}
          <button onClick={() => { setEvidenceItems([]); setEvidenceStatus('Local evidence list cleared.'); }}>Clear evidence list</button>
        </div> : <p>No property evidence selected yet.</p>}
        <p role="status">{evidenceStatus}</p>
      </section>
      {floorPlanUrl ? <PropertyPlanTraceEditor imageUrl={floorPlanUrl} imageName={floorPlanName} onPropertyChange={handlePropertyChange} /> : <section className="plan-trace-empty"><h2>Build from a real floor plan</h2><p>Choose a floor-plan image to start local scale calibration, room tracing and door/window annotation. The synthetic apartment remains available as a reference until you build a draft.</p></section>}
      <p>Use WASD or arrow keys to walk and drag the viewport to look around. Click any door panel to open or close it. Furniture blocks movement. On multi-floor properties, walk onto the stair flight to climb between floors — eye height follows the steps. AI reconstruction is a preview-first proposal over traced polygons; accept it explicitly or discard it.</p>
    </> : <>
    <div className="rnd-layout">
      <aside className="workspace-panel parts-panel">
        <h2>Model hierarchy</h2>
        <p className="panel-kicker">Assembly · {showSuitMesh ? `${KESTREL_PART_COUNT} Kestrel parts (pen tools below)` : `${parts.length} components`}</p>
        {showSuitMesh && <>
          <p className="panel-kicker section-heading">Suit sections — click to solo · ✦ explodes that section</p>
          {SUIT_SECTIONS.map((section: any) => {
            const solo = isolatedSection === section.id;
            const burst = explodedSection === section.id;
            return <div key={section.id} className="tree-row section-row">
              <button className={(solo ? 'tree-item active' : 'tree-item') + ' section-chip'} aria-pressed={solo}
                title={`${solo ? 'Show whole suit' : 'Show only'} ${section.label}`}
                onClick={() => focusSection(section.id)}>{section.icon} {section.label}</button>
              <button className={burst ? 'mini-btn active' : 'mini-btn'} aria-label={`Explode ${section.label} section`} aria-pressed={burst}
                title={burst ? `Assemble ${section.label}` : `Explode ${section.label} only`} onClick={() => toggleSectionExplode(section.id)}>✦</button>
            </div>;
          })}
          <label className="refine-toggle"><input type="checkbox" checked={showSuitMesh} onChange={(e) => setShowSuitMesh(e.target.checked)} /> Kestrel exosuit model (off = pen scene)</label>
          <p className="panel-kicker section-heading">Suit systems — tick to show · ✦ glow = thrust</p>
          {SUIT_SYSTEMS.map((system) => (
            <div key={system.id} className="tree-row section-row system-row">
              <button className={(suitSystems[system.id] ? 'tree-item active' : 'tree-item') + ' section-chip'}
                aria-pressed={suitSystems[system.id]}
                title={system.blurb}
                onClick={() => setSuitSystems((cur) => ({ ...cur, [system.id]: !cur[system.id] }))}>{system.icon} {system.label}</button>
              <label className="refine-toggle system-check" title={system.blurb}>
                <input type="checkbox" checked={suitSystems[system.id]} onChange={(e) => setSuitSystems((cur) => ({ ...cur, [system.id]: e.target.checked }))} aria-label={`Show ${system.label}`} />
              </label>
            </div>
          ))}
          <div className="system-blurb">{SUIT_SYSTEMS.filter((s) => suitSystems[s.id]).map((s) => s.blurb).join(' · ') || 'All suit systems hidden — armour shell only.'}</div>
          <label className="refine-toggle"><input type="checkbox" checked={thrustOn} disabled={!suitSystems.flight} onChange={(e) => setThrustOn(e.target.checked)} /> Repulsor thrust glow (boot + palm)</label>
          <label className="refine-toggle"><input type="checkbox" checked={flightMode} disabled={!suitSystems.flight} onChange={(e) => setFlightMode(e.target.checked)} /> Flight mode — hover pose, pulsing thrust &amp; articulating air flaps</label>
          <p className="panel-kicker section-heading">Reactor &amp; pose</p>
          <label className="refine-toggle"><input type="checkbox" checked={powerOn} onChange={(e) => setPowerOn(e.target.checked)} /> Reactor power-up — core glow ramps to full burn</label>
          <div className="power-bar" role="progressbar" aria-valuenow={Math.round(power * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Reactor power">
            <span style={{ width: `${Math.round(power * 100)}%` }} />
          </div>
          <div className="system-blurb">Output {Math.round(power * 100)}% · {(power * 8.4).toFixed(1)} GJ/s nominal{(powerOn ? ' — core at operating temperature' : ' — core cold, suit on standby')}</div>
          {([
            ['Arm raise L/R', 'shoulder', 1, -1.4, 1.4],
            ['Elbow bend L/R', 'elbow', 0, -1.2, 2.2],
            ['Head turn', 'head', 1, -0.9, 0.9],
            ['Head nod', 'head', 0, -0.5, 0.6],
            ['Knee bend L/R', 'knee', 0, -1.4, 0],
            ['Grip close', null, 0, 0, 1],
          ] as const).map(([label, joint, axis, min, max]) => {
            const value = joint === null ? pose.grip : (pose.joints[joint + (label.includes(' L/R') ? 'L' : '')]?.[axis as number] ?? 0);
            const apply = (v: number) => {
              if (joint === null) { setPose((p) => ({ ...p, grip: v })); return; }
              setPose((p) => {
                const joints = { ...p.joints };
                const both = label.includes(' L/R');
                const targets = both ? [joint + 'L', joint + 'R'] : [joint];
                targets.forEach((tj) => {
                  const arr = [...(joints[tj] ?? REST_JOINTS[tj] ?? [0, 0, 0])];
                  arr[axis as number] = v;
                  joints[tj] = arr;
                });
                return { ...p, joints };
              });
            };
            const display = joint === null ? pose.grip : (pose.joints[joint + (label.includes(' L/R') ? 'L' : '')]?.[axis as number] ?? 0);
            return (
              <div key={label} className="pose-row">
                <span className="pose-label">{label}</span>
                <input type="range" min={min} max={max} step={0.01} value={display} aria-label={label}
                  onChange={(e) => apply(Number(e.target.value))} />
                <span className="pose-value">{display.toFixed(2)}</span>
              </div>
            );
          })}
          <div className="tree-row section-row">
            <button className="tree-item section-chip" onClick={() => setPose({ joints: JSON.parse(JSON.stringify(REST_JOINTS)), grip: 0.2 })}>↺ Reset pose</button>
            <button className="tree-item section-chip" onClick={() => setPose({ joints: { ...JSON.parse(JSON.stringify(REST_JOINTS)), shoulderL: [0, 0.16, -1.1], shoulderR: [0, 0.16, -1.1], elbowL: [0.5], elbowR: [0.5], kneeL: [0], kneeR: [0] }, grip: 0.55 })}>✦ Hero pose</button>
          </div>
          <label className="refine-toggle"><input type="checkbox" checked={showHud} onChange={(e) => setShowHud(e.target.checked)} /> HUD overlay in viewport</label>
          {showHud && <div className="hud-readout" aria-live="off">
            <div className="hud-title">KESTREL · HUD</div>
            <div className="hud-row"><span>Reactor</span><b>{Math.round(power * 100)}%</b><span className="hud-bar"><i style={{ width: `${Math.round(power * 100)}%` }} /></span></div>
            <div className="hud-row"><span>Output</span><b>{(power * 8.4).toFixed(1)} GJ/s</b></div>
            <div className="hud-row"><span>Flight</span><b>{flightMode && suitSystems.flight ? 'AIRBORNE' : 'GROUNDED'}</b></div>
            <div className="hud-row"><span>Systems</span><b>{SUIT_SYSTEMS.filter((s) => suitSystems[s.id]).length}/3 online</b></div>
            <div className="hud-row"><span>Pose</span><b>{pose.grip > 0.5 ? 'Grip closed' : pose.grip < 0.05 ? 'Grip open' : 'Grip relaxed'}</b></div>
            <div className="hud-row"><span>Selected</span><b>{kestrelSelected || '—'}</b></div>
          </div>}
        </>}
        <button className={selected === '' ? 'tree-item active' : 'tree-item'} onClick={() => setSelected('')}>▣ Assembly root</button>
        {parts.map((part: any) => (
          <div key={part.id} className="tree-row">
            <button className={selected === part.id ? 'tree-item active' : 'tree-item'} onClick={() => setSelected(part.id)}>◈ {part.name}</button>
            <button className="mini-btn" aria-label={`${isVisible(part.id) ? 'Hide' : 'Show'} ${part.name}`} title={`${isVisible(part.id) ? 'Hide' : 'Show'} part`} onClick={() => toggleHidden(part.id)}>{hiddenIds.has(part.id) ? '🙈' : '👁'}</button>
            <button className={isolatedId === part.id ? 'mini-btn active' : 'mini-btn'} aria-label={`Isolate ${part.name}`} title={isolatedId === part.id ? 'Show all parts' : 'Isolate part'} onClick={() => toggleIsolate(part.id)}>◎</button>
          </div>
        ))}
        {(hiddenIds.size > 0 || isolatedId || isolatedSection) && <button className="secondary small" onClick={showAll}>Show all parts</button>}
      </aside>
      <section className="viewport" aria-label="Interactive 3D assembly test bench">
        <div className="performance-readout" aria-live="off">
          {!frameStats || frameStats.fps === null
            ? 'FPS: measuring…'
            : `FPS: ${frameStats.fps.toFixed(1)} · P95: ${frameStats.p95FrameTimeMs?.toFixed(1) ?? '—'} ms`}
        </div>
        {showHud && showSuitMesh && <div className="viewport-hud" aria-hidden="true">
          <div className="vh-title">KESTREL EXOSUIT</div>
          <div className="vh-row"><span>REACTOR</span><b>{Math.round(power * 100)}%</b></div>
          <div className="vh-bar"><i style={{ width: `${Math.round(power * 100)}%` }} /></div>
          <div className="vh-row"><span>OUTPUT</span><b>{(power * 8.4).toFixed(1)} GJ/s</b></div>
          <div className="vh-row"><span>FLIGHT</span><b className={flightMode && suitSystems.flight ? 'vh-on' : ''}>{flightMode && suitSystems.flight ? 'AIRBORNE' : 'GROUNDED'}</b></div>
          <div className="vh-row"><span>SYSTEMS</span><b>{SUIT_SYSTEMS.filter((s) => suitSystems[s.id]).length}/3</b></div>
          <div className="vh-corner tl" /><div className="vh-corner tr" /><div className="vh-corner bl" /><div className="vh-corner br" />
        </div>}
        <Canvas gl={(canvas: any) => { const r = createClippingRenderer(canvas); r.domElement; glRef.current = r; return r; }} camera={{ position: [2.35, 1.35, 4.85], fov: 40 }} onPointerMissed={() => setSelected('')} onCreated={(state) => { glRef.current = state.gl; }}>
          <SceneRig gestureRef={gestureSceneRef} />
          <FrameStats onSample={setFrameStats} />
          <CameraRig autoRotate={autoRotate} viewRequest={viewRequest} focusRequest={focusRequest} />
          <OrbitControlsView />
          <ambientLight intensity={1.5} />
          <directionalLight position={[4, 5, 5]} intensity={2} />
          <gridHelper args={[8, 16, '#2b6ea8', '#173d63']} position={[0, 0.001, 0]} />
          {measurePoints.length === 2 && (
            <line>
              <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[new Float32Array([...measurePoints[0], ...measurePoints[1]]), 3]} />
              </bufferGeometry>
              <lineBasicMaterial color="#ffb347" transparent opacity={0.95} />
            </line>
          )}
          {measurePoints.map((pt, i) => (
            <mesh key={`mp-${i}`} position={pt}>
              <sphereGeometry args={[0.06, 16, 16]} />
              <meshBasicMaterial color="#ffb347" />
            </mesh>
          ))}
          {showSuitMesh
            ? <KestrelView explode={exploded ? sequence : 0} selected={kestrelSelected} flightMode={flightMode && suitSystems.flight} pose={pose} power={power}
                onSelect={(partId: string) => { setKestrelSelected(partId); setStatus(`Kestrel part ${partId} selected — ${KESTREL_PART_COUNT} parts in the suit. Use Explode to pull it apart.`); }} />
            : visibleParts.map((part: any) => {
            const size = part.attributes.legacySize as [number, number, number];
            const position = explodedPositions.get(part.id) ?? part.transform.translation;
            const material = materialsById.get(part.materialRefs?.[0]);
            const shape = part.attributes.shape ?? 'frustum';
            const isHolo = false;
            const isSel = selected === part.id;
            const inSoloSection = false;
            const geometry = shape === 'box' || shape === 'plate'
              ? <boxGeometry args={[size[0], size[1], size[2]]} />
              : shape === 'sphere'
                ? <sphereGeometry args={[size[0] / 2, 24, 16]} />
                : shape === 'hole' || shape === 'slot'
                  ? <cylinderGeometry args={[size[0] / 2, size[2] / 2, size[1], 24, 1, true]} />
                  : <cylinderGeometry args={[size[0] / 2, size[2] / 2, size[1], 32]} />;
            const onPart = (event: any) => {
              event.stopPropagation();
              if (measureOn && event.point) { handleMeasurePoint(event.point as THREE.Vector3); return; }
              setSelected(part.id);
            };
            const onPartDouble = (event: any) => { event.stopPropagation(); };
            const children = geometry;
            if (shape === 'hole' || shape === 'slot') {
              return <mesh key={part.id} name={part.id} position={position as [number, number, number]}
                quaternion={part.transform.rotation as [number, number, number, number]}
                scale={part.transform.scale as [number, number, number]} onClick={onPart} onDoubleClick={onPartDouble}>
                {children}
                <meshBasicMaterial color={isSel ? '#ffce61' : '#ff5d5d'} transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
              </mesh>;
            }
            return <group key={part.id}>
              <mesh name={part.id} position={position as [number, number, number]}
                quaternion={part.transform.rotation as [number, number, number, number]}
                scale={part.transform.scale as [number, number, number]} onClick={onPart} onDoubleClick={onPartDouble}>
                {children}
                {isHolo
                  ? <meshStandardMaterial color={isSel ? '#ffb347' : (material?.baseColor ?? '#3b82c4')}
                      transparent opacity={isSel ? 1 : inSoloSection ? 0.98 : 0.88}
                      roughness={0.45} metalness={0.25}
                      emissive={isSel ? '#7a3c00' : '#0a2c4f'} emissiveIntensity={isSel ? 0.8 : 0.35} />
                  : <meshStandardMaterial color={isSel ? '#ffce61' : material?.baseColor ?? '#aab9c4'}
                      transparent opacity={part.name === 'body' ? 0.45 : 1} />}
              </mesh>
              {isHolo && isSel && <mesh position={position as [number, number, number]}
                quaternion={part.transform.rotation as [number, number, number, number]}
                scale={(part.transform.scale as [number, number, number]).map((v: number) => v * 1.04) as [number, number, number]}>
                {geometry}
                <meshBasicMaterial color="#ffb347" wireframe transparent opacity={0.55} depthWrite={false} />
              </mesh>}
            </group>;
          })}
          {showSuitMesh && !isolatedSection && <>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.72, 0.78, 64]} />
              <meshBasicMaterial color="#59c2ff" transparent opacity={0.55} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.92, 0.95, 64]} />
              <meshBasicMaterial color="#2b7fc4" transparent opacity={0.35} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.72, 64]} />
              <meshBasicMaterial color="#0a2e4d" transparent opacity={0.35} side={THREE.DoubleSide} />
            </mesh>
          </>}
          {importedAsset && <primitive object={importedAsset.root} />}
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
          <div className="inspector-box">
            <h3>Numeric inspector</h3>
            <label className="field-label">Name <input aria-label="Inspector name" value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} placeholder={selectedPart.name} /></label>
            <label className="field-label">Position (x,y,z) <input aria-label="Inspector position" value={inspectorPos} onChange={(e) => setInspectorPos(e.target.value)} placeholder={selectedPart.transform.translation.map((v: number) => v.toFixed(2)).join(',')} /></label>
            <label className="field-label">Size (x,y,z) <input aria-label="Inspector size" value={inspectorSize} onChange={(e) => setInspectorSize(e.target.value)} placeholder={(selectedPart.attributes.legacySize ?? []).join(',')} /></label>
            <div className="button-row">
              <button onClick={applyInspector}>Apply inspector</button>
              <button className="secondary" onClick={focusSelected}>Focus</button>
              <button className="secondary" onClick={duplicateSelectedPart}>Duplicate</button>
              <button className="secondary danger-btn" onClick={removeSelectedPart}>Remove</button>
            </div>
            <p className="muted">Exact values, applied as undoable scene commands. Blank fields keep current values.</p>
          </div>
          <div className="inspector-box">
            <h3>Add part (plate / shaft / hole / slot)</h3>
            <label className="field-label">Shape <select aria-label="Add shape" value={addShape} onChange={(e) => setAddShape(e.target.value)}>{['plate','shaft','hole','slot','box','cylinder'].map((sh) => <option key={sh} value={sh}>{sh}</option>)}</select></label>
            <label className="field-label">Name <input aria-label="Add name" value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="Mounting plate" /></label>
            <label className="field-label">Size (x,y,z) <input aria-label="Add size" value={addSize} onChange={(e) => setAddSize(e.target.value)} /></label>
            <label className="field-label">Position (x,y,z) <input aria-label="Add position" value={addPos} onChange={(e) => setAddPos(e.target.value)} /></label>
            <label className="field-label">Material <select aria-label="Add material" value={addMaterial} onChange={(e) => setAddMaterial(e.target.value)}>{Object.keys(MATERIALS).map((m) => <option key={m} value={m}>{m}</option>)}</select></label>
            {(addShape === 'hole' || addShape === 'slot') && <label className="field-label">Host part <select aria-label="Hole host" value={addHostId || selected} onChange={(e) => setAddHostId(e.target.value)}>{parts.filter((pt: any) => !['hole','slot'].includes(pt.attributes.shape ?? 'frustum')).map((pt: any) => <option key={pt.id} value={pt.id}>{pt.name}</option>)}</select></label>}
            <div className="button-row"><button onClick={addPrimitivePart}>Add part</button></div>
            <p className="muted">plate = thin box [w,t,d] · shaft = Y cylinder [d,h,d] · hole/slot = red marker inside its host (zero volume, not solid). All go through the allowlisted entity.add command.</p>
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
    <section className="rnd-tools">
      <div className="panel-heading"><div><h2>Viewport tools</h2><p>Camera presets frame the visible parts. Measure clicks land on part surfaces.</p></div><span className="panel-kicker">R&D REVIEW</span></div>
      <div className="panel-actions">
        {VIEWS.map((v: string) => <button key={v} className="secondary small" onClick={() => requestView(v)}>{v}</button>)}
        <button className="secondary small" onClick={focusSelected} disabled={!selectedPart}>Focus selected</button>
        <label className="refine-toggle"><input type="checkbox" checked={autoRotate} onChange={(e) => setAutoRotate(e.target.checked)} /> Auto-rotate</label>
        <button className="secondary small" onClick={takeScreenshot}>📷 Screenshot</button>
        <button className="secondary small" onClick={exportStl}>Export STL</button>
      </div>
      <div className="panel-actions">
        <label className="refine-toggle"><input type="checkbox" checked={measureOn} onChange={(e) => setMeasureOn(e.target.checked)} /> Measure mode</label>
        <button className="secondary small" onClick={() => setMeasurePoints([])}>Clear measure</button>
        {measurePoints.length === 1 && <span className="muted">Point A ({measurePoints[0].map((v) => v.toFixed(2)).join(', ')}) — click a second point.</span>}
        {measurePoints.length === 2 && <span className="muted">Distance <b>{distanceBetween(measurePoints[0], measurePoints[1]).toFixed(2)} {scene.units?.length}</b> · Δ ({deltaBetween(measurePoints[0], measurePoints[1]).map((v) => v.toFixed(2)).join(', ')})</span>}
      </div>
      {(exploded || explodedSection) && <div className="panel-actions">
        <span className="muted">Assembly sequence {Math.round(sequence * 100)}%</span>
        <button className="secondary small" onClick={() => { if (sequence >= 1) setSequence(0); setSeqPlaying((v) => !v); }}>{seqPlaying ? 'Pause' : '▶ Play'}</button>
        <button className="secondary small" onClick={() => { setSeqPlaying(false); setSequence(0); }}>Restart</button>
        <button className="secondary small" onClick={() => { setSeqPlaying(false); setSequence(Math.min(1, sequence + 1 / Math.max(1, parts.length))); }}>Step +</button>
        <input aria-label="Assembly sequence" type="range" min={0} max={1} step={0.01} value={sequence} onChange={(e) => { setSeqPlaying(false); setSequence(parseFloat(e.target.value)); }} style={{ width: 180 }} />
      </div>}
      <div className="panel-actions">
        <span className="muted">Preflight: <b>{sceneChecks.summary.ready ? 'ready ✓' : 'issues found'}</b> ({sceneChecks.summary.errors} error(s), {sceneChecks.summary.warnings} warning(s))</span>
        <button className="secondary small" onClick={() => setShowPreflight((v) => !v)}>{showPreflight ? 'Hide checks' : 'Show checks'}</button>
      </div>
      {showPreflight && (
        sceneChecks.issues.length === 0
          ? <p className="muted">No issues found.</p>
          : <ul className="log">{sceneChecks.issues.map((iss: any, i: number) => <li key={i}>{iss.level === 'error' ? '⛔' : '⚠️'} [{iss.code}] {iss.message}</li>)}</ul>
      )}
      <p className="muted">STEP-style sanity checks on the canonical scene: materials, thin features, provenance, interpenetration. Advisory only — not a manufacturing sign-off.</p>
    </section>
    <nav>
      <button onClick={() => { if (exploded) { setExploded(false); } else { setExplodedSection(''); setExploded(true); } }}>{exploded ? 'Assemble suit' : 'Explode whole suit'}</button>
      {explodedSection && <button onClick={() => setExplodedSection('')}>Assemble {SUIT_SECTIONS.find((s) => s.id === explodedSection)?.label ?? 'section'}</button>}
      <select aria-label="Select part" value={selected} onChange={(event) => setSelected(event.target.value)}>
        <option value="">Select part</option>
        {parts.map((part: any) => <option key={part.id} value={part.id}>{part.name}</option>)}
      </select>
      <button disabled={!selected} onClick={moveSelected}>Move selected</button>
      <button disabled={history.length < 2} onClick={undoScene}>Undo</button>
      <button disabled={!future.length} onClick={redoScene}>Redo</button>
      <button onClick={loadDraft}>Load local draft</button>
      <button className={gestureStatus === 'active' ? 'gesture-active' : ''} onClick={toggleGestures} disabled={gestureStatus === 'starting'} aria-pressed={gestureStatus === 'active'}>
        {gestureStatus === 'active' ? '● Camera ON — stop gestures' : gestureStatus === 'starting' ? 'Starting camera…' : gestureStatus === 'error' ? 'Retry camera gestures' : 'Enable camera gestures'}
      </button>
    </nav>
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
        <button onClick={generateLocalAIDraft} disabled={!aiPrompt.trim() || aiBusy || gestureStatus === 'active' || gestureStatus === 'starting'}>{aiBusy ? 'Generating locally…' : refineCurrent ? 'Generate revision' : 'Generate concept'}</button>
        <span className="muted">Type your design brief. Local speech-to-text is a later integration; no browser cloud transcription is used.</span>
      </div>
      {aiPreview && <div className="ai-preview">
        <strong>Draft ready for review · {aiPreview.entities.filter((entity: any) => entity.kind === 'part').length} parts</strong>
        <p>{aiPreview.name}</p>
        {aiPreviewDiff && <div className="ai-preview-diff" role="status" aria-live="polite" aria-label="AI scene change summary">
          <strong>Change review</strong>
          <p>{summarizeSceneDiff(aiPreviewDiff)}</p>
          <ul>
            {aiPreviewDiff.collections.entities.added.map((entity: any) => <li key={`added-${entity.id}`}>Added: {entity.name} ({entity.id})</li>)}
            {aiPreviewDiff.collections.entities.changed.map((entry: any) => <li key={`changed-${entry.id}`}>Changed: {entry.after.name} — {entry.fields.join(', ')}</li>)}
            {aiPreviewDiff.collections.entities.removed.map((entity: any) => <li key={`removed-${entity.id}`}>Removed: {entity.name} ({entity.id})</li>)}
          </ul>
          <p className="muted">Review this semantic change list before accepting. CAD topology, fit and tolerances are not validated.</p>
        </div>}
        <ul>{aiWarnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
        <div className="panel-actions"><button onClick={acceptAIDraft}>Accept draft</button><button className="secondary" onClick={rejectAIDraft}>Discard draft</button></div>
      </div>}
      <p className="muted">The local service must be running at 127.0.0.1:8000 and Ollama at 127.0.0.1:11434. AI output is illustrative, schema-checked and never engineering-certified.</p>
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
          <input id="asset-known-longest-extent" type="number" min="0.01" max="100000" step="any" value={assetKnownLongestExtentMm} onChange={(event) => setAssetKnownLongestExtentMm(event.target.value)} placeholder="Measure the largest displayed bound" />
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
          {importedMeshRows.slice(0, 500).map(row => <div className="asset-tree-row" key={row.path}>
            <div><b>{row.name}</b><small>Path {row.path} · {row.triangles.toLocaleString()} triangles</small></div>
            <div>
              <button className="secondary" onClick={() => selectImportedNode(row.path)}>{selectedAssetNodePath === row.path ? 'Selected' : 'Edit'}</button>
              <button className="secondary" onClick={() => setImportedNodeVisibility(row.path, !row.visible)}>{row.visible ? 'Hide' : 'Show'}</button>
              <button className="secondary" onClick={() => isolateImportedNode(row.path)}>Isolate</button>
            </div>
          </div>)}
          {importedMeshRows.length > 500 ? <p className="muted">Showing the first 500 mesh nodes. The complete model remains loaded; visibility overrides can target up to 5,000 nodes.</p> : null}
        </div>
        {selectedAssetNodePath && <div className="section-controls" data-testid="imported-node-transform-editor">
          <strong>Transform · {importedMeshRows.find(row => row.path === selectedAssetNodePath)?.name ?? selectedAssetNodePath}</strong>
          <p className="muted">Values are source-local coordinates. Rotation is in degrees; scale must remain positive. These edits affect the imported preview, not the canonical engineering scene.</p>
          <div className="metric-grid">
            {(['position', 'rotationDeg', 'scale'] as const).map((field) => <div key={field}>
              <b>{field === 'position' ? 'Position' : field === 'rotationDeg' ? 'Rotation (deg)' : 'Scale'}</b>
              {(['X', 'Y', 'Z'] as const).map((axis, index) => <label key={axis}>{axis}
                <input aria-label={`${field === 'position' ? 'Position' : field === 'rotationDeg' ? 'Rotation' : 'Scale'} ${axis}`} type="number" step="0.01" value={assetTransformDraft[field][index]} onChange={event => updateAssetTransformDraft(field, index, event.target.value)} />
              </label>)}
            </div>)}
          </div>
          <div className="panel-actions">
            <button onClick={applySelectedImportedTransform}>Apply transform</button>
            <button className="secondary" onClick={resetSelectedImportedTransform}>Reset selected transform</button>
            <button className="secondary" onClick={undoImportedNodeEdit} disabled={!assetNodeHistory.length}>Undo node edit</button>
            <button className="secondary" onClick={redoImportedNodeEdit} disabled={!assetNodeFuture.length}>Redo node edit</button>
          </div>
        </div>}
        <div className="panel-actions"><button onClick={exportImportedBom}>Export draft BOM (CSV)</button><button className="secondary" onClick={() => { disposeImportedAsset(importedAsset.root); setImportedAsset(null); assetNodeBaseStateRef.current = null; setAssetNodeOverrides([]); setAssetNodeHistory([]); setAssetNodeFuture([]); setSelectedAssetNodePath(''); setAssetKnownLongestExtentMm(''); setSectionEnabled(false); setSectionOffset(0); setAssetStatus('Imported model removed from the viewport.'); }}>Remove model</button></div>
      </> : <p className="muted">No external asset loaded. The pen assembly remains available as the starter scene.</p>}
      <p role="status">{assetStatus}</p>
    </section>
    <section className="project-panel">
      <div className="panel-heading"><div><h2>Scene project files</h2><p>Save a scene-only JSON file or a portable ZIP containing the committed scene, original imported mesh, SHA-256 verification and component visibility and transform overrides.</p></div><span className="panel-kicker">LOCAL FILES</span></div>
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
