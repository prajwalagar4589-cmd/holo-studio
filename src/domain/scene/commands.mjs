import { validateScene } from './validateScene.mjs';

function multiplyQuaternions(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  const result = [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz
  ];
  const norm = Math.hypot(...result);
  return result.map((value) => value / norm);
}

/**
 * Apply one allowlisted scene command and return a new validated scene.
 * The input scene is never mutated. Callers keep the returned scene in history.
 */
export function applySceneCommand(scene, command) {
  validateScene(scene);
  if (!command || typeof command !== 'object') throw new TypeError('command must be an object');
  if (!['entity.translate', 'entity.rotate', 'entity.scale'].includes(command.type)) throw new Error('Unsupported scene command');
  const next = structuredClone(scene);
  const entity = next.entities.find((item) => item.id === command.entityId);
  if (!entity) throw new Error('Unknown entity');

  if (command.type === 'entity.translate') {
    if (!Array.isArray(command.delta) || command.delta.length !== 3 || !command.delta.every(Number.isFinite)) {
      throw new TypeError('delta must contain three finite numbers');
    }
    entity.transform.translation = entity.transform.translation.map((value, index) => value + command.delta[index]);
  } else if (command.type === 'entity.rotate') {
    if (!Array.isArray(command.rotationDelta) || command.rotationDelta.length !== 4
        || !command.rotationDelta.every(Number.isFinite)) {
      throw new TypeError('rotationDelta must contain four finite numbers');
    }
    const norm = Math.hypot(...command.rotationDelta);
    if (Math.abs(norm - 1) > 1e-3) throw new RangeError('rotationDelta must be a normalized quaternion');
    entity.transform.rotation = multiplyQuaternions(entity.transform.rotation, command.rotationDelta);
  } else if (command.type === 'entity.scale') {
    if (!Array.isArray(command.factors) || command.factors.length !== 3
        || !command.factors.every((value) => Number.isFinite(value) && value > 0)) {
      throw new TypeError('factors must contain three positive finite numbers');
    }
    entity.transform.scale = entity.transform.scale.map((value, index) => value * command.factors[index]);
  } else {
    throw new Error('Unsupported scene command');
  }

  return validateScene(next);
}
