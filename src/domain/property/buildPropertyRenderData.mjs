import { buildStairSteps, wallBaseElevation } from './multiFloor.mjs';

const EPSILON = 1e-8;

function addPanel(output, wall, startOffset, endOffset, bottom, top, kind = 'wall') {
  const width = endOffset - startOffset;
  const height = top - bottom;
  if (width <= EPSILON || height <= EPSILON) return;
  const dx = wall.end[0] - wall.start[0];
  const dz = wall.end[1] - wall.start[1];
  const length = Math.hypot(dx, dz);
  const midpoint = (startOffset + endOffset) / 2;
  output.push({
    id: kind === 'wall' ? `${wall.id}:panel:${output.length}` : `${wall.id}:${kind}:${output.length}`,
    semanticId: wall.id,
    kind,
    position: [
      wall.start[0] + (dx / length) * midpoint,
      (bottom + top) / 2,
      wall.start[1] + (dz / length) * midpoint
    ],
    size: [width, height, wall.thickness],
    rotationY: -Math.atan2(dz, dx),
    materialId: wall.materialId ?? 'interior-wall'
  });
}

/**
 * Convert semantic rooms/walls/furniture to renderer-neutral primitives.
 * The renderer can turn floors into triangulated polygon meshes and panels into boxes.
 * No source property data is mutated.
 */
export function buildPropertyRenderData(property, { includeCeilings = true, includeFurniture = true } = {}) {
  if (!property || !Array.isArray(property.rooms) || !Array.isArray(property.walls)) {
    throw new TypeError('property must contain rooms and walls');
  }
  const materialIds = new Set((property.materials ?? []).map((material) => material.id));
  const floors = [];
  const ceilings = [];
  for (const room of property.rooms) {
    const points = room.boundary?.points;
    if (!Array.isArray(points) || points.length < 3 || points.some((point) => !Array.isArray(point) || point.length !== 2 || !point.every(Number.isFinite))) {
      throw new TypeError(`room ${room.id} has an invalid floor polygon`);
    }
    const floorY = room.floorElevation ?? 0;
    floors.push({ id: `${room.id}:floor`, semanticId: room.id, kind: 'floor', points: points.map(([x, z]) => [x, floorY, z]), materialId: room.floorMaterialId ?? null });
    if (includeCeilings) {
      if (!Number.isFinite(room.ceilingHeight) || room.ceilingHeight <= 0) throw new RangeError(`room ${room.id} has an invalid ceilingHeight`);
      ceilings.push({ id: `${room.id}:ceiling`, semanticId: room.id, kind: 'ceiling', points: points.map(([x, z]) => [x, floorY + room.ceilingHeight, z]), materialId: room.ceilingMaterialId ?? 'interior-wall' });
    }
  }

  const panels = [];
  for (const wall of property.walls) {
    const dx = wall.end?.[0] - wall.start?.[0];
    const dz = wall.end?.[1] - wall.start?.[1];
    const length = Math.hypot(dx, dz);
    if (!Number.isFinite(length) || length <= EPSILON || !Number.isFinite(wall.height) || wall.height <= 0 || !Number.isFinite(wall.thickness) || wall.thickness <= 0) {
      throw new RangeError(`wall ${wall.id} has invalid dimensions`);
    }
    const openings = [...(wall.openings ?? [])].sort((a, b) => a.offset - b.offset);
    const base = wallBaseElevation(wall);
    let cursor = 0;
    for (const opening of openings) {
      const sillHeight = opening.sillHeight ?? 0;
      if (![opening.offset, opening.width, sillHeight, opening.headHeight].every(Number.isFinite)
          || opening.offset < cursor || opening.width <= 0 || opening.offset + opening.width > length + EPSILON
          || sillHeight < 0 || opening.headHeight <= sillHeight || opening.headHeight > wall.height) {
        throw new RangeError(`wall ${wall.id} has an invalid or overlapping opening`);
      }
      addPanel(panels, wall, cursor, opening.offset, base, base + wall.height);
      addPanel(panels, wall, opening.offset + opening.width, length, base, base + wall.height);
      addPanel(panels, wall, opening.offset, opening.offset + opening.width, base, base + sillHeight);
      addPanel(panels, wall, opening.offset, opening.offset + opening.width, base + opening.headHeight, base + wall.height);
      if ((opening.type === 'door' || opening.connectsRoomIds) && opening.isOpen === false) {
        addPanel(panels, wall, opening.offset, opening.offset + opening.width, base + sillHeight, base + opening.headHeight, 'door');
        panels[panels.length - 1].materialId = opening.materialId ?? 'interior-wall';
        panels[panels.length - 1].openingId = opening.id;
      } else if (opening.type === 'window') {
        addPanel(panels, wall, opening.offset, opening.offset + opening.width, base + sillHeight, base + opening.headHeight, 'window');
        panels[panels.length - 1].materialId = opening.materialId ?? 'window-glass';
        panels[panels.length - 1].openingId = opening.id;
      }
      cursor = opening.offset + opening.width;
    }
    addPanel(panels, wall, cursor, length, base, base + wall.height);
  }

  const furniture = includeFurniture ? (property.furniture ?? []).map((item) => {
    if (!Array.isArray(item.position) || item.position.length !== 3 || !item.position.every(Number.isFinite)
        || !Array.isArray(item.size) || item.size.length !== 3 || !item.size.every((value) => Number.isFinite(value) && value > 0)) {
      throw new TypeError(`furniture ${item.id} has invalid position or size`);
    }
    return { id: item.id, semanticId: item.id, kind: 'furniture', position: [...item.position], size: [...item.size], materialColor: item.materialColor ?? null, evidence: item.evidence ?? 'unknown' };
  }) : [];

  const stairSteps = (property.stairs ?? []).flatMap((stair) => buildStairSteps(property, stair));

  const referenced = [...floors, ...ceilings, ...panels].map((item) => item.materialId).filter(Boolean);
  const missingMaterials = [...new Set(referenced.filter((id) => !materialIds.has(id)))];
  return { floors, ceilings, panels, furniture, stairSteps, materials: structuredClone(property.materials ?? []), warnings: missingMaterials.map((id) => `Material ${id} is referenced but not defined.`) };
}
