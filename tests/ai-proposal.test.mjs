import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSceneProposalPreview, acceptSceneProposal } from '../src/domain/scene/aiProposal.mjs';

const scene = JSON.parse(readFileSync(new URL('./fixtures/scene-pen.valid.json', import.meta.url), 'utf8'));
const proposal = {
  schema: 'holo-scene-proposal/0.1',
  proposalId: 'draft-001',
  summary: 'Move the selected component slightly.',
  operations: [
    { type: 'entity.translate', entityId: 'pen-body', delta: [0.1, 0, 0] },
    { type: 'entity.translate', entityId: 'pen-body', delta: [0.1, 0, 0] }
  ]
};

test('creates a multi-operation preview without mutating the live scene', () => {
  const before = structuredClone(scene);
  const preview = createSceneProposalPreview(scene, proposal);
  assert.deepEqual(scene, before);
  assert.equal(preview.requiresUserApproval, true);
  assert.equal(preview.operations.length, 2);
  assert.deepEqual(preview.previewScene.entities.find((entity) => entity.id === 'pen-body').transform.translation, [0.2, 0, 0]);
});

test('accepts an unchanged reviewed preview as a new validated scene', () => {
  const preview = createSceneProposalPreview(scene, proposal);
  const accepted = acceptSceneProposal(scene, preview);
  assert.deepEqual(accepted, preview.previewScene);
  assert.notEqual(accepted, preview.previewScene);
});

test('rejects stale previews after the live scene changes', () => {
  const preview = createSceneProposalPreview(scene, proposal);
  const changed = structuredClone(scene);
  changed.metadata = { ...(changed.metadata ?? {}), userNote: 'edited after preview' };
  assert.throws(() => acceptSceneProposal(changed, preview), /Scene changed since preview/);
});

test('rejects unsupported operations, injected fields and invalid proposal metadata', () => {
  assert.throws(() => createSceneProposalPreview(scene, { ...proposal, operations: [{ type: 'run-script', source: 'alert(1)' }] }), /Unsupported AI operation/);
  assert.throws(() => createSceneProposalPreview(scene, { ...proposal, unexpected: true }), /unsupported fields/);
  assert.throws(() => createSceneProposalPreview(scene, { ...proposal, operations: [{ ...proposal.operations[0], script: 'nope' }] }), /unsupported fields/);
  assert.throws(() => createSceneProposalPreview(scene, { ...proposal, summary: '' }), /summary/);
  assert.throws(() => createSceneProposalPreview(scene, { ...proposal, schema: 'unknown' }), /unsupported proposal schema/);
});

test('rejects missing targets and operation counts above the safety limit', () => {
  assert.throws(() => createSceneProposalPreview(scene, { ...proposal, operations: [{ type: 'entity.translate', entityId: 'missing', delta: [1, 0, 0] }] }), /Unknown entity/);
  assert.throws(() => createSceneProposalPreview(scene, { ...proposal, operations: Array.from({ length: 51 }, () => proposal.operations[0]) }), /1–50/);
});


test('AI previews allow validated rotation and positive scale edits', () => {
  const preview = createSceneProposalPreview(scene, {
    schema: 'holo-scene-proposal/0.1',
    proposalId: 'draft-transform-002',
    summary: 'Rotate and resize the selected component.',
    operations: [
      { type: 'entity.rotate', entityId: 'pen-body', rotationDelta: [0, 0, Math.SQRT1_2, Math.SQRT1_2] },
      { type: 'entity.scale', entityId: 'pen-body', factors: [1.2, 1, 0.8] }
    ]
  });
  const entity = preview.previewScene.entities.find((item) => item.id === 'pen-body');
  assert.deepEqual(entity.transform.scale, [1.2, 1, 0.8]);
  assert.ok(Math.abs(Math.hypot(...entity.transform.rotation) - 1) < 1e-10);
});


test('proposal preview includes a deterministic before/after engineering change report', () => {
  const preview = createSceneProposalPreview(scene, {
    schema: 'holo-scene-proposal/0.1',
    proposalId: 'draft-diff-003',
    summary: 'Rename the pen body and add a spacer.',
    operations: [
      { type: 'entity.rename', entityId: 'pen-body', name: 'Main housing' },
      { type: 'entity.add', entity: {
        id: 'spacer-new', name: 'Spacer', shape: 'cylinder',
        size: [0.5, 1.5, 0.5], position: [0, 2, 0], material: 'ABS'
      } }
    ]
  });
  assert.equal(preview.diff.counts.entitiesAdded, 1);
  assert.equal(preview.diff.counts.entitiesChanged, 1);
  assert.equal(preview.diff.counts.entitiesRemoved, 0);
  assert.match(preview.changeSummary, /1 added/);
  assert.match(preview.changeSummary, /1 changed/);
  assert.equal(preview.diff.collections.entities.added[0].id, 'spacer-new');
  assert.deepEqual(preview.diff.collections.entities.changed[0].fields, ['name']);
});

test('scene diff is independent of object key order and does not mutate inputs', async () => {
  const { createSceneDiff, summarizeSceneDiff } = await import('../src/domain/scene/sceneDiff.mjs');
  const before = structuredClone(scene);
  const after = structuredClone(scene);
  after.entities[0] = Object.fromEntries(Object.entries(after.entities[0]).reverse());
  const diff = createSceneDiff(before, after);
  assert.equal(summarizeSceneDiff(diff), 'No scene changes');
  assert.deepEqual(before, scene);
  assert.deepEqual(after.entities[0].id, scene.entities[0].id);
});


test('rejects accepting an AI preview when the committed scene has changed', async () => {
  const { assertSceneSnapshotCurrent } = await import('../src/domain/scene/sceneDiff.mjs');
  const base = structuredClone(scene);
  assert.equal(assertSceneSnapshotCurrent(scene, base), true);
  const changed = structuredClone(scene);
  changed.metadata = { ...(changed.metadata ?? {}), note: 'user edit after generation started' };
  assert.throws(() => assertSceneSnapshotCurrent(changed, base), /Scene changed since AI preview/);
});
