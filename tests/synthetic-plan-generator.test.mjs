import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSyntheticFloorPlan, mulberry32 } from '../src/domain/property/syntheticPlanGenerator.mjs';
import { buildPropertyFromPlanRooms } from '../src/domain/property/buildPropertyFromPlanRooms.mjs';
import { applyPlanOpeningAnnotations } from '../src/domain/property/applyPlanOpeningAnnotations.mjs';
import { buildPropertyNavigationGraph } from '../src/domain/property/navigationGraph.mjs';
import { calibratePlanScaleFromMeasurements } from '../src/domain/property/planScaleCalibration.mjs';
import { validateRoomTrace } from '../src/domain/property/planTraceWorkflow.mjs';

/** Attach generated door spans to builder walls by room pair + span containment. */
function resolveDoorAnnotations(property, groundTruth) {
  const spanMidOnWall = (wall, o) => {
    const mid = [(o.worldStart[0] + o.worldEnd[0]) / 2, (o.worldStart[1] + o.worldEnd[1]) / 2];
    const dx = wall.end[0] - wall.start[0], dz = wall.end[1] - wall.start[1];
    const lenSq = dx * dx + dz * dz;
    const t = lenSq ? ((mid[0] - wall.start[0]) * dx + (mid[1] - wall.start[1]) * dz) / lenSq : -1;
    const dev = Math.abs(dx * (mid[1] - wall.start[1]) - dz * (mid[0] - wall.start[0])) / Math.sqrt(lenSq || 1);
    return t >= -1e-6 && t <= 1 + 1e-6 && dev < 1e-6;
  };
  return groundTruth.openings
    .filter((o) => o.type === 'door')
    .map((o) => {
      const wall = property.walls.find(
        (w) => w.roomIds.join('|') === o.roomIds.join('|') && spanMidOnWall(w, o),
      );
      assert.ok(wall, `no builder wall found for ${o.id} between ${o.roomIds}`);
      return {
        id: o.id,
        type: 'door',
        wallId: wall.id,
        pixelStart: o.pixelStart,
        pixelEnd: o.pixelEnd,
        isOpen: o.isOpen,
      };
    });
}

test('generator is deterministic for a given seed', () => {
  const a = generateSyntheticFloorPlan({ seed: 5 });
  const b = generateSyntheticFloorPlan({ seed: 5 });
  assert.deepEqual(a.groundTruth, b.groundTruth);
  const c = generateSyntheticFloorPlan({ seed: 6 });
  assert.notDeepEqual(c.groundTruth.rooms, a.groundTruth.rooms);
});

test('mulberry32 stays in [0,1) and is reproducible', () => {
  const r1 = mulberry32(42);
  const r2 = mulberry32(42);
  for (let i = 0; i < 100; i++) {
    const v = r1();
    assert.ok(v >= 0 && v < 1);
    assert.equal(v, r2());
  }
});

for (const seed of [1, 2, 3, 7, 42, 99]) {
  test(`seed ${seed}: ground truth builds a valid, fully navigable property`, () => {
    const { groundTruth, builderInput, measurements, imageSize } =
      generateSyntheticFloorPlan({ seed });

    assert.ok(groundTruth.rooms.length >= 2, 'at least two rooms');
    assert.ok(groundTruth.rooms.some((r) => r.id === groundTruth.entryRoomId));

    // Room traces must pass the same validation the manual editor applies.
    for (const room of groundTruth.rooms) {
      assert.doesNotThrow(() => validateRoomTrace(room.pixelBoundary, imageSize));
      assert.ok(room.dimensionsMeters.width > 0 && room.dimensionsMeters.depth > 0);
      assert.ok(Math.abs(room.dimensionsMeters.areaM2 - room.dimensionsMeters.width * room.dimensionsMeters.depth) < 1e-4);
    }

    // Scale calibration from the known outer dimensions is exact.
    const scale = calibratePlanScaleFromMeasurements(
      measurements.map((m) => ({ pixelDistance: m.pixelDistance, knownLengthMeters: m.knownLengthMeters })),
    );
    assert.ok(Math.abs(scale.pixelsPerMeter - groundTruth.pixelsPerMeter) < 1e-5);

    // Builder accepts the ground-truth rooms/transform unchanged.
    const { property } = buildPropertyFromPlanRooms(builderInput);
    assert.equal(property.rooms.length, groundTruth.rooms.length);
    assert.ok(property.walls.length > 0);

    // Interior doors attach and the whole plan is reachable from the entry.
    const annotations = resolveDoorAnnotations(property, groundTruth);
    assert.ok(annotations.length >= 1, 'at least one interior door');
    const { property: withDoors } = applyPlanOpeningAnnotations(property, annotations, builderInput.transform);
    const nav = buildPropertyNavigationGraph(withDoors);
    assert.deepEqual(
      [...nav.reachableFrom(groundTruth.entryRoomId)].sort(),
      groundTruth.rooms.map((r) => r.id).sort(),
    );
    assert.deepEqual(nav.isolatedRooms, []);

    // Windows sit on the outer boundary and are not traversable.
    for (const o of groundTruth.openings.filter((x) => x.type === 'window')) {
      assert.equal(o.traversable, false);
      assert.ok(o.roomIds.length >= 1);
    }
  });
}

test('roomCount option widens the plan', () => {
  const small = generateSyntheticFloorPlan({ seed: 11, roomCount: 2 });
  const large = generateSyntheticFloorPlan({ seed: 11, roomCount: 8 });
  assert.ok(large.groundTruth.rooms.length >= small.groundTruth.rooms.length);
});

test('split and id are recorded in provenance', () => {
  const { groundTruth } = generateSyntheticFloorPlan({ seed: 3, split: 'val', splitId: 'synth-val-3' });
  assert.equal(groundTruth.split, 'val');
  assert.equal(groundTruth.id, 'synth-val-3');
  assert.equal(groundTruth.provenance.status, 'synthetic_ground_truth');
});

test('many seeds generate without throwing', () => {
  let generated = 0;
  for (let seed = 1; seed <= 60; seed++) {
    try {
      const out = generateSyntheticFloorPlan({ seed });
      assert.ok(out.groundTruth.rooms.length >= 2);
      generated++;
    } catch (err) {
      assert.match(err.message, /fewer than two rooms|widen the plan|could not connect/, `seed ${seed}: ${err.message}`);
    }
  }
  assert.ok(generated >= 58, `expected nearly all seeds to succeed, got ${generated}/60`);
});
