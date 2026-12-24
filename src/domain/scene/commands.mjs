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
  if (!['entity.translate', 'entity.rotate', 'entity.scale', 'entity.reparent'].includes(command.type)) throw new Error('Unsupported scene command');
  const next = structuredClone(scene);
  const entity = next.entities.find((item) => item.id === command.entityId);
  if (!entity) throw new Error('Unknown entity');

  if (command.type === 'entity.reparent') {
    if (command.parentId !== null && typeof command.parentId !== 'string') {
      throw new TypeError('parentId must be an assembly ID or null');
    }
    if (!['assembly', 'part', 'fastener'].includes(entity.kind)) {
      throw new Error('Only assembly, part and fastener entities can be reparented in the manufacturing workspace');
    }
    const nextParent = command.parentId === null ? null : next.entities.find((item) => item.id === command.parentId);
    if (command.parentId !== null && !nextParent) throw new Error('Unknown parent assembly');
    if (nextParent && nextParent.kind !== 'assembly') throw new Error('Parent must be an assembly');
    if (nextParent?.id === entity.id) throw new Error('An entity cannot parent itself');

    if (command.parentId === null) delete entity.parentId;
    else entity.parentId = command.parentId;

    const previousContains = next.relationships.find((relationship) => relationship.kind === 'contains' && relationship.to === entity.id);
    next.relationships = next.relationships.filter((relationship) => !(relationship.kind === 'contains' && relationship.to === entity.id));
    if (command.parentId !== null) {
      if (previousContains) {
        next.relationships.push({ ...previousContains, from: command.parentId, to: entity.id });
      } else {
        const usedIds = new Set([
          next.sceneId,
          ...next.entities.map((item) => item.id),
          ...next.relationships.map((item) => item.id),
          ...next.assets.map((item) => item.id),
          ...next.materials.map((item) => item.id),
          ...(next.revisions ?? []).map((item) => item.id)
        ]);
        let index = 1;
        let relationshipId = `rel-contains-${index}`;
        while (usedIds.has(relationshipId)) relationshipId = `rel-contains-${++index}`;
        next.relationships.push({ id: relationshipId, kind: 'contains', from: command.parentId, to: entity.id });
      }
    }
  } else if (command.type === 'entity.translate') {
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
