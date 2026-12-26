/**
 * Deterministic illustrative two-storey house: ground floor (living +
 * kitchen) with a straight stair flight up the west wall to a landing and
 * bedroom above. The upper floor polygon has a void over the stair run.
 * Synthetic test data, not a surveyed property.
 */
export const referenceTwoStoreyHouse = {
  id: 'reference-two-storey-01',
  name: 'Reference two-storey house — stairs + multi-floor demo',
  units: 'm',
  entryRoomId: 'living',
  floors: [
    { id: 'ground', name: 'Ground floor', elevation: 0 },
    { id: 'first', name: 'First floor', elevation: 3.0 }
  ],
  rooms: [
    { id: 'living', name: 'Living room', floorId: 'ground', floorElevation: 0, boundary: { points: [[0, 0], [6, 0], [6, 5], [0, 5]] }, ceilingHeight: 3.0, floorMaterialId: 'oak-floor' },
    { id: 'kitchen', name: 'Kitchen', floorId: 'ground', floorElevation: 0, boundary: { points: [[6, 0], [9, 0], [9, 5], [6, 5]] }, ceilingHeight: 3.0, floorMaterialId: 'stone-floor' },
    { id: 'bedroom-upper', name: 'Bedroom (upper)', floorId: 'first', floorElevation: 3.0, boundary: { points: [[1.4, 0], [6, 0], [6, 5], [0, 5], [0, 4.4], [1.4, 4.4]] }, ceilingHeight: 2.8, floorMaterialId: 'warm-carpet' },
    { id: 'landing-upper', name: 'Landing (upper)', floorId: 'first', floorElevation: 3.0, boundary: { points: [[0, 4.4], [1.4, 4.4], [1.4, 5], [0, 5]] }, ceilingHeight: 2.8, floorMaterialId: 'oak-floor' }
  ],
  stairs: [
    {
      id: 'main-stair',
      name: 'Main stair',
      roomId: 'living',
      fromFloorId: 'ground',
      toFloorId: 'first',
      run: { start: [0.65, 0.5], end: [0.65, 4.1], width: 1.0 },
      steps: 15,
      toFloorElevation: 3.0,
      evidence: 'synthetic_test_fixture'
    }
  ],
  walls: [
    // Ground floor (height to first-floor slab)
    { id: 'g-south', start: [0, 0], end: [9, 0], thickness: 0.18, height: 3.0, baseElevation: 0, roomIds: ['living', 'kitchen'] },
    { id: 'g-west', start: [0, 0], end: [0, 5], thickness: 0.18, height: 3.0, baseElevation: 0, roomIds: ['living'] },
    { id: 'g-east', start: [9, 0], end: [9, 5], thickness: 0.18, height: 3.0, baseElevation: 0, roomIds: ['kitchen'] },
    { id: 'g-north', start: [0, 5], end: [9, 5], thickness: 0.18, height: 3.0, baseElevation: 0, roomIds: ['living', 'kitchen'] },
    { id: 'g-partition', start: [6, 0], end: [6, 5], thickness: 0.12, height: 3.0, baseElevation: 0, roomIds: ['living', 'kitchen'], openings: [{ id: 'g-door', offset: 2.0, width: 1.0, sillHeight: 0, headHeight: 2.1, type: 'door', traversable: true, isOpen: true, connectsRoomIds: ['living', 'kitchen'] }] },
    // First floor (base at 3.0 m)
    { id: 'u-south', start: [1.4, 0], end: [6, 0], thickness: 0.18, height: 2.8, baseElevation: 3.0, roomIds: ['bedroom-upper'] },
    { id: 'u-east', start: [6, 0], end: [6, 5], thickness: 0.18, height: 2.8, baseElevation: 3.0, roomIds: ['bedroom-upper'] },
    { id: 'u-north', start: [6, 5], end: [0, 5], thickness: 0.18, height: 2.8, baseElevation: 3.0, roomIds: ['bedroom-upper', 'landing-upper'] },
    { id: 'u-west-landing', start: [0, 4.4], end: [0, 5], thickness: 0.18, height: 2.8, baseElevation: 3.0, roomIds: ['landing-upper'] },
    { id: 'u-void-edge', start: [0, 4.4], end: [1.4, 4.4], thickness: 0.12, height: 2.8, baseElevation: 3.0, roomIds: ['landing-upper'], openings: [{ id: 'landing-opening', offset: 0.3, width: 0.8, sillHeight: 0, headHeight: 2.1, type: 'door', traversable: true, isOpen: true, connectsRoomIds: ['landing-upper', 'bedroom-upper'] }] },
    { id: 'u-void-side', start: [1.4, 0], end: [1.4, 4.4], thickness: 0.12, height: 0.9, baseElevation: 3.0, roomIds: ['bedroom-upper'] }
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
    { id: 'living-sofa', roomId: 'living', kind: 'sofa', position: [4.2, 0.45, 3.4], size: [2.2, 0.9, 0.9], materialColor: '#647f88', evidence: 'ai_suggested' },
    { id: 'kitchen-counter', roomId: 'kitchen', kind: 'counter', position: [7.6, 0.48, 1.2], size: [2.2, 0.96, 0.6], materialColor: '#d4d0c7', evidence: 'ai_suggested' },
    { id: 'bed-frame-upper', roomId: 'bedroom-upper', kind: 'bed', position: [4.4, 3.35, 2.6], size: [2.0, 0.7, 1.8], materialColor: '#c3b4a1', evidence: 'ai_suggested' }
  ],
  lighting: { ambientIntensity: 0.65, keyIntensity: 1.15, environment: 'neutral-daylight' },
  provenance: { status: 'synthetic_test_fixture', measuredDimensions: false, notes: 'Do not represent as an actual property or as AI reconstruction.' }
};

export function createReferenceTwoStoreyHouse() {
  return structuredClone(referenceTwoStoreyHouse);
}
