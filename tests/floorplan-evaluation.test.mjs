import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSyntheticFloorPlan } from '../src/domain/property/syntheticPlanGenerator.mjs';
import {
  evaluateFloorPlanPrediction,
  perfectPredictionFromGroundTruth,
} from '../src/domain/property/evaluateFloorPlanPrediction.mjs';

test('perfect prediction scores zero error everywhere', () => {
  const { groundTruth } = generateSyntheticFloorPlan({ seed: 7 });
  const { metrics } = evaluateFloorPlanPrediction(groundTruth, perfectPredictionFromGroundTruth(groundTruth));

  assert.equal(metrics.matchedRooms, groundTruth.rooms.length);
  assert.equal(metrics.roomCount.error, 0);
  assert.ok(metrics.meanRoomIoU > 0.99, `IoU ${metrics.meanRoomIoU}`);
  assert.ok(metrics.roomBoundaryErrorMeters.mean < 1e-6);
  assert.ok(metrics.wallLengthErrorMeters < 1e-6);
  assert.equal(metrics.openings.door.precision, 1);
  assert.equal(metrics.openings.door.recall, 1);
  assert.equal(metrics.openings.window.recall, 1);
  assert.equal(metrics.connectivity.allReachable, true);
  assert.ok(metrics.scaleErrorRelative < 1e-9);
});

test('dropping a room is detected in count, IoU and connectivity', () => {
  const { groundTruth } = generateSyntheticFloorPlan({ seed: 7 });
  const pred = perfectPredictionFromGroundTruth(groundTruth);
  const dropped = pred.rooms[0];
  pred.rooms = pred.rooms.slice(1);
  pred.openings = pred.openings.filter((o) => !o.roomIds?.includes(dropped.id));

  const { metrics } = evaluateFloorPlanPrediction(groundTruth, pred);
  assert.equal(metrics.roomCount.error, -1);
  assert.deepEqual(metrics.unmatchedGroundTruthRooms, [dropped.id]);
  assert.equal(metrics.connectivity.allReachable, false);
});

test('shifting all rooms by 0.3 m degrades boundary error and IoU measurably', () => {
  const { groundTruth } = generateSyntheticFloorPlan({ seed: 7 });
  const pred = perfectPredictionFromGroundTruth(groundTruth);
  const shiftPx = 0.3 * groundTruth.pixelsPerMeter; // 0.3 m
  pred.rooms = pred.rooms.map((r) => ({
    ...r,
    pixelBoundary: r.pixelBoundary.map(([x, y]) => [x + shiftPx, y]),
  }));
  pred.openings = pred.openings.map((o) => ({
    ...o,
    pixelStart: [o.pixelStart[0] + shiftPx, o.pixelStart[1]],
    pixelEnd: [o.pixelEnd[0] + shiftPx, o.pixelEnd[1]],
  }));

  const { metrics } = evaluateFloorPlanPrediction(groundTruth, pred);
  assert.ok(metrics.roomBoundaryErrorMeters.mean > 0.2, `mean err ${metrics.roomBoundaryErrorMeters.mean}`);
  assert.ok(metrics.meanRoomIoU < 0.95, `IoU ${metrics.meanRoomIoU}`);
});

test('missing windows hurt window recall but not door precision', () => {
  const { groundTruth } = generateSyntheticFloorPlan({ seed: 7 });
  const pred = perfectPredictionFromGroundTruth(groundTruth);
  pred.openings = pred.openings.filter((o) => o.type !== 'window');

  const { metrics } = evaluateFloorPlanPrediction(groundTruth, pred);
  if (groundTruth.openings.some((o) => o.type === 'window')) {
    assert.equal(metrics.openings.window.recall, 0);
    assert.equal(metrics.openings.window.precision, 1); // no false alarms
  }
  assert.equal(metrics.openings.door.recall, 1);
});

test('wrong scale is reported as relative scale error', () => {
  const { groundTruth } = generateSyntheticFloorPlan({ seed: 7 });
  const pred = perfectPredictionFromGroundTruth(groundTruth);
  pred.transform = { ...pred.transform, metersPerPixel: pred.transform.metersPerPixel * 1.05 };

  const { metrics } = evaluateFloorPlanPrediction(groundTruth, pred);
  assert.ok(Math.abs(metrics.scaleErrorRelative - 0.05) < 1e-9);
});

test('empty prediction does not crash and scores zero', () => {
  const { groundTruth } = generateSyntheticFloorPlan({ seed: 7 });
  const { metrics } = evaluateFloorPlanPrediction(groundTruth, { rooms: [], openings: [] });
  assert.equal(metrics.matchedRooms, 0);
  assert.equal(metrics.meanRoomIoU, 0);
  assert.equal(metrics.roomBoundaryErrorMeters.mean, null);
  assert.equal(metrics.connectivity.allReachable, false);
});
