import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoomProposals } from '../src/domain/property/parseRoomProposals.mjs';

const imageSize = { width: 1000, height: 800 };
const square = [[0.1, 0.1], [0.5, 0.1], [0.5, 0.5], [0.1, 0.5]];

test('parses normalized room polygons into validated pixel coordinates', () => {
  const result = parseRoomProposals({ schemaVersion: 1, rooms: [{ name: ' Living ', polygon: square }] }, imageSize);
  assert.equal(result.proposals.length, 1);
  assert.equal(result.proposals[0].name, 'Living');
  assert.deepEqual(result.proposals[0].pixelBoundary[2], [500, 400]);
  assert.deepEqual(result.warnings, []);
});

test('rejects unsupported schema and empty room proposals', () => {
  assert.throws(() => parseRoomProposals({ schemaVersion: 2, rooms: [{ polygon: square }] }, imageSize), /no usable room proposals/);
  assert.throws(() => parseRoomProposals({ schemaVersion: 1, rooms: [] }, imageSize), /no usable room proposals/);
});

test('rejects non-normalized and non-finite model coordinates', () => {
  assert.throws(() => parseRoomProposals({ schemaVersion: 1, rooms: [{ polygon: [[-0.1, 0], [0.5, 0], [0.5, 0.5]] }] }, imageSize), /normalized coordinates/);
  assert.throws(() => parseRoomProposals({ schemaVersion: 1, rooms: [{ polygon: [[0, 0], [0.5, 0], [NaN, 0.5]] }] }, imageSize), /normalized coordinates/);
});

test('rejects malformed and self-intersecting polygons', () => {
  assert.throws(() => parseRoomProposals({ schemaVersion: 1, rooms: [{ polygon: [[0, 0], [1, 1]] }] }, imageSize), /invalid polygon/);
  // Unequal bow-tie lobes keep a non-zero shoelace area, reaching the segment-intersection guard.
  assert.throws(() => parseRoomProposals({ schemaVersion: 1, rooms: [{ polygon: [[0.1, 0.1], [0.8, 0.8], [0.1, 0.8], [0.7, 0.1]] }] }, imageSize), /self-intersects/);
});

test('caps proposal count, vertex count and untrusted warning payloads', () => {
  const tooManyRooms = Array.from({ length: 101 }, () => ({ polygon: square }));
  assert.throws(() => parseRoomProposals({ schemaVersion: 1, rooms: tooManyRooms }, imageSize), /100-room limit/);
  const tooManyVertices = Array.from({ length: 501 }, (_, index) => [0.5 + 0.1 * Math.cos(index), 0.5 + 0.1 * Math.sin(index)]);
  assert.throws(() => parseRoomProposals({ schemaVersion: 1, rooms: [{ polygon: tooManyVertices }] }, imageSize), /invalid polygon/);
  const warnings = Array.from({ length: 60 }, () => 'warning'.repeat(100));
  const result = parseRoomProposals({ schemaVersion: 1, rooms: [{ polygon: square }], warnings }, imageSize);
  assert.equal(result.warnings.length, 50);
  assert.equal(result.warnings[0].length, 500);
});

test('requires valid source image dimensions', () => {
  assert.throws(() => parseRoomProposals({ schemaVersion: 1, rooms: [{ polygon: square }] }, { width: 0, height: 800 }), /valid source image size/);
});
