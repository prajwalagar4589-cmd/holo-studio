import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRoomProposals } from '../src/domain/property/parseRoomProposals.mjs';

const imageSize = { width: 1000, height: 800 };
const square = (x0, y0, x1, y1) => [[x0,y0],[x1,y0],[x1,y1],[x0,y1]];

test('rejects AI room polygons that overlap partially', () => {
  assert.throws(() => parseRoomProposals({
    schemaVersion: 1,
    rooms: [
      { name: 'Living', polygon: square(0.1, 0.1, 0.6, 0.6) },
      { name: 'Kitchen', polygon: square(0.4, 0.4, 0.8, 0.8) }
    ]
  }, imageSize), /Room boundaries overlap: proposal-1 and proposal-2/);
});

test('rejects an AI room polygon contained inside another', () => {
  assert.throws(() => parseRoomProposals({
    schemaVersion: 1,
    rooms: [
      { name: 'Living', polygon: square(0.1, 0.1, 0.9, 0.9) },
      { name: 'Store', polygon: square(0.3, 0.3, 0.5, 0.5) }
    ]
  }, imageSize), /Room boundaries overlap/);
});

test('accepts adjacent AI rooms sharing a wall', () => {
  const result = parseRoomProposals({
    schemaVersion: 1,
    rooms: [
      { name: 'Living', polygon: square(0.1, 0.1, 0.5, 0.5) },
      { name: 'Kitchen', polygon: square(0.5, 0.1, 0.9, 0.5) }
    ]
  }, imageSize);
  assert.equal(result.proposals.length, 2);
});
