import { Matrix4, Quaternion, Vector3 } from 'three';
import { validateScene } from './validateScene.mjs';

function entityWorldMatrix(entity, entitiesById) {
  const chain = [];
  let current = entity;
  while (current) {
    chain.push(current);
    current = current.parentId ? entitiesById.get(current.parentId) : null;
  }
  const world = new Matrix4();
  for (const item of chain.reverse()) {
    const local = new Matrix4().compose(
      new Vector3(...item.transform.translation),
      new Quaternion(...item.transform.rotation),
      new Vector3(...item.transform.scale)
    );
    world.multiply(local);
  }
  return world;
}

function reparentEntity(scene, entity, command) {
  if (!Object.hasOwn(command, 'parentId')) throw new TypeError('parentId is required; use null to move the entity to the scene root');
  const parentId = command.parentId;
  if (parentId !== null && (typeof parentId !== 'string' || !parentId.trim())) {
    throw new TypeError('parentId must be a non-empty assembly ID or null');
  }
  if (parentId === entity.id) throw new Error('An entity cannot parent itself');
  if (!['assembly', 'part', 'fastener'].includes(entity.kind)) {
    throw new Error('Only assembly, part and fastener entities can be reparented');
  }
  const existingContains = scene.relationships.filter(relationship => relationship.kind === 'contains' && relationship.to === entity.id);
  const previousContains = existingContains[0];
  const containmentAlreadyMatches = parentId === null
    ? existingContains.length === 0
    : existingContains.length === 1 && previousContains?.from === parentId;
  if (parentId === (entity.parentId ?? null) && containmentAlreadyMatches) return;

  const entitiesById = new Map(scene.entities.map(item => [item.id, item]));
  let newParent = null;
  if (parentId !== null) {
    newParent = entitiesById.get(parentId);
    if (!newParent) throw new Error('Unknown target assembly');
    if (newParent.kind !== 'assembly') throw new Error('Target parent must be an assembly');
    let ancestor = newParent;
    while (ancestor) {
      if (ancestor.id === entity.id) throw new Error('Cannot move an entity into its own descendant');
      ancestor = ancestor.parentId ? entitiesById.get(ancestor.parentId) : null;
    }
  }

  const oldWorld = entityWorldMatrix(entity, entitiesById);
  const parentWorld = newParent ? entityWorldMatrix(newParent, entitiesById) : new Matrix4();
  const determinant = parentWorld.determinant();
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-12) {
    throw new Error('Target assembly has a singular world transform');
  }
  const local = parentWorld.clone().invert().multiply(oldWorld);
  const position = new Vector3();
  const rotation = new Quaternion();
  const scale = new Vector3();
  local.decompose(position, rotation, scale);
  const recomposed = new Matrix4().compose(position, rotation, scale);
  const magnitude = Math.max(1, ...local.elements.map(value => Math.abs(value)));
  const error = Math.max(...local.elements.map((value, index) => Math.abs(value - recomposed.elements[index])));
  if (!Number.isFinite(error) || error / magnitude > 1e-8) {
    throw new Error('Cannot preserve the world transform under this assembly because it would require shear');
  }

  if (parentId === null) delete entity.parentId;
  else entity.parentId = parentId;
  entity.transform = {
    translation: position.toArray(),
    rotation: rotation.normalize().toArray(),
    scale: scale.toArray()
  };

  scene.relationships = scene.relationships.filter(relationship => !(relationship.kind === 'contains' && relationship.to === entity.id));
  if (parentId !== null) {
    const relationshipId = previousContains?.id ?? (() => {
      const usedIds = new Set([
        scene.sceneId,
        ...scene.entities.map(item => item.id),
        ...scene.relationships.map(item => item.id),
        ...scene.assets.map(item => item.id),
        ...scene.materials.map(item => item.id),
        ...(scene.revisions ?? []).map(item => item.id)
      ]);
      let index = 1;
      let candidate = `rel-contains-${index}`;
      while (usedIds.has(candidate)) candidate = `rel-contains-${++index}`;
      return candidate;
    })();
    scene.relationships.push(previousContains
      ? { ...previousContains, id: relationshipId, from: parentId, to: entity.id }
      : { id: relationshipId, kind: 'contains', from: parentId, to: entity.id });
  }
}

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
  } else if (command.type === 'entity.reparent') {
    reparentEntity(next, entity, command);
  } else {
    throw new Error('Unsupported scene command');
  }

  return validateScene(next);
}
