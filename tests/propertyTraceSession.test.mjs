import test from 'node:test';
import assert from 'node:assert/strict';
import { createPropertyTraceSession } from '../src/domain/property/propertyTraceSession.mjs';

const session = {
  schemaVersion: 1,
  imageName: 'plan.png',
  imageSize: { width: 1000, height: 800 },
  mode: 'rooms',
  knownLength: '5',
  calibrationPoints: [[10, 10], [900, 10]],
  measurements: [{ pixelStart: [10, 10], pixelEnd: [900, 10], pixelDistance: 890, knownLengthMeters: 5 }],
  roomName: 'Living',
  rooms: [{ id: 'room-1', name: 'Living', pixelBoundary: [[10, 10], [900, 10], [900, 700], [10, 700]] }],
  selectedRoomId: 'room-1',
  roomPoints: [[20, 20], [30, 20]],
  entryRoomId: 'room-1',
  transform: {
    metersPerPixel: 5 / 890,
    imageOrigin: [0, 0],
    worldOrigin: [0, 0],
    rotationRadians: 0,
    coordinateConvention: 'image-x-right-y-down_to_world-x-right-z-forward',
    evidenceStatus: 'measured',
    scaleSource: 'user_known_dimensions'
  },
  selectedWallId: 'wall-1',
  openingType: 'door',
  openingPoints: [[40, 40]],
  openingNumber: 2
};

test('property trace session preserves calibration, room polygons and editor state', () => {
  const parsed = createPropertyTraceSession(session);
  assert.deepEqual(parsed, session);
});

test('property trace session rejects unsupported modes, out-of-image points and invalid room references', () => {
  assert.throws(() => createPropertyTraceSession({ ...session, mode: 'walk' }), /mode/);
  assert.throws(() => createPropertyTraceSession({ ...session, calibrationPoints: [[-1, 0]] }), /inside/);
  assert.throws(() => createPropertyTraceSession({ ...session, entryRoomId: 'missing' }), /entry room/);
});

test('property trace session rejects malformed polygons, measurements and transforms', () => {
  assert.throws(() => createPropertyTraceSession({ ...session, rooms: [{ ...session.rooms[0], pixelBoundary: [[0, 0], [1, 1]] }] }), /at least three/);
  assert.throws(() => createPropertyTraceSession({ ...session, measurements: [{ ...session.measurements[0], knownLengthMeters: 0 }] }), /known length/);
  assert.throws(() => createPropertyTraceSession({ ...session, transform: { ...session.transform, metersPerPixel: 0 } }), /transform/);
});
