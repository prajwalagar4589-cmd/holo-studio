# Synthetic floor-plan dataset — generator, renderer and evaluation

**Status:** Implemented foundation for the future 2D-plan → 3D model. No model
is trained yet; no real training data is used. All data here is procedurally
generated (CC0-equivalent, no source licences involved).

## Why this exists

The planned model pipeline is:

```
floor-plan image
  -> [MODEL, later] room polygons + door/window spans + confidence
  -> [EXISTS] scale calibration (user-known dimension)
  -> [EXISTS] buildPropertyFromPlanRooms -> semantic property
  -> [EXISTS] viewport / walkthrough (manipulable 3D)
```

The model must output the same intermediate the manual trace editor produces.
This generator creates ground truth in exactly those formats, so training,
a classical-CV baseline, and evaluation all share one contract.

## Files

| File | Purpose |
|---|---|
| `src/domain/property/syntheticPlanGenerator.mjs` | Deterministic generator: BSP subdivision of a rectangle into rooms, spanning-tree doors (fully connected from entry), outer-wall windows, metric + pixel ground truth, calibration measurements, builder input, opening annotations. |
| `src/domain/property/evaluateFloorPlanPrediction.mjs` | Track-B metrics: room IoU/boundary error, wall-length error, opening precision/recall by type, connectivity (all rooms reachable from entry in predicted door graph), relative scale error. |
| `tools/renderSyntheticPlan.py` | Pillow renderer: double-line walls with door/window gaps, door swings, glazing, room labels + dimensions, overall dimension lines. No numpy needed. |
| `tools/syntheticDataset.mjs` | CLI: writes `ground-truth/<id>.json`, `images/<id>.png`, and `manifest.json` (SHA-256 hashes, counts, licence, split). |

Generated data lives under `data/synthetic/` and is git-ignored (regenerable).

## Generate a dataset

```bash
node tools/syntheticDataset.mjs --count 200 --seed-start 1000 --split train --out data/synthetic/train
node tools/syntheticDataset.mjs --count 40  --seed-start 5000 --split val   --out data/synthetic/val
node tools/syntheticDataset.mjs --count 40  --seed-start 9000 --split test  --out data/synthetic/test
```

Requires Node and (for PNGs) Python + Pillow (`pip install pillow`).
Use `--no-render` for JSON-only output. Vary `--room-count`, and different
seed ranges per split so train/val/test never overlap.

## Ground-truth format (per plan, `schemaVersion: 1`)

- `rooms[]`: `id`, `name`, `type`, `worldBoundary` (m), `pixelBoundary`,
  `dimensionsMeters {width, depth, areaM2}`
- `openings[]`: doors (`roomIds` = both sides, `isOpen: true`) and windows
  (`side`, touching rooms), each with `worldStart/worldEnd`, `pixelStart/
  pixelEnd`, `widthMeters`, `traversable`
- `measurements[]`: two outer known dimensions (calibration observations)
- `transform`: the plan world transform (`metersPerPixel`, origins, rotation 0)
- `builderInput`: ready for `buildPropertyFromPlanRooms`
- `openingAnnotations`: pixel spans ready after host-wall resolution
- `provenance`: `synthetic_ground_truth`, licence note

Doors are marked open in ground truth because
`applyPlanOpeningAnnotations` defaults doors closed unless `isOpen`, and the
navigation graph only traverses open doors. A future model may predict closed
doors; the evaluator scores connectivity the same way either way.

## Evaluation

```js
import { evaluateFloorPlanPrediction, perfectPredictionFromGroundTruth }
  from './src/domain/property/evaluateFloorPlanPrediction.mjs';

const { metrics } = evaluateFloorPlanPrediction(groundTruth, prediction);
// metrics.roomCount, .meanRoomIoU, .roomBoundaryErrorMeters,
// .wallLengthErrorMeters, .openings.{door,window}.{precision,recall,...},
// .connectivity.{allReachable,reachableCount}, .scaleErrorRelative
```

`perfectPredictionFromGroundTruth` is the sanity baseline: it must score
zero error (covered by `tests/floorplan-evaluation.test.mjs`).

## Tests

- `tests/synthetic-plan-generator.test.mjs` — determinism; ground truth builds
  a valid, fully-navigable property through the real builder + annotation +
  navigation pipeline; calibration exactness; most seeds generate.
- `tests/floorplan-evaluation.test.mjs` — perfect prediction = zero error;
  dropped room / shifted rooms / missing windows / wrong scale are detected.

## Limitations (honest)

- Plans are axis-aligned rectangles subdivided by guillotine BSP cuts — no
  L-shaped rooms, angled walls, stairs, furniture, or text/dimension clutter
  beyond overall dimensions. Real builder drawings are messier; expect a
  domain gap until fine-tuned on licence-cleared real plans.
- The renderer draws clean line work only (no scans, photos, hand sketches,
  hatching, or furniture symbols). Augmentation is a later step.
- **No training code yet.** Next steps: classical-CV baseline on the rendered
  PNGs scored by the evaluator, then a PyTorch segmentation training script
  (needs a GPU decision + compute budget from Prajwal), licence/provenance
  verification for any real dataset (see `FLOORPLAN_DATA_AUDIT.md`), and
  wiring model output into the trace editor as a correctable draft.
