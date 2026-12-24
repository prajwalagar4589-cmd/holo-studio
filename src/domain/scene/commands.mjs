import { validateScene } from './validateScene.mjs';

function nextRelationshipId(scene) {
  const usedIds = new Set([
    scene.sceneId,
    ...scene.entities.map((item) => item.id),
    ...scene.relationships.map((item) => item.id),
    ...scene.assets.map((item) => item.id),
    ...scene.materials.map((item) => item.id),
    ...(scene.revisions ?? []).map((item) => item.id)
  ]);
  let index = 1;
  let relationshipId = `rel-contains-${index}`;
  while (usedIds.has(relationshipId)) relationshipId = `rel-contains-${++index}`;
  return relationshipId;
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
  if (!['assembly.create', 'assembly.delete', 'entity.updatePartMetadata', 'entity.translate', 'entity.rotate', 'entity.scale', 'entity.reparent'].includes(command.type)) throw new Error('Unsupported scene command');
  const next = structuredClone(scene);
  if (command.type === 'assembly.delete') {
    const target = next.entities.find((item) => item.id === command.entityId);
    if (!target) throw new Error('Unknown entity');
    if (target.kind !== 'assembly') throw new Error('Only assembly entities can be deleted with assembly.delete');
    const children = next.entities.filter((item) => item.parentId === target.id);
    if (children.length > 0) throw new Error('Cannot delete a non-empty assembly; move or delete its children first');
    const blockingRelationships = next.relationships.filter((relationship) =>
      (relationship.from === target.id || relationship.to === target.id) && relationship.kind !== 'contains'
    );
    if (blockingRelationships.length > 0) {
      throw new Error('Cannot delete an assembly with non-containment relationships; resolve those relationships first');
    }
    next.entities = next.entities.filter((item) => item.id !== target.id);
    next.relationships = next.relationships.filter((relationship) =>
      !(relationship.kind === 'contains' && (relationship.from === target.id || relationship.to === target.id))
    );
    return validateScene(next);
  }

  if (command.type === 'assembly.create') {
    if (typeof command.entityId !== 'string' || !command.entityId.trim()) {
      throw new TypeError('entityId must be a non-empty assembly ID');
    }
    if (typeof command.name !== 'string' || !command.name.trim() || command.name.length > 200) {
      throw new TypeError('name must be a non-empty string up to 200 characters');
    }
    const parentId = command.parentId ?? null;
    if (parentId !== null && typeof parentId !== 'string') throw new TypeError('parentId must be an assembly ID or null');
    const parent = parentId === null ? null : next.entities.find((item) => item.id === parentId);
    if (parentId !== null && !parent) throw new Error('Unknown parent assembly');
    if (parent && parent.kind !== 'assembly') throw new Error('Parent must be an assembly');
    next.entities.push({
      id: command.entityId,
      kind: 'assembly',
      name: command.name.trim(),
      ...(parentId === null ? {} : { parentId }),
      transform: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
      attributes: {}
    });
    if (parentId !== null) {
      next.relationships.push({
        id: nextRelationshipId(next),
        kind: 'contains',
        from: parentId,
        to: command.entityId
      });
    }
    return validateScene(next);
  }

  const entity = next.entities.find((item) => item.id === command.entityId);
  if (!entity) throw new Error('Unknown entity');

  if (command.type === 'entity.updatePartMetadata') {
    if (!['part', 'fastener'].includes(entity.kind)) throw new Error('Part metadata can only be edited on part or fastener entities');
    if (command.partNumber !== null && typeof command.partNumber !== 'string') {
      throw new TypeError('partNumber must be a string or null');
    }
    if (typeof command.partNumber === 'string' && command.partNumber.length > 128) {
      throw new RangeError('partNumber must be 128 characters or fewer');
    }
    if (command.material !== null && typeof command.material !== 'string') {
      throw new TypeError('material must be a string or null');
    }
    if (typeof command.material === 'string' && command.material.length > 128) {
      throw new RangeError('material must be 128 characters or fewer');
    }
    const material = typeof command.material === 'string' ? command.material.trim() : '';
    const evidenceStatus = command.evidenceStatus ?? 'observed';
    if (!['measured', 'observed', 'inferred', 'ai_suggested', 'unknown'].includes(evidenceStatus)) {
      throw new Error('Unsupported metadata evidence status');
    }
    const sourceRefs = command.sourceRefs ?? [];
    if (!Array.isArray(sourceRefs) || sourceRefs.some((id) => typeof id !== 'string')) {
      throw new TypeError('sourceRefs must be an array of asset IDs');
    }
    const knownAssetIds = new Set(next.assets.map((asset) => asset.id));
    if (sourceRefs.some((id) => !knownAssetIds.has(id))) throw new Error('Metadata evidence references an unknown source asset');
    if (evidenceStatus === 'measured' && sourceRefs.length === 0) {
      throw new Error('Measured metadata requires at least one evidence source asset');
    }
    const evidence = {
      status: evidenceStatus,
      ...(sourceRefs.length ? { sourceRefs: [...sourceRefs] } : {}),
      notes: 'Metadata entered by a user in Holo Studio.'
    };

    const partNumber = typeof command.partNumber === 'string' ? command.partNumber.trim() : '';
    if (partNumber) {
      entity.attributes.partNumber = partNumber;
      entity.attributeEvidence = entity.attributeEvidence ?? {};
      entity.attributeEvidence.partNumber = { ...evidence, notes: 'Part number entered by a user in Holo Studio.' };
    } else {
      delete entity.attributes.partNumber;
      if (entity.attributeEvidence) delete entity.attributeEvidence.partNumber;
    }

    if (material) {
      entity.attributes.material = material;
      entity.attributeEvidence = entity.attributeEvidence ?? {};
      entity.attributeEvidence.material = { ...evidence, notes: 'Physical material entered by a user in Holo Studio.' };
    } else {
      delete entity.attributes.material;
      if (entity.attributeEvidence) delete entity.attributeEvidence.material;
    }
    if (entity.attributeEvidence && Object.keys(entity.attributeEvidence).length === 0) delete entity.attributeEvidence;
    return validateScene(next);
  }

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
        next.relationships.push({ id: nextRelationshipId(next), kind: 'contains', from: command.parentId, to: entity.id });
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
