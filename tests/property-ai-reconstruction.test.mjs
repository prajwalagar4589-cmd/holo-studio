import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPropertyReconstructionPreview,
  acceptPropertyReconstruction,
} from '../src/domain/property/aiReconstruction.mjs';
import { validatePropertyGeometry } from '../src/domain/property/validatePropertyGeometry.mjs';
import { buildPropertyRenderData } from '../src/domain/property/buildPropertyRenderData.mjs';

const demoInput = () => ({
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

test('AI reconstruction previews a two-storey property without applying it', () => {
  const preview = createPropertyReconstructionPreview(demoInput());
  assert.equal(preview.applied, false);
  assert.equal(preview.property.rooms.length, 4);
  assert.equal(preview.property.floors.length, 2);
  assert.equal(preview.property.stairs.length, 1);
  assert.equal(preview.property.stairs[0].toFloorElevation, 3.0);
  // Upper rooms sit at 3 m; ground rooms at 0.
  const byId = new Map(preview.property.rooms.map((r) => [r.id, r]));
  assert.equal(byId.get('living').floorElevation, 0);
  assert.equal(byId.get('bedroom').floorElevation, 3.0);
  // Validation passes and every suggestion is honestly labelled.
  assert.equal(preview.validation.valid, true, preview.validation.errors.join('; '));
  assert.ok(preview.suggestions.length > 0);
  assert.ok(preview.suggestions.every((s) => s.evidence === 'ai_suggested'));
  const doors = preview.suggestions.filter((s) => s.kind === 'door');
  assert.ok(doors.length >= 1, 'shared walls should get suggested doors');
  // Render data builds, including stair steps climbing 0 -> 3 m.
  const data = buildPropertyRenderData(preview.property);
  assert.ok(data.stairSteps.length > 0);
  assert.ok(Math.abs(data.stairSteps[data.stairSteps.length - 1].topY - 3.0) < 1e-6);
});

test('accepted reconstruction becomes a validated, independent draft', () => {
  const preview = createPropertyReconstructionPreview(demoInput());
  const { property, validation } = acceptPropertyReconstruction(preview);
  assert.equal(validation.valid, true);
  assert.equal(property.provenance.status, 'ai_suggested');
  // Mutating the draft must not mutate the preview (structured clone).
  property.rooms[0].name = 'Mutated';
  assert.notEqual(preview.property.rooms[0].name, 'Mutated');
});

test('single-storey traced plan reconstructs without stairs', () => {
  const input = demoInput();
  input.rooms = input.rooms.slice(0, 2);
  delete input.rooms[0].stairFoot;
  const preview = createPropertyReconstructionPreview(input);
  assert.equal(preview.property.floors.length, 1);
  assert.equal(preview.property.stairs.length, 0);
  assert.equal(preview.validation.valid, true, preview.validation.errors.join('; '));
});

test('reconstruction requires a transform and traced rooms', () => {
  assert.throws(() => createPropertyReconstructionPreview({ rooms: [{ id: 'a' }] }), /transform/);
  assert.throws(() => createPropertyReconstructionPreview({ transform: {}, rooms: [] }), /rooms/);
});

test('accepting an invalid preview throws instead of applying it', () => {
  const preview = createPropertyReconstructionPreview(demoInput());
  preview.property.rooms[0].boundary.points = [[0, 0], [0, 0], [1, 1]];
  assert.throws(() => acceptPropertyReconstruction(preview), /invalid/);
  assert.equal(validatePropertyGeometry(preview.property).valid, false);
});
