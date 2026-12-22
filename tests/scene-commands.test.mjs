import test from 'node:test';
import assert from 'node:assert/strict';
import { validateScene } from '../src/domain/scene/validateScene.mjs';
import { applySceneCommand } from '../src/domain/scene/commands.mjs';
import { readFileSync } from 'node:fs';

const scene = JSON.parse(readFileSync(new URL('./fixtures/scene-pen.valid.json', import.meta.url), 'utf8'));

test('translation command returns a validated new scene without mutating source', () => {
  const before = structuredClone(scene);
  const next = applySceneCommand(scene, { type: 'entity.translate', entityId: 'pen-body', delta: [0.25, 0, 0] });
  assert.deepEqual(scene, before);
  assert.deepEqual(next.entities.find((entity) => entity.id === 'pen-body').transform.translation, [0.25, 0, 0]);
  assert.equal(validateScene(next), next);
});

test('rejects unknown entities, malformed deltas and unknown commands', () => {
  assert.throws(() => applySceneCommand(scene, { type: 'entity.translate', entityId: 'missing', delta: [1, 0, 0] }), /Unknown entity/);
  assert.throws(() => applySceneCommand(scene, { type: 'entity.translate', entityId: 'pen-body', delta: [1, 0] }), /three finite numbers/);
  assert.throws(() => applySceneCommand(scene, { type: 'run-script', source: 'bad' }), /Unsupported scene command/);
});
