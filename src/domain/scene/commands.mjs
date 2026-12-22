import { validateScene } from './validateScene.mjs';

/**
 * Apply one allowlisted, non-destructive scene command and return a new revision.
 * The input scene is never mutated. Callers keep the returned scene in history.
 */
export function applySceneCommand(scene, command) {
  validateScene(scene);
  if (!command || typeof command !== 'object') throw new TypeError('command must be an object');
  const next = structuredClone(scene);

  if (command.type === 'entity.translate') {
    if (typeof command.entityId !== 'string') throw new TypeError('entityId is required');
    if (!Array.isArray(command.delta) || command.delta.length !== 3 || !command.delta.every(Number.isFinite)) {
      throw new TypeError('delta must contain three finite numbers');
    }
    const entity = next.entities.find((item) => item.id === command.entityId);
    if (!entity) throw new Error('Unknown entity');
    entity.transform.translation = entity.transform.translation.map((value, index) => value + command.delta[index]);
  } else {
    throw new Error('Unsupported scene command');
  }

  return validateScene(next);
}
