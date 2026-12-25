/**
 * Deterministic, illustrative four-room apartment used for geometry,
 * connectivity, collision and rendering tests. Dimensions/materials are
 * synthetic test data, not a surveyed real property.
 */
export const referenceApartment = {
  id: 'reference-apartment-01',
  name: 'Reference apartment — four rooms',
  units: 'm',
  entryRoomId: 'living',
  rooms: [
    { id: 'living', name: 'Living room', boundary: { points: [[0, 0], [5, 0], [5, 4], [0, 4]] }, ceilingHeight: 2.8, floorMaterialId: 'oak-floor' },
    { id: 'kitchen', name: 'Kitchen', boundary: { points: [[5, 0], [8, 0], [8, 4], [5, 4]] }, ceilingHeight: 2.8, floorMaterialId: 'stone-floor' },
    { id: 'bedroom', name: 'Bedroom', boundary: { points: [[0, 4], [4, 4], [4, 7], [0, 7]] }, ceilingHeight: 2.8, floorMaterialId: 'warm-carpet' },
    { id: 'bathroom', name: 'Bathroom', boundary: { points: [[4, 4], [8, 4], [8, 7], [4, 7]] }, ceilingHeight: 2.8, floorMaterialId: 'bath-tile' }
  ],
  walls: [
    { id: 'outer-south', start: [0, 0], end: [8, 0], thickness: 0.18, height: 2.8, roomIds: ['living', 'kitchen'], openings: [{ id: 'south-window', offset: 1.4, width: 2.0, sillHeight: 0.9, headHeight: 2.2, type: 'window', traversable: false }] },
    { id: 'outer-west', start: [0, 0], end: [0, 7], thickness: 0.18, height: 2.8, roomIds: ['living', 'bedroom'] },
    { id: 'outer-east', start: [8, 0], end: [8, 7], thickness: 0.18, height: 2.8, roomIds: ['kitchen', 'bathroom'] },
    { id: 'outer-north', start: [0, 7], end: [8, 7], thickness: 0.18, height: 2.8, roomIds: ['bedroom', 'bathroom'] },
    { id: 'living-kitchen-partition', start: [5, 0], end: [5, 4], thickness: 0.12, height: 2.8, roomIds: ['living', 'kitchen'], openings: [{ id: 'kitchen-passage', offset: 1.35, width: 1.3, sillHeight: 0, headHeight: 2.1, traversable: true, isOpen: true, connectsRoomIds: ['living', 'kitchen'] }] },
    { id: 'living-bedroom-partition', start: [0, 4], end: [4, 4], thickness: 0.12, height: 2.8, roomIds: ['living', 'bedroom'], openings: [{ id: 'bedroom-door', offset: 1.35, width: 0.9, sillHeight: 0, headHeight: 2.05, traversable: true, isOpen: true, connectsRoomIds: ['living', 'bedroom'] }] },
    { id: 'kitchen-bathroom-partition', start: [4, 4], end: [8, 4], thickness: 0.12, height: 2.8, roomIds: ['kitchen', 'bathroom'], openings: [{ id: 'bathroom-door', offset: 1.3, width: 0.8, sillHeight: 0, headHeight: 2.0, traversable: true, isOpen: false, connectsRoomIds: ['kitchen', 'bathroom'] }] },
    { id: 'bedroom-bathroom-partition', start: [4, 4], end: [4, 7], thickness: 0.12, height: 2.8, roomIds: ['bedroom', 'bathroom'] }
  ],
  materials: [
    { id: 'oak-floor', name: 'Natural oak floor', baseColor: '#b88755', roughness: 0.78, metalness: 0 },
    { id: 'stone-floor', name: 'Warm stone tile', baseColor: '#a9a49a', roughness: 0.62, metalness: 0 },
    { id: 'warm-carpet', name: 'Warm beige carpet', baseColor: '#b7a18c', roughness: 0.95, metalness: 0 },
    { id: 'bath-tile', name: 'Cool ceramic tile', baseColor: '#8faeb7', roughness: 0.3, metalness: 0 },
    { id: 'interior-wall', name: 'Warm white plaster', baseColor: '#e7e1d7', roughness: 0.9, metalness: 0 },
    { id: 'window-glass', name: 'Blue-tinted glass', baseColor: '#80b9cf', roughness: 0.12, metalness: 0.05 }
  ],
  furniture: [
    { id: 'living-sofa', roomId: 'living', kind: 'sofa', position: [2.1, 0.45, 2.8], size: [2.2, 0.9, 0.9], materialColor: '#647f88', evidence: 'ai_suggested' },
    { id: 'living-table', roomId: 'living', kind: 'table', position: [2.4, 0.25, 1.65], size: [1.1, 0.5, 0.65], materialColor: '#805b3e', evidence: 'ai_suggested' },
    { id: 'kitchen-counter', roomId: 'kitchen', kind: 'counter', position: [6.6, 0.48, 3.35], size: [2.2, 0.96, 0.6], materialColor: '#d4d0c7', evidence: 'ai_suggested' },
    { id: 'bed-frame', roomId: 'bedroom', kind: 'bed', position: [2.0, 0.35, 5.8], size: [2.0, 0.7, 1.8], materialColor: '#c3b4a1', evidence: 'ai_suggested' },
    { id: 'bath-vanity', roomId: 'bathroom', kind: 'vanity', position: [6.8, 0.45, 5.7], size: [1.1, 0.9, 0.55], materialColor: '#d8dfe0', evidence: 'ai_suggested' }
  ],
  lighting: { ambientIntensity: 0.65, keyIntensity: 1.15, environment: 'neutral-daylight' },
  provenance: { status: 'synthetic_test_fixture', measuredDimensions: false, notes: 'Do not represent as an actual property or as AI reconstruction.' }
};

export function createReferenceApartment() {
  return structuredClone(referenceApartment);
}
