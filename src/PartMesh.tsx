import { useMemo } from 'react';
import * as THREE from 'three';

// Renderer for the repo's own part-model scenes (src/vehicles.mjs):
// each part is a box/cylinder sized from its `size`, placed at its
// `position` with its `rotation`, drawn as a faint solid surface with
// bright edge outlines — the CAD wireframe look vehicles.mjs expects
// ("Parts carry wireframe: true ... see PartMesh in src/main.tsx").
const CYL_SEGMENTS = 24;

function boxGeometry(size: number[]) {
  return new THREE.BoxGeometry(size[0], size[1], size[2]);
}
function cylinderGeometry(size: number[]) {
  // vehicles.mjs wheels/struts: cylinder axis along Y, diameter size[0],
  // length size[1], size[2] repeats the diameter. Rotate Z by 90deg in
  // the part's own rotation to lay the axle across X (see wheel()).
  return new THREE.CylinderGeometry(size[0] / 2, size[0] / 2, size[1], CYL_SEGMENTS);
}

export function PartMesh({ part, selected, onPick, explodeOffset }: {
  part: any; selected?: boolean; onPick?: (id: string) => void; explodeOffset?: [number, number, number];
}) {
  const isCylinder = part.shape === 'cylinder';
  const geo = useMemo(
    () => (isCylinder ? cylinderGeometry(part.size) : boxGeometry(part.size)),
    [isCylinder, part.size],
  );
  const edges = useMemo(() => new THREE.EdgesGeometry(geo, isCylinder ? 18 : 25), [geo, isCylinder]);
  const fillColor = selected ? '#ff9d2e' : part.color;
  const edgeColor = selected ? '#ffd98a' : part.color;
  const fillOpacity = selected ? 0.42 : part.emissive ? 0.5 : 0.22;
  const position: [number, number, number] = explodeOffset
    ? [part.position[0] + explodeOffset[0], part.position[1] + explodeOffset[1], part.position[2] + explodeOffset[2]]
    : part.position;
  return (
    <group position={position} rotation={part.rotation ?? [0, 0, 0]} scale={part.scale ?? [1, 1, 1]}>
      <mesh name={part.id} geometry={geo}
        onClick={(e: any) => { e.stopPropagation(); onPick?.(part.id); }}>
        <meshStandardMaterial color={fillColor} transparent opacity={fillOpacity}
          metalness={part.metalness ?? 0.35} roughness={part.roughness ?? 0.6}
          emissive={part.emissive ? part.color : '#000000'} emissiveIntensity={part.emissive ? 0.7 : 0}
          depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color={edgeColor} transparent opacity={selected ? 1 : 0.95} />
      </lineSegments>
    </group>
  );
}

// A whole vehicles.mjs scene: every part as faint surface + bright edges.
// Explode spreads parts outward from the scene centre (bbox centre).
export function VehicleScene({ parts, explode = 0, selected = '', onPick }: {
  parts: any[]; explode?: number; selected?: string; onPick?: (id: string) => void;
}) {
  const center = useMemo(() => {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of parts) for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p.position[i] - p.size[i] / 2);
      max[i] = Math.max(max[i], p.position[i] + p.size[i] / 2);
    }
    return [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2] as [number, number, number];
  }, [parts]);
  const e = Math.max(0, Math.min(1, explode));
  return (
    <group>
      {parts.map((p: any) => {
        const off: [number, number, number] = e > 0
          ? [(p.position[0] - center[0]) * e * 0.45, (p.position[1] - center[1]) * e * 0.45, (p.position[2] - center[2]) * e * 0.45]
          : [0, 0, 0];
        return <PartMesh key={p.id} part={p} selected={selected === p.id} onPick={onPick} explodeOffset={off} />;
      })}
    </group>
  );
}
