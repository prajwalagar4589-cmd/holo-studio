import { applySceneCommand } from './commands.mjs';
import { validateScene } from './validateScene.mjs';
import { createSceneDiff, summarizeSceneDiff } from './sceneDiff.mjs';

const MAX_OPERATIONS = 50;
const PROPOSAL_SCHEMA = 'holo-scene-proposal/0.1';

function assertExactKeys(value, allowed, label) {
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length) throw new TypeError(`${label} contains unsupported fields: ${unknown.join(', ')}`);
}

/**
 * Treat model output as untrusted data. Build a deterministic preview using only
 * allowlisted scene commands; never execute code or mutate the live scene.
 */
export function createSceneProposalPreview(scene, proposal) {
  validateScene(scene);
  if (!proposal || typeof proposal !== 'object' || Array.isArray(proposal)) throw new TypeError('proposal must be an object');
  assertExactKeys(proposal, ['schema', 'proposalId', 'summary', 'operations'], 'proposal');
  if (proposal.schema !== PROPOSAL_SCHEMA) throw new TypeError('unsupported proposal schema');
  if (typeof proposal.proposalId !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(proposal.proposalId)) {
    throw new TypeError('proposalId must be a stable identifier');
  }
  if (typeof proposal.summary !== 'string' || proposal.summary.trim().length === 0 || proposal.summary.length > 500) {
    throw new TypeError('summary must contain 1–500 characters');
  }
  if (!Array.isArray(proposal.operations) || proposal.operations.length === 0 || proposal.operations.length > MAX_OPERATIONS) {
    throw new RangeError(`operations must contain 1–${MAX_OPERATIONS} items`);
  }

  let draft = structuredClone(scene);
  const normalizedOperations = [];
  for (const operation of proposal.operations) {
    if (!operation || typeof operation !== 'object' || Array.isArray(operation)) throw new TypeError('each operation must be an object');
    const allowedKeys = {
      'entity.translate': ['type', 'entityId', 'delta'],
      'entity.rotate': ['type', 'entityId', 'rotationDelta'],
      'entity.scale': ['type', 'entityId', 'factors'],
      'entity.resize': ['type', 'entityId', 'size'],
      'entity.rename': ['type', 'entityId', 'name'],
      'entity.add': ['type', 'entity', 'material', 'hostId']
    }[operation.type];
    if (!allowedKeys) throw new Error(`Unsupported AI operation: ${String(operation.type)}`);
    assertExactKeys(operation, allowedKeys, 'operation');
    draft = applySceneCommand(draft, operation);
    normalizedOperations.push(structuredClone(operation));
  }

  const diff = createSceneDiff(scene, draft);

  return {
    proposalId: proposal.proposalId,
    summary: proposal.summary.trim(),
    operations: normalizedOperations,
    baseSnapshot: structuredClone(scene),
    previewScene: draft,
    diff,
    changeSummary: summarizeSceneDiff(diff),
    requiresUserApproval: true
  };
}

/**
 * Commit a previously reviewed preview only if the live scene still matches
 * the exact base snapshot. This prevents applying stale AI edits over new work.
 */
export function acceptSceneProposal(currentScene, preview) {
  validateScene(currentScene);
  if (!preview || preview.requiresUserApproval !== true || !preview.baseSnapshot || !preview.previewScene) {
    throw new TypeError('a valid user-reviewed preview is required');
  }
  if (JSON.stringify(currentScene) !== JSON.stringify(preview.baseSnapshot)) {
    throw new Error('Scene changed since preview; regenerate the proposal before accepting');
  }
  return validateScene(structuredClone(preview.previewScene));
}
