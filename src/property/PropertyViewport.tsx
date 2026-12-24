import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { DoubleSide, Shape, ShapeGeometry } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildPropertyRenderData } from '../domain/property/buildPropertyRenderData.mjs';
import { createReferenceApartment } from '../domain/property/referenceApartment.mjs';
import { stepFirstPersonController } from '../domain/property/firstPersonController.mjs';

type PropertyViewportProps = {
  walkMode: boolean;
  openDoorIds?: string[];
  onDoorToggle?: (openingId: string) => void;
  onRoomChange?: (roomId: string) => void;
  property?: any;
  scanAsset?: any | null;
  scanRegistration?: { scaleMetersPerSourceUnit: number; position: [number, number, number]; rotationYRadians: number } | null;
  scanPosition?: [number, number, number];
  scanRotationY?: number;
};

type PropertySceneProps = PropertyViewportProps & { property: any; showCamera?: boolean };

const referenceProperty = createReferenceApartment();

function Surface({ surface, color }: { surface: any; color: string }) {
  const geometry = useMemo(() => {
    const points = surface.points as number[][];
    const shape = new Shape();
    shape.moveTo(points[0][0], points[0][2]);
    for (const point of points.slice(1)) shape.lineTo(point[0], point[2]);
    shape.closePath();
    return new ShapeGeometry(shape);
  }, [surface.points]);
  return (
    <mesh geometry={geometry} position={[0, surface.points[0][1], 0]} rotation={[Math.PI / 2, 0, 0]}>
      <meshStandardMaterial color={color} side={DoubleSide} roughness={0.88} />
    </mesh>
  );
}

function PropertyScene({ walkMode, openDoorIds = [], onDoorToggle, onRoomChange, property, showCamera = true }: PropertySceneProps) {
  const data = useMemo(() => buildPropertyRenderData(property), [property]);
  const materials = useMemo(() => new Map(data.materials.map((material: any) => [material.id, material])), [data]);
  const lastRoom = useRef('');

  useFrame(() => {
    // Room labels are updated by the controller only while walking.
  });

  return (
    <>
      <ambientLight intensity={1.25} />
      <hemisphereLight args={['#d9efff', '#625b52', 0.7]} />
      <directionalLight position={[4, 9, 6]} intensity={2.1} castShadow />
      {data.floors.map((surface: any) => {
        const material: any = materials.get(surface.materialId);
        return <Surface key={surface.id} surface={surface} color={material?.baseColor ?? '#a9a39a'} />;
      })}
      {(walkMode ? data.ceilings : []).map((surface: any) => {
        const material: any = materials.get(surface.materialId);
        return <Surface key={surface.id} surface={surface} color={material?.baseColor ?? '#e7e1d7'} />;
      })}
      {data.panels.map((panel: any) => {
        const material: any = materials.get(panel.materialId);
        const isWindow = panel.kind === 'window';
        const isDoor = panel.kind === 'door';
        return (
          <mesh key={panel.id} position={panel.position} rotation={[0, panel.rotationY, 0]} castShadow receiveShadow onClick={panel.kind === 'door' && panel.openingId ? (event) => { event.stopPropagation(); onDoorToggle?.(panel.openingId); } : undefined}>
            <boxGeometry args={panel.size} />
            <meshStandardMaterial
              color={isDoor ? '#795b43' : material?.baseColor ?? (isWindow ? '#80b9cf' : '#e7e1d7')}
              roughness={isWindow ? 0.12 : material?.roughness ?? 0.85}
              metalness={material?.metalness ?? 0}
              transparent={isWindow}
              opacity={isWindow ? 0.42 : 1}
              side={DoubleSide}
            />
          </mesh>
        );
      })}
      {data.furniture.map((item: any) => (
        <mesh key={item.id} position={item.position} castShadow receiveShadow>
          <boxGeometry args={item.size} />
          <meshStandardMaterial color={item.materialColor ?? '#9b8874'} roughness={0.82} />
        </mesh>
      ))}
      {showCamera ? <PropertyCamera walkMode={walkMode} onRoomChange={onRoomChange} property={property} /> : null}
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

function PropertyCamera({ walkMode, onRoomChange, property }: PropertySceneProps) {
  const { camera, gl } = useThree();
  const state = useRef({ position: [2, 2] as [number, number], yaw: 0, pitch: 0 });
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
      state.current = { position: start, yaw: 0, pitch: 0 };
      camera.position.set(startX, 1.62, startZ);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(0, 0, 0, 'YXZ');
    } else {
      camera.position.set(4.5, 8.5, 11);
      camera.lookAt(4, 0.8, 3.5);
    }
  }, [walkMode, camera, startX, startZ]);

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
    state.current = { position: [next.position[0], next.position[1]] as [number, number], yaw: next.yaw, pitch: next.pitch };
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

export function PropertyViewport({ walkMode, openDoorIds = [], onDoorToggle, onRoomChange, property: sourceProperty, scanAsset, scanRegistration }: PropertyViewportProps) {
  const property = useMemo(() => {
    const copy: any = structuredClone(sourceProperty ?? referenceProperty);
    for (const wall of copy.walls) {
      for (const opening of wall.openings ?? []) {
        if (opening.type === 'door' || opening.connectsRoomIds) opening.isOpen = openDoorIds.includes(opening.id);
      }
    }
    return copy;
  }, [sourceProperty, openDoorIds]);
  const calibratedScanObject = useMemo(() => {
    if (!scanAsset?.root || !scanRegistration) return null;
    const clone = scanAsset.root.clone(true);
    // Replace the viewport-only fit/centering transform with calibrated glTF-style metres.
    clone.position.set(0, 0, 0);
    clone.scale.setScalar(scanRegistration.scaleMetersPerSourceUnit);
    clone.updateMatrixWorld(true);
    return clone;
  }, [scanAsset, scanRegistration]);
  return (
    <Canvas camera={{ position: [4.5, 8.5, 11], fov: 58, near: 0.1, far: 100 }} shadows>
      <color attach="background" args={['#101d27']} />
      {scanAsset && calibratedScanObject && scanRegistration ? <>
        <PropertyScene property={property} walkMode={false} openDoorIds={openDoorIds} onDoorToggle={onDoorToggle} onRoomChange={onRoomChange} showCamera={false} />
        <group position={scanRegistration.position} rotation={[0, scanRegistration.rotationYRadians, 0]}>
          <primitive object={calibratedScanObject} />
        </group>
        <ScanOrbitControls />
      </> : scanAsset ? <>
        <ambientLight intensity={1.4} />
        <directionalLight position={[4, 7, 6]} intensity={2.2} castShadow />
        <gridHelper args={[12, 12, '#31546b', '#20394b']} position={[0, -1.65, 0]} />
        <primitive object={scanAsset.root ?? scanAsset} />
        <ScanOrbitControls />
      </> : <PropertyScene property={property} walkMode={walkMode} openDoorIds={openDoorIds} onDoorToggle={onDoorToggle} onRoomChange={onRoomChange} />}
    </Canvas>
  );
}
