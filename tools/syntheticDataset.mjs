#!/usr/bin/env node
/**
 * Generate a synthetic floor-plan dataset split: ground-truth JSON + rendered
 * PNG line drawings + a manifest (provenance, hashes, counts).
 *
 * Usage:
 *   node tools/syntheticDataset.mjs --count 40 --seed-start 1000 --split train --out data/synthetic/train
 *   node tools/syntheticDataset.mjs --count 10 --seed-start 5000 --split val   --out data/synthetic/val
 *   node tools/syntheticDataset.mjs --count 10 --seed-start 9000 --split test  --out data/synthetic/test
 *
 * Renders via tools/renderSyntheticPlan.py (Pillow). Requires python3 + Pillow
 * on PATH; exits with a clear error otherwise (JSON-only mode: --no-render).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateSyntheticFloorPlan } from '../src/domain/property/syntheticPlanGenerator.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const RENDERER = join(HERE, 'renderSyntheticPlan.py');

function parseArgs(argv) {
  const args = { count: 20, seedStart: 1000, split: 'train', out: null, roomCount: 4, pixelsPerMeter: 100, marginPx: 90, render: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--count') args.count = Number(argv[++i]);
    else if (a === '--seed-start') args.seedStart = Number(argv[++i]);
    else if (a === '--split') args.split = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--room-count') args.roomCount = Number(argv[++i]);
    else if (a === '--pixels-per-meter') args.pixelsPerMeter = Number(argv[++i]);
    else if (a === '--margin-px') args.marginPx = Number(argv[++i]);
    else if (a === '--no-render') args.render = false;
    else if (a === '--help' || a === '-h') {
      console.log('Usage: node tools/syntheticDataset.mjs --count N --seed-start S --split train|val|test --out DIR [--room-count R] [--no-render]');
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${a}`);
      process.exit(2);
    }
  }
  if (!args.out) args.out = join('data', 'synthetic', args.split);
  if (!['train', 'val', 'test'].includes(args.split)) {
    console.error('--split must be train, val or test');
    process.exit(2);
  }
  if (!Number.isInteger(args.count) || args.count <= 0) {
    console.error('--count must be a positive integer');
    process.exit(2);
  }
  return args;
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

function pythonCommand() {
  for (const cand of ['python', 'python3', 'py']) {
    try {
      execFileSync(cand, ['-c', 'import PIL; print(PIL.__version__)'], { stdio: 'pipe' });
      return cand;
    } catch { /* try next */ }
  }
  return null;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const python = args.render ? pythonCommand() : null;
  if (args.render && !python) {
    console.error('Pillow not found. Install with: pip install pillow  (or rerun with --no-render for JSON only)');
    process.exit(1);
  }

  mkdirSync(args.out, { recursive: true });
  const jsonDir = join(args.out, 'ground-truth');
  const imgDir = join(args.out, 'images');
  mkdirSync(jsonDir, { recursive: true });
  if (args.render) mkdirSync(imgDir, { recursive: true });

  const entries = [];
  let roomTotal = 0, doorTotal = 0, windowTotal = 0;
  for (let i = 0; i < args.count; i++) {
    const seed = args.seedStart + i;
    const { groundTruth } = generateSyntheticFloorPlan({
      seed,
      split: args.split,
      splitId: `synth-${args.split}-${seed}`,
      roomCount: args.roomCount,
      pixelsPerMeter: args.pixelsPerMeter,
      marginPx: args.marginPx,
    });
    const jsonName = `${groundTruth.id}.json`;
    const jsonPath = join(jsonDir, jsonName);
    const jsonText = JSON.stringify(groundTruth, null, 2);
    writeFileSync(jsonPath, jsonText);

    let image = null;
    if (args.render) {
      const imgName = `${groundTruth.id}.png`;
      const imgPath = join(imgDir, imgName);
      execFileSync(python, [RENDERER, jsonPath, imgPath], { stdio: 'pipe' });
      image = {
        file: `images/${imgName}`,
        width: groundTruth.imageSize.width,
        height: groundTruth.imageSize.height,
        sha256: sha256(readFileSync(imgPath)),
      };
    }

    const doors = groundTruth.openings.filter((o) => o.type === 'door').length;
    const windows = groundTruth.openings.filter((o) => o.type === 'window').length;
    roomTotal += groundTruth.rooms.length;
    doorTotal += doors;
    windowTotal += windows;
    entries.push({
      id: groundTruth.id,
      seed: groundTruth.seed,
      split: args.split,
      groundTruthFile: `ground-truth/${jsonName}`,
      groundTruthSha256: sha256(Buffer.from(jsonText)),
      image,
      roomCount: groundTruth.rooms.length,
      doorCount: doors,
      windowCount: windows,
      imageSize: groundTruth.imageSize,
    });
    console.log(`${groundTruth.id}: ${groundTruth.rooms.length} rooms, ${doors} doors, ${windows} windows${image ? ', rendered' : ''}`);
  }

  const manifest = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    generatedBy: 'tools/syntheticDataset.mjs + src/domain/property/syntheticPlanGenerator.mjs',
    split: args.split,
    count: entries.length,
    totals: { rooms: roomTotal, doors: doorTotal, windows: windowTotal },
    pixelsPerMeter: args.pixelsPerMeter,
    licence: 'CC0-equivalent: procedurally generated, no source data',
    entries,
  };
  const manifestPath = join(args.out, 'manifest.json');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`\nWrote ${entries.length} plans to ${args.out} (manifest: ${manifestPath})`);
  console.log(`Totals: ${roomTotal} rooms, ${doorTotal} doors, ${windowTotal} windows`);
}

main();
