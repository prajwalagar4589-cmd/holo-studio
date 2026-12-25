import { Matrix4, Quaternion, Vector3 } from 'three';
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

function entityWorldMatrix(entity, entitiesById) {
  const chain = [];
  let current = entity;
  while (current) {
    chain.push(current);
    current = current.parentId ? entitiesById.get(current.parentId) : null;
  }
  const world = new Matrix4();
  for (const item of chain.reverse()) {
    world.multiply(new Matrix4().compose(
      new Vector3(...item.transform.translation),
      new Quaternion(...item.transform.rotation),
      new Vector3(...item.transform.scale)
    ));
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
    if (!newParent) throw new Error('Unknown parent assembly');
    if (newParent.kind !== 'assembly') throw new Error('Parent must be an assembly');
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
    scene.relationships.push(previousContains
      ? { ...previousContains, from: parentId, to: entity.id }
      : { id: nextRelationshipId(scene), kind: 'contains', from: parentId, to: entity.id });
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
  if (!['assembly.create', 'assembly.delete', 'asset.attachSourceDocument', 'entity.updatePartMetadata', 'entity.translate', 'entity.rotate', 'entity.scale', 'entity.reparent'].includes(command.type)) throw new Error('Unsupported scene command');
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

  if (command.type === 'asset.attachSourceDocument') {
    const asset = command.asset;
    if (!asset || typeof asset !== 'object' || Array.isArray(asset)) throw new TypeError('asset must be a source document record');
    if (asset.kind !== 'source_document') throw new TypeError('Only source_document assets can be attached here');
    if (typeof asset.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(asset.id)) throw new TypeError('asset.id must be a valid ID');
    if (next.assets.some((item) => item.id === asset.id) || next.entities.some((item) => item.id === asset.id)
        || next.relationships.some((item) => item.id === asset.id) || next.materials.some((item) => item.id === asset.id)) {
      throw new Error('Source document ID already exists');
    }
    if (typeof asset.name !== 'string' || !asset.name.trim() || asset.name.length > 200) throw new TypeError('Source document name is invalid');
    const embeddedMime = typeof asset.uri === 'string' ? asset.uri.match(/^data:([^;]+);base64,/)?.[1] : null;
    if (typeof asset.uri !== 'string' || asset.uri.length > 2800000
        || !/^data:(application\\/pdf|image\\/(png|jpeg)|text\\/(plain|csv));base64,[A-Za-z0-9+/]*={0,2}$/.test(asset.uri)
        || !['application/pdf', 'image/png', 'image/jpeg', 'text/plain', 'text/csv'].includes(asset.mediaType)
        || embeddedMime !== asset.mediaType) {
      throw new TypeError('Source document must be an embedded PDF, PNG, JPEG, TXT or CSV file up to 2 MB with matching media type');
    }
    const encoded = asset.uri.slice(asset.uri.indexOf(',') + 1);
    if (encoded.length > 2796204 || encoded.length % 4 !== 0) throw new RangeError('Source document exceeds the 2 MB limit');
    next.assets.push({
      id: asset.id,
      kind: 'source_document',
      uri: asset.uri,
      mediaType: asset.mediaType,
      name: asset.name,
      size: asset.size,
      sha256: asset.sha256
    });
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

    const knownAssetIds = new Set(next.assets.map(asset => asset.id));
    const buildFieldEvidence = (statusValue, refsValue, fieldLabel) => {
      const status = statusValue ?? command.evidenceStatus ?? 'observed';
      if (!['measured', 'observed', 'inferred', 'ai_suggested', 'unknown'].includes(status)) {
        throw new Error(`Unsupported ${fieldLabel} evidence status`);
      }
      const refs = refsValue ?? command.sourceRefs ?? [];
      if (!Array.isArray(refs) || refs.some(id => typeof id !== 'string')) {
        throw new TypeError(`${fieldLabel} sourceRefs must be an array of asset IDs`);
      }
      const sourceRefs = [...new Set(refs)];
      if (sourceRefs.some(id => !knownAssetIds.has(id))) {
        throw new Error(`${fieldLabel} evidence references an unknown source asset`);
      }
      if (status === 'measured' && sourceRefs.length === 0) {
        throw new Error(`Measured ${fieldLabel} requires at least one evidence source asset`);
      }
      return {
        status,
        ...(sourceRefs.length ? { sourceRefs } : {}),
        method: status === 'measured'
          ? 'User marked as measured with a linked source asset'
          : 'User-entered in Holo Studio inspector',
        notes: status === 'measured'
          ? `${fieldLabel} has a linked source asset; Holo Studio has not independently verified its contents.`
          : `${fieldLabel} entered by a user in Holo Studio.`
      };
    };

    const partNumber = typeof command.partNumber === 'string' ? command.partNumber.trim() : '';
    const material = typeof command.material === 'string' ? command.material.trim() : '';
    if (partNumber) {
      entity.attributes.partNumber = partNumber;
      entity.attributeEvidence = entity.attributeEvidence ?? {};
      entity.attributeEvidence.partNumber = buildFieldEvidence(
        command.partNumberEvidenceStatus, command.partNumberSourceRefs, 'Part number'
      );
    } else {
      delete entity.attributes.partNumber;
      if (entity.attributeEvidence) delete entity.attributeEvidence.partNumber;
    }
    if (material) {
      entity.attributes.material = material;
      entity.attributeEvidence = entity.attributeEvidence ?? {};
      entity.attributeEvidence.material = buildFieldEvidence(
        command.materialEvidenceStatus, command.materialSourceRefs, 'Physical material'
      );
    } else {
      delete entity.attributes.material;
      if (entity.attributeEvidence) delete entity.attributeEvidence.material;
    }
    if (entity.attributeEvidence && Object.keys(entity.attributeEvidence).length === 0) delete entity.attributeEvidence;
    return validateScene(next);
  } else if (command.type === 'entity.reparent') {
    reparentEntity(next, entity, command);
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
