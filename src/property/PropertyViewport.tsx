import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { DoubleSide, Shape, ShapeGeometry } from 'three';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildPropertyRenderData } from '../domain/property/buildPropertyRenderData.mjs';
import { buildPropertyNavigationGraph } from '../domain/property/navigationGraph.mjs';
import { createReferenceApartment } from '../domain/property/referenceApartment.mjs';
import { stepFirstPersonController } from '../domain/property/firstPersonController.mjs';

type PropertyViewportProps = {
  walkMode: boolean;
  openDoorIds?: string[];
  onDoorToggle?: (openingId: string) => void;
  onRoomChange?: (roomId: string) => void;
  onInspectElement?: (elementId: string) => void;
  selectedElementId?: string;
  layers?: { furniture?: boolean; dimensions?: boolean; roomLabels?: boolean; navigationGraph?: boolean; evidence?: boolean };
  visualMode?: 'realistic' | 'blueprint' | 'clay' | 'seeThrough';
  sunLight?: { position: [number, number, number]; intensity: number; color: string } | null;
  tourRoomId?: string;
  tourRequestId?: number;
  property?: any;
  scanAsset?: any | null;
};

type PropertySceneProps = PropertyViewportProps & { property: any };

const referenceProperty = createReferenceApartment();

function roomCentre(room: any): [number, number] {
  const points = room?.boundary?.points ?? [];
  if (!points.length) return [0, 0];
  return [
    points.reduce((s: number, p: number[]) => s + p[0], 0) / points.length,
    points.reduce((s: number, p: number[]) => s + p[1], 0) / points.length,
  ];
}

function roomBounds(room: any): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const points = (room.boundary?.points ?? []) as number[][];
  const xs = points.map((p) => p[0]); const zs = points.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/** Small canvas-text sprite used for room labels, dimensions and evidence dots. */
function TextSprite({ text, position, color = '#ffd98a', scale = 0.9 }: { text: string; position: [number, number, number]; color?: string; scale?: number }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.font = '600 52px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const width = Math.min(512, ctx.measureText(text).width + 48);
    ctx.fillStyle = 'rgba(10,14,20,0.82)';
    ctx.beginPath(); ctx.roundRect((512 - width) / 2, 20, width, 88, 18); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 66);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    return tex;
  }, [text, color]);
  useEffect(() => () => { texture.dispose(); }, [texture]);
  return (
    <sprite position={position} scale={[2.4 * scale, 0.6 * scale, 1]}>
      <spriteMaterial map={texture} transparent depthWrite={false} />
    </sprite>
  );
}

function LineSegments({ points, color = '#ffc266', opacity = 0.95 }: { points: [number, number, number][]; color?: string; opacity?: number }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points.flat()), 3));
    return g;
  }, [points]);
  useEffect(() => () => { geometry.dispose(); }, [geometry]);
  return (
    <lineSegments geometry={geometry}>
      <lineBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} />
    </lineSegments>
  );
}

function Surface({ surface, color, onClick, selected, transparent, opacity }: {
  surface: any; color: string; onClick?: () => void; selected?: boolean; transparent?: boolean; opacity?: number;
}) {
  const geometry = useMemo(() => {
    const points = surface.points as number[][];
    const shape = new Shape();
    shape.moveTo(points[0][0], points[0][2]);
    for (const point of points.slice(1)) shape.lineTo(point[0], point[2]);
    shape.closePath();
    return new ShapeGeometry(shape);
  }, [surface.points]);
  return (
    <mesh geometry={geometry} position={[0, surface.points[0][1], 0]} rotation={[Math.PI / 2, 0, 0]}
      onClick={onClick ? (event: any) => { event.stopPropagation(); onClick(); } : undefined}>
      <meshStandardMaterial color={selected ? '#ffb347' : color} side={DoubleSide} roughness={0.88}
        transparent={transparent ?? selected} opacity={opacity ?? (selected ? 0.75 : 1)} depthWrite={!selected} />
    </mesh>
  );
}

function layerOn(layers: any, id: string, fallback: boolean): boolean {
  const v = layers?.[id];
  if (v == null) return fallback;
  if (typeof v === 'boolean') return v;
  return Boolean(v.enabled);
}

function PropertyScene({ walkMode, openDoorIds = [], onDoorToggle, onRoomChange, onInspectElement, selectedElementId, layers, visualMode = 'realistic', sunLight = null, tourRoomId, tourRequestId, property }: PropertySceneProps) {
  const data = useMemo(() => buildPropertyRenderData(property), [property]);
  const materials = useMemo(() => new Map(data.materials.map((material: any) => [material.id, material])), [data]);
  const lastRoom = useRef('');

  const showFurniture = layerOn(layers, 'furniture', true);
  const showDimensions = layerOn(layers, 'dimensions', false);
  const showRoomLabels = layerOn(layers, 'roomLabels', true);
  const showNavGraph = layerOn(layers, 'navigationGraph', false);
  const showEvidence = layerOn(layers, 'evidence', false);

  const navLines = useMemo(() => {
    if (!showNavGraph) return [] as [number, number, number][];
    try {
      const graph = buildPropertyNavigationGraph(property);
      const byId = new Map((property.rooms ?? []).map((r: any) => [r.id, r]));
      const pts: [number, number, number][] = [];
      for (const e of graph.edges) {
        const a = byId.get(e.from); const b = byId.get(e.to);
        if (!a || !b) continue;
        const [ax, az] = roomCentre(a); const [bx, bz] = roomCentre(b);
        const ya = ((a as any).floorElevation ?? 0) + 0.35; const yb = ((b as any).floorElevation ?? 0) + 0.35;
        pts.push([ax, ya, az], [bx, yb, bz]);
      }
      return pts;
    } catch { return [] as [number, number, number][]; }
  }, [property, showNavGraph]);

  const evidenceMarkers = useMemo(() => {
    if (!showEvidence) return [] as { position: [number, number, number]; label: string; color: string }[];
    const out: any[] = [];
    const colorFor = (s: string) => s === 'measured' ? '#7dff8a' : s === 'observed' || s === 'inferred' ? '#ffc266' : '#ff8a8a';
    for (const wall of property.walls ?? []) {
      const dx = wall.end[0] - wall.start[0]; const dz = wall.end[1] - wall.start[1];
      const len = Math.hypot(dx, dz) || 1;
      for (const op of wall.openings ?? []) {
        const st = op.evidence?.status ?? op.provenance?.status;
        if (!st) continue;
        const mid = (op.offset ?? 0) + (op.width ?? 0) / 2;
        out.push({ position: [wall.start[0] + (dx / len) * mid, 1.2, wall.start[1] + (dz / len) * mid] as [number, number, number], label: `${op.id}: ${st}`, color: colorFor(st) });
      }
    }
    // Include file-evidence items attached to the evidence layer data, placed at the entry room.
    const items = (layers as any)?.evidence?.data;
    if (Array.isArray(items)) {
      const entry = (property.rooms ?? []).find((r: any) => r.id === property.entryRoomId) ?? property.rooms?.[0];
      if (entry) {
        const [cx, cz] = roomCentre(entry);
        items.forEach((item: any, i: number) => {
          out.push({ position: [cx + (i % 5) * 0.3 - 0.6, 1.9, cz + 0.4] as [number, number, number], label: String(item.name ?? item.role ?? 'evidence').slice(0, 28), color: '#7dc4ff' });
        });
      }
    }
    return out;
  }, [property, showEvidence, layers]);

  const modeFloor = (base: string) => visualMode === 'blueprint' ? '#1d4e79' : visualMode === 'clay' ? '#c9bda6' : base;
  const modePanel = (panel: any, base: string, selected: boolean) => {
    if (selected) return '#ffb347';
    if (visualMode === 'blueprint') return panel.kind === 'window' ? '#9fd8ff' : panel.kind === 'door' ? '#2f6fae' : '#3a7cae';
    if (visualMode === 'clay') return '#cbb89f';
    return base;
  };

  useFrame(() => {
    // Room labels are updated by the controller only while walking.
  });

  return (
    <>
      <ambientLight intensity={sunLight ? 0.55 + sunLight.intensity * 0.7 : 1.25} />
      <hemisphereLight args={['#d9efff', '#625b52', 0.7]} />
      {sunLight
        ? <directionalLight position={sunLight.position} intensity={0.15 + sunLight.intensity * 2.6} color={sunLight.color} castShadow />
        : <directionalLight position={[4, 9, 6]} intensity={2.1} castShadow />}
      {data.floors.map((surface: any) => {
        const material: any = materials.get(surface.materialId);
        const isTour = tourRoomId != null && tourRoomId !== '' && surface.semanticId === tourRoomId;
        const selected = selectedElementId === surface.semanticId || isTour;
        return <Surface key={surface.id} surface={surface} color={modeFloor(material?.baseColor ?? '#a9a39a')}
          selected={selected}
          transparent={visualMode === 'blueprint' ? true : undefined} opacity={visualMode === 'blueprint' ? 0.9 : undefined}
          onClick={onInspectElement ? () => onInspectElement(surface.semanticId) : undefined} />;
      })}
      {(walkMode ? data.ceilings : []).map((surface: any) => {
        const material: any = materials.get(surface.materialId);
        return <Surface key={surface.id} surface={surface} color={visualMode === 'clay' ? '#d6c9b0' : visualMode === 'blueprint' ? '#2a5d8a' : material?.baseColor ?? '#e7e1d7'} />;
      })}
      {data.panels.map((panel: any) => {
        const material: any = materials.get(panel.materialId);
        const isWindow = panel.kind === 'window';
        const isDoor = panel.kind === 'door';
        const inspectId = panel.openingId ?? panel.semanticId;
        const selected = selectedElementId != null && (inspectId === selectedElementId || panel.semanticId === selectedElementId);
        const seeThrough = visualMode === 'seeThrough' && panel.kind === 'wall' && !selected;
        return (
          <mesh key={panel.id} position={panel.position} rotation={[0, panel.rotationY, 0]} castShadow receiveShadow
            onClick={(event: any) => {
              event.stopPropagation();
              if (isDoor && panel.openingId) onDoorToggle?.(panel.openingId);
              if (onInspectElement) onInspectElement(inspectId);
            }}>
            <boxGeometry args={panel.size} />
            <meshStandardMaterial
              color={modePanel(panel, isDoor ? '#795b43' : material?.baseColor ?? (isWindow ? '#80b9cf' : '#e7e1d7'), selected)}
              roughness={visualMode === 'clay' ? 1 : isWindow ? 0.12 : material?.roughness ?? 0.85}
              metalness={visualMode === 'blueprint' || visualMode === 'clay' ? 0 : material?.metalness ?? 0}
              transparent={isWindow || selected || seeThrough}
              opacity={selected ? 0.55 : seeThrough ? 0.16 : isWindow ? 0.42 : 1}
              side={DoubleSide}
              depthWrite={!selected && !seeThrough}
            />
          </mesh>
        );
      })}
      {(data.stairSteps ?? []).map((step: any) => {
        const material: any = materials.get('oak-floor');
        return (
          <mesh key={step.id} position={step.position} rotation={[0, step.rotationY, 0]} castShadow receiveShadow>
            <boxGeometry args={step.size} />
            <meshStandardMaterial color={visualMode === 'blueprint' ? '#3a7cae' : visualMode === 'clay' ? '#c9bda6' : material?.baseColor ?? '#b88755'} roughness={material?.roughness ?? 0.78} transparent={visualMode === 'seeThrough'} opacity={visualMode === 'seeThrough' ? 0.55 : 1} />
          </mesh>
        );
      })}
      {showFurniture && data.furniture.map((item: any) => (
        <mesh key={item.id} position={item.position} castShadow receiveShadow
          onClick={onInspectElement ? (event: any) => { event.stopPropagation(); onInspectElement(item.id); } : undefined}>
          <boxGeometry args={item.size} />
          <meshStandardMaterial color={selectedElementId === item.id ? '#ffb347' : visualMode === 'blueprint' ? '#6fb1d9' : visualMode === 'clay' ? '#c4b49a' : item.materialColor ?? '#9b8874'} roughness={0.82} transparent={selectedElementId === item.id} opacity={selectedElementId === item.id ? 0.6 : 1} />
        </mesh>
      ))}
      {showDimensions && (property.rooms ?? []).map((room: any) => {
        const b = roomBounds(room);
        const y = (room.floorElevation ?? 0) + 0.06;
        const pts: [number, number, number][] = [
          [b.minX, y, b.minZ], [b.maxX, y, b.minZ], [b.maxX, y, b.minZ], [b.maxX, y, b.maxZ],
          [b.maxX, y, b.maxZ], [b.minX, y, b.maxZ], [b.minX, y, b.maxZ], [b.minX, y, b.minZ],
        ];
        const w = (b.maxX - b.minX).toFixed(2); const d = (b.maxZ - b.minZ).toFixed(2);
        const [cx, cz] = roomCentre(room);
        return <group key={`dim-${room.id}`}>
          <LineSegments points={pts} color="#ffc266" />
          <TextSprite text={`${w} × ${d} m`} position={[cx, (room.floorElevation ?? 0) + 0.85, cz]} color="#ffc266" scale={0.62} />
        </group>;
      })}
      {showRoomLabels && (property.rooms ?? []).map((room: any) => {
        const [cx, cz] = roomCentre(room);
        const y = (room.floorElevation ?? 0) + (room.ceilingHeight ?? 2.8) + 0.55;
        return <TextSprite key={`label-${room.id}`} text={room.name ?? room.id} position={[cx, y, cz]} color={tourRoomId === room.id ? '#ffb347' : '#ffd98a'} scale={0.85} />;
      })}
      {showNavGraph && <>
        <LineSegments points={navLines} color="#7dc4ff" />
        {(property.rooms ?? []).map((room: any) => {
          const [cx, cz] = roomCentre(room);
          return <mesh key={`nav-${room.id}`} position={[cx, (room.floorElevation ?? 0) + 0.35, cz]}>
            <sphereGeometry args={[0.13, 16, 12]} />
            <meshBasicMaterial color="#7dc4ff" />
          </mesh>;
        })}
      </>}
      {showEvidence && evidenceMarkers.map((m, i) => (
        <group key={`ev-${i}`}>
          <mesh position={m.position}>
            <sphereGeometry args={[0.11, 16, 12]} />
            <meshBasicMaterial color={m.color} />
          </mesh>
          <TextSprite text={m.label} position={[m.position[0], m.position[1] + 0.42, m.position[2]]} color={m.color} scale={0.5} />
        </group>
      ))}
      <PropertyCamera walkMode={walkMode} onRoomChange={onRoomChange} tourRoomId={tourRoomId} tourRequestId={tourRequestId} property={property} />
    </>
  );
}

function ScanOrbitControls() {
  const { camera, gl } = useThree();
  const controls = useMemo(() => new OrbitControls(camera, gl.domElement), [camera, gl]);
  useEffect(() => {
    camera.position.set(4, 3, 5);
    controls.target.set(0, 0, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.8;
    controls.maxDistance = 30;
    controls.update();
    return () => controls.dispose();
  }, [camera, controls]);
  useFrame(() => controls.update());
  return null;
}

function PropertyCamera({ walkMode, onRoomChange, tourRoomId, tourRequestId, property }: PropertySceneProps) {
  const { camera, gl } = useThree();
  const state = useRef({ position: [2, 2] as [number, number], yaw: 0, pitch: 0, floorElevation: undefined as number | undefined });
  const keys = useRef(new Set<string>());
  const look = useRef({ yaw: 0, pitch: 0 });
  const lastRoomId = useRef('');
  const entryRoom = property.rooms?.find((room: any) => room.id === property.entryRoomId) ?? property.rooms?.[0];
  const entryPoints = entryRoom?.boundary?.points ?? [];
  const startX = entryPoints.length ? entryPoints.reduce((sum: number, point: number[]) => sum + point[0], 0) / entryPoints.length : 2;
  const startZ = entryPoints.length ? entryPoints.reduce((sum: number, point: number[]) => sum + point[1], 0) / entryPoints.length : 2;

  useEffect(() => {
    if (walkMode) {
      const start: [number, number] = [startX, startZ];
      const entryElevation = Number.isFinite(entryRoom?.floorElevation) ? entryRoom.floorElevation : 0;
      state.current = { position: start, yaw: 0, pitch: 0, floorElevation: entryElevation };
      camera.position.set(startX, entryElevation + 1.62, startZ);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(0, 0, 0, 'YXZ');
    } else {
      camera.position.set(4.5, 8.5, 11);
      camera.lookAt(4, 0.8, 3.5);
    }
  }, [walkMode, camera, startX, startZ]);

  // Guided tour: centre the orbit camera on the stop each time Next/Previous fires.
  const seenTourRequest = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (walkMode || tourRequestId == null || tourRequestId === seenTourRequest.current || !tourRoomId) return;
    seenTourRequest.current = tourRequestId;
    const room = (property.rooms ?? []).find((r: any) => r.id === tourRoomId);
    if (!room) return;
    const [cx, cz] = roomCentre(room);
    const y = room.floorElevation ?? 0;
    camera.position.set(cx + 3.5, y + 4.2, cz + 5.5);
    camera.lookAt(cx, y + 0.8, cz);
  }, [tourRoomId, tourRequestId, walkMode, camera, property]);

  useEffect(() => {
    if (!walkMode) return;
    const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const onKeyDown = (event: KeyboardEvent) => {
      if (movementKeys.has(event.code)) {
        event.preventDefault();
        keys.current.add(event.code);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => keys.current.delete(event.code);
    const onBlur = () => keys.current.clear();
    let dragging = false;
    let previousX = 0;
    let previousY = 0;
    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      previousX = event.clientX;
      previousY = event.clientY;
      gl.domElement.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      look.current.yaw += (event.clientX - previousX) * 0.003;
      look.current.pitch -= (event.clientY - previousY) * 0.003;
      previousX = event.clientX;
      previousY = event.clientY;
    };
    const onPointerUp = () => { dragging = false; };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    gl.domElement.addEventListener('pointerdown', onPointerDown);
    gl.domElement.addEventListener('pointermove', onPointerMove);
    gl.domElement.addEventListener('pointerup', onPointerUp);
    gl.domElement.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      gl.domElement.removeEventListener('pointerdown', onPointerDown);
      gl.domElement.removeEventListener('pointermove', onPointerMove);
      gl.domElement.removeEventListener('pointerup', onPointerUp);
      gl.domElement.removeEventListener('pointercancel', onPointerUp);
      keys.current.clear();
    };
  }, [walkMode, gl]);

  useFrame((_, delta) => {
    if (!walkMode) return;
    const pressed = keys.current;
    const forward = Number(pressed.has('KeyW') || pressed.has('ArrowUp')) - Number(pressed.has('KeyS') || pressed.has('ArrowDown'));
    const strafe = Number(pressed.has('KeyD') || pressed.has('ArrowRight')) - Number(pressed.has('KeyA') || pressed.has('ArrowLeft'));
    const next = stepFirstPersonController(property, state.current, {
      forward,
      strafe,
      yawDelta: look.current.yaw,
      pitchDelta: look.current.pitch,
      deltaSeconds: Math.min(delta, 0.1)
    }, { walkSpeed: 2.1, radius: 0.22, cameraHeight: 1.62 });
    look.current = { yaw: 0, pitch: 0 };
    state.current = { position: [next.position[0], next.position[1]] as [number, number], yaw: next.yaw, pitch: next.pitch, floorElevation: next.floorElevation };
    camera.position.set(next.position[0], next.eyeHeight, next.position[1]);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(next.pitch, -next.yaw, 0, 'YXZ');
    if (next.roomId !== lastRoomId.current) {
      lastRoomId.current = next.roomId;
      onRoomChange?.(next.roomId);
    }
  });

  return null;
}

export function PropertyViewport({ walkMode, openDoorIds = [], onDoorToggle, onRoomChange, onInspectElement, selectedElementId, layers, visualMode, sunLight, tourRoomId, tourRequestId, property: sourceProperty, scanAsset }: PropertyViewportProps) {
  const property = useMemo(() => {
    const copy: any = structuredClone(sourceProperty ?? referenceProperty);
    for (const wall of copy.walls) {
      for (const opening of wall.openings ?? []) {
        if (opening.type === 'door' || opening.connectsRoomIds) opening.isOpen = openDoorIds.includes(opening.id);
      }
    }
    return copy;
  }, [sourceProperty, openDoorIds]);
  return (
    <Canvas camera={{ position: [4.5, 8.5, 11], fov: 58, near: 0.1, far: 100 }} shadows>
      <color attach="background" args={['#101d27']} />
      {scanAsset ? <>
        <ambientLight intensity={1.4} />
        <directionalLight position={[4, 7, 6]} intensity={2.2} castShadow />
        <gridHelper args={[12, 12, '#31546b', '#20394b']} position={[0, -1.65, 0]} />
        <primitive object={scanAsset} />
        <ScanOrbitControls />
      </> : <PropertyScene property={property} walkMode={walkMode} openDoorIds={openDoorIds} onDoorToggle={onDoorToggle} onRoomChange={onRoomChange} onInspectElement={onInspectElement} selectedElementId={selectedElementId} layers={layers} visualMode={visualMode} sunLight={sunLight} tourRoomId={tourRoomId} tourRequestId={tourRequestId} />}
    </Canvas>
  );
}
