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
  if (!['assembly.create', 'assembly.delete', 'asset.attachSourceDocument', 'asset.detachSourceDocument', 'annotation.create', 'annotation.update', 'annotation.delete', 'entity.createPart', 'entity.deletePart', 'entity.updateAssemblyQuantity', 'entity.updateFastenerSpecification', 'entity.updatePartMetadata', 'entity.translate', 'entity.rotate', 'entity.scale', 'entity.reparent'].includes(command.type)) throw new Error('Unsupported scene command');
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

  if (command.type === 'asset.detachSourceDocument') {
    if (typeof command.assetId !== 'string' || !command.assetId.trim()) {
      throw new TypeError('assetId must be a non-empty source document ID');
    }
    const index = next.assets.findIndex(asset => asset.id === command.assetId && asset.kind === 'source_document');
    if (index < 0) throw new Error('Unknown source document asset');
    const isReferenced = next.entities.some(entity => Object.values(entity.attributeEvidence ?? {})
      .some(evidence => evidence.sourceRefs?.includes(command.assetId)))
      || next.relationships.some(relationship => relationship.evidence?.sourceRefs?.includes(command.assetId))
      || next.materials.some(material => material.evidence?.sourceRefs?.includes(command.assetId));
    if (isReferenced) throw new Error('Cannot remove a source document while it is linked to evidence; unlink and save the metadata first');
    next.assets.splice(index, 1);
    return validateScene(next);
  }

  if (command.type === 'asset.attachSourceDocument') {
    const asset = command.asset;
    if (!asset || typeof asset !== 'object' || Array.isArray(asset) || asset.kind !== 'source_document') {
      throw new TypeError('asset.attachSourceDocument requires a source_document asset');
    }
    if (next.assets.some(existing => existing.id === asset.id)) throw new Error('Source document asset ID already exists');
    next.assets.push(structuredClone(asset));
    return validateScene(next);
  }

  if (command.type === 'annotation.create') {
    const target = next.entities.find(item => item.id === command.targetEntityId);
    if (!target || !['part', 'fastener'].includes(target.kind)) {
      throw new Error('Inspection annotations must target a part or fastener');
    }
    if (typeof command.annotationId !== 'string' || !command.annotationId.trim()) {
      throw new TypeError('annotationId must be a non-empty ID');
    }
    if (typeof command.text !== 'string' || !command.text.trim() || command.text.trim().length > 1000) {
      throw new TypeError('Annotation text must contain 1 to 1000 characters');
    }
    if (!['info', 'warning', 'critical'].includes(command.severity)) {
      throw new Error('Unsupported annotation severity');
    }
    if (typeof command.createdAt !== 'string' || Number.isNaN(Date.parse(command.createdAt))) {
      throw new TypeError('Annotation createdAt must be a valid date-time');
    }
    const relationshipId = `rel-annotation-${command.annotationId}`;
    if (next.relationships.some(item => item.id === relationshipId)) throw new Error('Annotation relationship ID already exists');
    next.entities.push({
      id: command.annotationId,
      kind: 'annotation',
      name: 'Inspection note',
      transform: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
      attributes: {
        text: command.text.trim(),
        severity: command.severity,
        status: 'open',
        createdAt: command.createdAt
      }
    });
    next.relationships.push({
      id: relationshipId,
      kind: 'references',
      from: command.annotationId,
      to: target.id
    });
    return validateScene(next);
  }

  if (command.type === 'annotation.update') {
    const annotation = next.entities.find(item => item.id === command.annotationId && item.kind === 'annotation');
    if (!annotation) throw new Error('Unknown inspection annotation');
    if (Object.hasOwn(command, 'text')) {
      if (typeof command.text !== 'string' || !command.text.trim() || command.text.trim().length > 1000) {
        throw new TypeError('Annotation text must contain 1 to 1000 characters');
      }
      annotation.attributes.text = command.text.trim();
    }
    if (Object.hasOwn(command, 'severity')) {
      if (!['info', 'warning', 'critical'].includes(command.severity)) throw new Error('Unsupported annotation severity');
      annotation.attributes.severity = command.severity;
    }
    if (Object.hasOwn(command, 'status')) {
      if (!['open', 'resolved'].includes(command.status)) throw new Error('Annotation status must be open or resolved');
      annotation.attributes.status = command.status;
    }
    if (!['text', 'severity', 'status'].some(key => Object.hasOwn(command, key))) {
      throw new Error('Annotation update requires text, severity or status');
    }
    return validateScene(next);
  }

  if (command.type === 'annotation.delete') {
    const annotation = next.entities.find(item => item.id === command.annotationId && item.kind === 'annotation');
    if (!annotation) throw new Error('Unknown inspection annotation');
    next.entities = next.entities.filter(item => item.id !== annotation.id);
    next.relationships = next.relationships.filter(item => item.from !== annotation.id && item.to !== annotation.id);
    return validateScene(next);
  }


  if (command.type === 'entity.createPart') {
    if (typeof command.entityId !== 'string' || !command.entityId.trim()) throw new TypeError('entityId must be a non-empty part ID');
    if (typeof command.name !== 'string' || !command.name.trim() || command.name.length > 200) throw new TypeError('Part name must contain 1 to 200 characters');
    if (!['frustum', 'cylinder', 'box', 'sphere'].includes(command.shape)) throw new Error('Unsupported primitive shape');
    if (!Array.isArray(command.size) || command.size.length !== 3
        || !command.size.every(value => Number.isFinite(value) && value > 0 && value <= 1000)) {
      throw new RangeError('Part size must contain three positive finite dimensions no greater than 1000 scene units');
    }
    if (command.shape === 'cylinder' && Math.abs(command.size[0] - command.size[2]) > 1e-9) {
      throw new Error('Cylinder diameter must match on both ends');
    }
    if (command.shape === 'sphere' && (Math.abs(command.size[0] - command.size[1]) > 1e-9
        || Math.abs(command.size[1] - command.size[2]) > 1e-9)) {
      throw new Error('Sphere dimensions must use one diameter on all axes');
    }
    if (!Array.isArray(command.position) || command.position.length !== 3
        || !command.position.every(value => Number.isFinite(value) && Math.abs(value) <= 1000)) {
      throw new RangeError('Part position must contain three finite coordinates within 1000 scene units');
    }
    if (typeof command.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(command.color)) {
      throw new TypeError('Part color must be a six-digit hex value');
    }
    const allowedMaterials = new Set(['ABS', 'Nylon', 'Polycarbonate', 'Aluminium', 'Stainless steel', 'Brass']);
    if (!allowedMaterials.has(command.material)) throw new Error('Unsupported physical material');
    const parentId = command.parentId ?? null;
    const parent = parentId === null ? null : next.entities.find(item => item.id === parentId);
    if (parentId !== null && !parent) throw new Error('Unknown parent assembly');
    if (parent && parent.kind !== 'assembly') throw new Error('Parent must be an assembly');

    const color = command.color.toLowerCase();
    let material = next.materials.find(item => item.baseColor.toLowerCase() === color);
    if (!material) {
      const usedIds = new Set([
        next.sceneId,
        ...next.entities.map(item => item.id),
        ...next.relationships.map(item => item.id),
        ...next.assets.map(item => item.id),
        ...next.materials.map(item => item.id),
        ...(next.revisions ?? []).map(item => item.id)
      ]);
      const baseMaterialId = `user-material-${color.slice(1)}`;
      let materialId = baseMaterialId;
      let suffix = 1;
      while (usedIds.has(materialId)) materialId = `${baseMaterialId}-${++suffix}`;
      material = {
        id: materialId,
        name: `User-created finish ${color}`,
        baseColor: color,
        roughness: 0.55,
        metalness: 0,
        evidence: { status: 'observed', notes: 'Visual preview color only; not a verified physical finish.' }
      };
      next.materials.push(material);
    }

    next.entities.push({
      id: command.entityId,
      kind: 'part',
      name: command.name.trim(),
      ...(parentId === null ? {} : { parentId }),
      transform: {
        translation: [...command.position],
        rotation: [0, 0, 0, 1],
        scale: [1, 1, 1]
      },
      materialRefs: [material.id],
      attributes: {
        primitive: command.shape,
        shape: command.shape,
        legacySize: [...command.size],
        sourcePartId: command.entityId,
        material: command.material
      },
      attributeEvidence: {
        legacySize: {
          status: 'observed',
          notes: 'User-entered dimensions; not independently measured or verified.'
        }
      }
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


  if (command.type === 'entity.deletePart') {
    const target = next.entities.find(item => item.id === command.entityId);
    if (!target) throw new Error('Unknown entity');
    if (!['part', 'fastener'].includes(target.kind)) throw new Error('Only parts and fasteners can be deleted with entity.deletePart');
    if (next.entities.some(item => item.parentId === target.id)) throw new Error('Cannot delete a component that contains child entities');
    const blockingRelationships = next.relationships.filter(item =>
      (item.from === target.id || item.to === target.id) && item.kind !== 'contains'
    );
    if (blockingRelationships.length) {
      throw new Error('Cannot delete a component with linked annotations or evidence relationships; resolve those links first');
    }
    next.entities = next.entities.filter(item => item.id !== target.id);
    next.relationships = next.relationships.filter(item =>
      !(item.kind === 'contains' && (item.from === target.id || item.to === target.id))
    );
    const usedMaterials = new Set(next.entities.flatMap(item => item.materialRefs ?? []));
    next.materials = next.materials.filter(item => usedMaterials.has(item.id));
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

  if (command.type === 'entity.updateAssemblyQuantity') {
    if (entity.kind !== 'assembly') throw new Error('Assembly quantity can only be edited on assembly entities');
    if (command.quantity !== null && (!Number.isSafeInteger(command.quantity) || command.quantity < 1 || command.quantity > 1000000)) {
      throw new RangeError('Assembly quantity must be a whole number between 1 and 1000000, or null');
    }
    if (command.quantity === null) delete entity.attributes.quantity;
    else entity.attributes.quantity = command.quantity;
    return validateScene(next);
  }

  if (command.type === 'entity.updateFastenerSpecification') {
    if (entity.kind !== 'fastener') throw new Error('Fastener specifications can only be edited on fastener entities');
    if (!command.specification || typeof command.specification !== 'object' || Array.isArray(command.specification)) {
      throw new TypeError('specification must be an object');
    }
    const allowedFields = ['standard', 'threadDesignation', 'nominalDiameterMm', 'lengthMm', 'grade', 'finish'];
    const unknownFields = Object.keys(command.specification).filter(key => !allowedFields.includes(key));
    if (unknownFields.length) throw new Error(`Unsupported fastener specification field: ${unknownFields[0]}`);
    const sourceRefs = command.sourceRefs ?? [];
    if (!Array.isArray(sourceRefs) || sourceRefs.some(id => typeof id !== 'string')) {
      throw new TypeError('Fastener specification sourceRefs must be an array of asset IDs');
    }
    const uniqueSourceRefs = [...new Set(sourceRefs)];
    const knownSourceDocumentIds = new Set(next.assets.filter(asset => asset.kind === 'source_document').map(asset => asset.id));
    if (uniqueSourceRefs.some(id => !knownSourceDocumentIds.has(id))) throw new Error('Fastener specification references an unknown source document');
    const evidenceStatus = command.evidenceStatus ?? 'observed';
    if (!['measured', 'observed', 'inferred', 'ai_suggested', 'unknown'].includes(evidenceStatus)) {
      throw new Error('Unsupported fastener specification evidence status');
    }
    const normalized = {};
    for (const key of ['standard', 'threadDesignation', 'grade', 'finish']) {
      const value = command.specification[key];
      if (value !== undefined && value !== null && typeof value !== 'string') throw new TypeError(`Fastener ${key} must be a string or null`);
      if (typeof value === 'string' && value.trim()) normalized[key] = value.trim();
    }
    for (const [key, max] of [['nominalDiameterMm', 1000], ['lengthMm', 10000]]) {
      const value = command.specification[key];
      if (value !== undefined && value !== null && (!Number.isFinite(value) || value <= 0 || value > max)) {
        throw new RangeError(`Fastener ${key} must be a positive finite number no greater than ${max}`);
      }
      if (value !== undefined && value !== null) normalized[key] = value;
    }
    if (normalized.standard && !['ISO_4014', 'ISO_4762', 'ISO_4032', 'ISO_7380', 'DIN_933', 'DIN_912', 'ASME_B18_2_1', 'ASME_B18_2_2', 'OTHER', 'UNKNOWN'].includes(normalized.standard)) {
      throw new Error('Unsupported fastener standard');
    }
    if (evidenceStatus === 'measured' && uniqueSourceRefs.length === 0) {
      throw new Error('Measured fastener specification requires at least one linked source document');
    }
    if (Object.keys(normalized).length === 0) {
      delete entity.attributes.fastenerSpecification;
      if (entity.attributeEvidence) delete entity.attributeEvidence.fastenerSpecification;
    } else {
      entity.attributes.fastenerSpecification = normalized;
      entity.attributeEvidence = entity.attributeEvidence ?? {};
      entity.attributeEvidence.fastenerSpecification = {
        status: evidenceStatus,
        ...(uniqueSourceRefs.length ? { sourceRefs: uniqueSourceRefs } : {}),
        method: evidenceStatus === 'measured' ? 'User marked as measured with linked source document' : 'User-entered in Holo Studio inspector',
        notes: 'Specification is user-declared; Holo Studio does not independently verify standards, dimensions or grade.'
      };
    }
    if (entity.attributeEvidence && Object.keys(entity.attributeEvidence).length === 0) delete entity.attributeEvidence;
    return validateScene(next);
  }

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

    if (Object.hasOwn(command, 'quantity') && command.quantity !== null
        && (!Number.isSafeInteger(command.quantity) || command.quantity < 1 || command.quantity > 1000000)) {
      throw new RangeError('quantity must be a whole number between 1 and 1000000, or null');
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

    if (Object.hasOwn(command, 'quantity')) {
      if (command.quantity === null) delete entity.attributes.quantity;
      else entity.attributes.quantity = command.quantity;
    }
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
