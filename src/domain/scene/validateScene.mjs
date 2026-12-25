const ENTITY_KINDS = new Set([
  'assembly', 'part', 'fastener', 'joint', 'annotation', 'reference',
  'property', 'level', 'room', 'wall', 'opening', 'door', 'window',
  'floor_surface', 'ceiling_surface', 'stair', 'ramp', 'fixture',
  'furniture', 'light', 'camera_waypoint'
]);
const RELATIONSHIP_KINDS = new Set([
  'contains', 'mates_with', 'references', 'adjacent_to', 'connects_to', 'hosted_by'
]);
const EVIDENCE_STATES = new Set([
  'measured', 'observed', 'inferred', 'ai_suggested', 'unknown'
]);
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function fail(message) {
  throw new Error(`Invalid scene: ${message}`);
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function checkId(value, field) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) fail(`${field} must be a valid ID`);
}

function checkVector(value, length, field) {
  if (!Array.isArray(value) || value.length !== length || !value.every(Number.isFinite)) {
    fail(`${field} must contain ${length} finite numbers`);
  }
}

function checkTransform(transform, field) {
  if (!isObject(transform)) fail(`${field} must be an object`);
  checkVector(transform.translation, 3, `${field}.translation`);
  checkVector(transform.rotation, 4, `${field}.rotation`);
  checkVector(transform.scale, 3, `${field}.scale`);
  if (transform.scale.some((value) => Math.abs(value) < 1e-12)) {
    fail(`${field}.scale values must be non-zero`);
  }
  const norm = Math.hypot(...transform.rotation);
  if (!Number.isFinite(norm) || Math.abs(norm - 1) > 1e-3) {
    fail(`${field}.rotation must be a normalized quaternion`);
  }
}

function checkEvidence(evidence, field) {
  if (!isObject(evidence) || !EVIDENCE_STATES.has(evidence.status)) {
    fail(`${field}.status is invalid`);
  }
  if (evidence.sourceRefs !== undefined) {
    if (!Array.isArray(evidence.sourceRefs)) fail(`${field}.sourceRefs must be an array`);
    evidence.sourceRefs.forEach((id, index) => checkId(id, `${field}.sourceRefs[${index}]`));
  }
}

function checkFiniteTree(value, field, depth = 0) {
  if (depth > 32) fail(`${field} exceeds maximum nesting depth`);
  if (typeof value === 'number' && !Number.isFinite(value)) fail(`${field} contains a non-finite number`);
  if (Array.isArray(value)) {
    if (value.length > 100000) fail(`${field} contains an oversized array`);
    value.forEach((item, index) => checkFiniteTree(item, `${field}[${index}]`, depth + 1));
  } else if (isObject(value)) {
    for (const [key, item] of Object.entries(value)) {
      checkFiniteTree(item, `${field}.${key}`, depth + 1);
    }
  }
}

export function validateScene(scene) {
  if (!isObject(scene)) fail('root must be an object');
  if (scene.schemaVersion !== '0.1.0') fail('unsupported schemaVersion');
  checkId(scene.sceneId, 'sceneId');
  if (typeof scene.name !== 'string' || !scene.name.trim() || scene.name.length > 200) {
    fail('name must be a non-empty string up to 200 characters');
  }
  if (!isObject(scene.units) || !['m', 'mm', 'cm', 'in', 'ft'].includes(scene.units.length)
      || !['rad', 'deg'].includes(scene.units.angle)) fail('units are invalid');
  if (!isObject(scene.coordinateSystem)
      || !['right', 'left'].includes(scene.coordinateSystem.handedness)
      || !['X', 'Y', 'Z'].includes(scene.coordinateSystem.up)
      || !['+X', '-X', '+Y', '-Y', '+Z', '-Z'].includes(scene.coordinateSystem.forward)) {
    fail('coordinateSystem is invalid');
  }
  for (const field of ['entities', 'relationships', 'assets', 'materials']) {
    if (!Array.isArray(scene[field])) fail(`${field} must be an array`);
  }
  if (scene.revisions !== undefined && !Array.isArray(scene.revisions)) fail('revisions must be an array');
  if (scene.metadata !== undefined && !isObject(scene.metadata)) fail('metadata must be an object');
  if (scene.entities.length > 100000 || scene.relationships.length > 200000 || scene.assets.length > 100000 || scene.materials.length > 100000) {
    fail('scene exceeds entity, relationship or asset limits');
  }
  checkFiniteTree(scene, 'scene');

  const ids = new Set([scene.sceneId]);
  const addId = (id, field) => {
    checkId(id, field);
    if (ids.has(id)) fail(`duplicate ID: ${id}`);
    ids.add(id);
  };

  for (const [index, entity] of scene.entities.entries()) {
    const field = `entities[${index}]`;
    if (!isObject(entity)) fail(`${field} must be an object`);
    addId(entity.id, `${field}.id`);
    if (!ENTITY_KINDS.has(entity.kind)) fail(`${field}.kind is unsupported`);
    if (typeof entity.name !== 'string' || !entity.name.trim() || entity.name.length > 200) {
      fail(`${field}.name is invalid`);
    }
    checkTransform(entity.transform, `${field}.transform`);
    if (!isObject(entity.attributes)) fail(`${field}.attributes must be an object`);
    if (entity.attributes.quantity !== undefined) {
      if (!['assembly', 'part', 'fastener'].includes(entity.kind)) fail(`${field}.quantity is only valid on assemblies, parts and fasteners`);
      if (!Number.isSafeInteger(entity.attributes.quantity) || entity.attributes.quantity < 1 || entity.attributes.quantity > 1000000) {
        fail(`${field}.quantity must be a whole number between 1 and 1000000`);
      }
    }
    if (entity.attributes.fastenerSpecification !== undefined) {
      if (entity.kind !== 'fastener') fail(`${field}.fastenerSpecification is only valid on fastener entities`);
      const spec = entity.attributes.fastenerSpecification;
      if (!isObject(spec)) fail(`${field}.fastenerSpecification must be an object`);
      const allowed = new Set(['standard', 'threadDesignation', 'nominalDiameterMm', 'lengthMm', 'grade', 'finish']);
      for (const key of Object.keys(spec)) if (!allowed.has(key)) fail(`${field}.fastenerSpecification.${key} is unsupported`);
      const standards = ['ISO_4014', 'ISO_4762', 'ISO_4032', 'ISO_7380', 'DIN_933', 'DIN_912', 'ASME_B18_2_1', 'ASME_B18_2_2', 'OTHER', 'UNKNOWN'];
      if (spec.standard !== undefined && !standards.includes(spec.standard)) fail(`${field}.fastenerSpecification.standard is unsupported`);
      for (const key of ['threadDesignation', 'grade', 'finish']) {
        if (spec[key] !== undefined && (typeof spec[key] !== 'string' || !spec[key].trim() || spec[key].length > 64)) {
          fail(`${field}.fastenerSpecification.${key} is invalid`);
        }
      }
      if (spec.nominalDiameterMm !== undefined && (!Number.isFinite(spec.nominalDiameterMm) || spec.nominalDiameterMm <= 0 || spec.nominalDiameterMm > 1000)) {
        fail(`${field}.fastenerSpecification.nominalDiameterMm is invalid`);
      }
      if (spec.lengthMm !== undefined && (!Number.isFinite(spec.lengthMm) || spec.lengthMm <= 0 || spec.lengthMm > 10000)) {
        fail(`${field}.fastenerSpecification.lengthMm is invalid`);
      }
      if (Object.keys(spec).length === 0) fail(`${field}.fastenerSpecification cannot be empty`);
      const evidence = entity.attributeEvidence?.fastenerSpecification;
      if (!evidence) fail(`${field}.fastenerSpecification requires evidence provenance`);
      if (evidence.status === 'measured' && (!Array.isArray(evidence.sourceRefs) || evidence.sourceRefs.length === 0)) {
        fail(`${field}.fastenerSpecification measured evidence requires a linked source document`);
      }
    }
    if (entity.kind === 'annotation') {
      if (entity.parentId !== undefined) fail(`${field}.annotation cannot be part of the physical assembly hierarchy`);
      const note = entity.attributes;
      if (typeof note.text !== 'string' || !note.text.trim() || note.text.length > 1000) fail(`${field}.annotation text is invalid`);
      if (!['info', 'warning', 'critical'].includes(note.severity)) fail(`${field}.annotation severity is invalid`);
      if (!['open', 'resolved'].includes(note.status)) fail(`${field}.annotation status is invalid`);
      if (typeof note.createdAt !== 'string' || Number.isNaN(Date.parse(note.createdAt))) fail(`${field}.annotation createdAt is invalid`);
    }
    if (entity.parentId !== undefined) checkId(entity.parentId, `${field}.parentId`);
    for (const key of ['geometryRef', 'collisionGeometryRef']) {
      if (entity[key] !== undefined) checkId(entity[key], `${field}.${key}`);
    }
    if (entity.materialRefs !== undefined) {
      if (!Array.isArray(entity.materialRefs)) fail(`${field}.materialRefs must be an array`);
      entity.materialRefs.forEach((id, i) => checkId(id, `${field}.materialRefs[${i}]`));
    }
    if (entity.attributeEvidence !== undefined) {
      if (!isObject(entity.attributeEvidence)) fail(`${field}.attributeEvidence must be an object`);
      for (const [key, evidence] of Object.entries(entity.attributeEvidence)) {
        checkEvidence(evidence, `${field}.attributeEvidence.${key}`);
      }
    }
  }

  const entityById = new Map(scene.entities.map(entity => [entity.id, entity]));
  const annotationIds = new Set(scene.entities.filter(entity => entity.kind === 'annotation').map(entity => entity.id));

  for (const [index, relationship] of scene.relationships.entries()) {
    const field = `relationships[${index}]`;
    if (!isObject(relationship)) fail(`${field} must be an object`);
    addId(relationship.id, `${field}.id`);
    if (!RELATIONSHIP_KINDS.has(relationship.kind)) fail(`${field}.kind is unsupported`);
    checkId(relationship.from, `${field}.from`);
    checkId(relationship.to, `${field}.to`);
    if (relationship.from === relationship.to) fail(`${field} cannot relate an entity to itself`);
    if (relationship.kind === 'contains' && (annotationIds.has(relationship.from) || annotationIds.has(relationship.to))) fail(`${field} cannot contain an inspection annotation`);
    if (relationship.evidence !== undefined) checkEvidence(relationship.evidence, `${field}.evidence`);
  }

  for (const [index, material] of scene.materials.entries()) {
    const field = `materials[${index}]`;
    if (!isObject(material)) fail(`${field} must be an object`);
    addId(material.id, `${field}.id`);
    if (typeof material.name !== 'string' || !material.name.trim() || material.name.length > 200) fail(`${field}.name is invalid`);
    if (typeof material.baseColor !== 'string' || !/^#[a-fA-F0-9]{6}$/.test(material.baseColor)) fail(`${field}.baseColor is invalid`);
    if (!Number.isFinite(material.roughness) || material.roughness < 0 || material.roughness > 1) fail(`${field}.roughness must be between 0 and 1`);
    if (!Number.isFinite(material.metalness) || material.metalness < 0 || material.metalness > 1) fail(`${field}.metalness must be between 0 and 1`);
    if (material.textureRefs !== undefined && !Array.isArray(material.textureRefs)) fail(`${field}.textureRefs must be an array`);
    for (const ref of material.textureRefs ?? []) checkId(ref, `${field}.textureRefs`);
    if (material.evidence !== undefined) checkEvidence(material.evidence, `${field}.evidence`);
  }

  let totalEmbeddedSourceBytes = 0;
  for (const [index, asset] of scene.assets.entries()) {
    const field = `assets[${index}]`;
    if (!isObject(asset)) fail(`${field} must be an object`);
    addId(asset.id, `${field}.id`);
    if (!['geometry', 'texture', 'source_image', 'source_document', 'scan', 'video', 'other'].includes(asset.kind)) {
      fail(`${field}.kind is unsupported`);
    }
    if (typeof asset.uri !== 'string' || !asset.uri.trim() || asset.uri.length > 2048) fail(`${field}.uri is invalid`);
    if (typeof asset.mediaType !== 'string' || !asset.mediaType.trim() || asset.mediaType.length > 128) {
      fail(`${field}.mediaType is invalid`);
    }
    if (asset.sha256 !== undefined && !/^[a-fA-F0-9]{64}$/.test(asset.sha256)) fail(`${field}.sha256 is invalid`);
    if (asset.name !== undefined && (typeof asset.name !== 'string' || !asset.name.trim() || asset.name.length > 200 || asset.name.includes('/') || asset.name.includes('\\\\') || asset.name.includes('\0'))) {
      fail(`${field}.name is invalid`);
    }
    if (asset.embeddedData !== undefined) {
      if (asset.kind !== 'source_document' || !isObject(asset.embeddedData) || asset.embeddedData.encoding !== 'base64'
          || typeof asset.embeddedData.data !== 'string' || asset.embeddedData.data.length === 0 || asset.embeddedData.data.length > 2796204
          || asset.embeddedData.data.length % 4 !== 0
          || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(asset.embeddedData.data)) {
        fail(`${field}.embeddedData is invalid or exceeds the 2 MB source-document limit`);
      }
      const padding = asset.embeddedData.data.endsWith('==') ? 2 : asset.embeddedData.data.endsWith('=') ? 1 : 0;
      const decodedBytes = asset.embeddedData.data.length / 4 * 3 - padding;
      if (decodedBytes > 2 * 1024 * 1024) fail(`${field}.embeddedData exceeds the 2 MB per-document limit`);
      totalEmbeddedSourceBytes += decodedBytes;
      if (totalEmbeddedSourceBytes > 4 * 1024 * 1024) fail('embedded source documents exceed the 4 MB total scene limit');
    }
  }

  for (const [index, revision] of (scene.revisions ?? []).entries()) {
    const field = `revisions[${index}]`;
    if (!isObject(revision)) fail(`${field} must be an object`);
    addId(revision.id, `${field}.id`);
    if (typeof revision.createdAt !== 'string' || Number.isNaN(Date.parse(revision.createdAt))) {
      fail(`${field}.createdAt must be a date-time string`);
    }
    if (typeof revision.operation !== 'string' || !revision.operation.trim()) fail(`${field}.operation is required`);
    if (revision.parentRevisionId !== undefined) checkId(revision.parentRevisionId, `${field}.parentRevisionId`);
  }

  const annotationTargets = new Map();
  for (const relationship of scene.relationships) {
    if (relationship.kind !== 'references' || !annotationIds.has(relationship.from)) continue;
    const targets = annotationTargets.get(relationship.from) ?? [];
    targets.push(relationship.to);
    annotationTargets.set(relationship.from, targets);
  }
  for (const annotationId of annotationIds) {
    const targets = annotationTargets.get(annotationId) ?? [];
    if (targets.length !== 1) fail(`annotation ${annotationId} must reference exactly one target component`);
    const target = entityById.get(targets[0]);
    if (!target || !['part', 'fastener'].includes(target.kind)) fail(`annotation ${annotationId} must reference a part or fastener`);
  }

  const entityIds = new Set(scene.entities.map((entity) => entity.id));
  const assetIds = new Set(scene.assets.map((asset) => asset.id));
  const materialIds = new Set(scene.materials.map((material) => material.id));
  for (const [index, material] of scene.materials.entries()) {
    for (const ref of material.textureRefs ?? []) {
      if (!assetIds.has(ref)) fail(`materials[${index}] references unknown texture asset ${ref}`);
    }
    if (material.evidence?.sourceRefs) {
      for (const ref of material.evidence.sourceRefs) if (!assetIds.has(ref)) fail(`materials[${index}] evidence references unknown source asset ${ref}`);
    }
  }
  for (const [index, entity] of scene.entities.entries()) {
    if (entity.parentId !== undefined && !entityIds.has(entity.parentId)) {
      fail(`entities[${index}].parentId does not reference an entity`);
    }
    if (entity.parentId === entity.id) fail(`entities[${index}] cannot parent itself`);
    for (const key of ['geometryRef', 'collisionGeometryRef']) {
      if (entity[key] !== undefined && !assetIds.has(entity[key])) fail(`entities[${index}].${key} must reference an asset`);
    }
    for (const materialId of entity.materialRefs ?? []) {
      if (!materialIds.has(materialId)) fail(`entities[${index}] references unknown material ${materialId}`);
    }
    for (const evidence of Object.values(entity.attributeEvidence ?? {})) {
      for (const ref of evidence.sourceRefs ?? []) if (!assetIds.has(ref)) fail(`entities[${index}] evidence references unknown source asset ${ref}`);
    }
  }
  for (const [index, relationship] of scene.relationships.entries()) {
    if (!entityIds.has(relationship.from) || !entityIds.has(relationship.to)) {
      fail(`relationships[${index}] references an unknown entity`);
    }
  }

  const revisionIds = new Set((scene.revisions ?? []).map((revision) => revision.id));
  for (const [index, revision] of (scene.revisions ?? []).entries()) {
    if (revision.parentRevisionId !== undefined && !revisionIds.has(revision.parentRevisionId)) {
      fail(`revisions[${index}].parentRevisionId is unresolved`);
    }
  }
  const parentById = new Map(scene.entities.map((entity) => [entity.id, entity.parentId]));
  for (const entity of scene.entities) {
    const seen = new Set([entity.id]);
    let parentId = entity.parentId;
    while (parentId !== undefined) {
      if (seen.has(parentId)) fail(`parent hierarchy contains a cycle at ${parentId}`);
      seen.add(parentId);
      parentId = parentById.get(parentId);
    }
  }
  return scene;
}
