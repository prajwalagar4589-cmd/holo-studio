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
  if (!['entity.translate', 'entity.rotate', 'entity.scale', 'entity.resize', 'entity.rename', 'entity.add', 'entity.remove', 'entity.duplicate'].includes(command.type)) throw new Error('Unsupported scene command');
  const next = structuredClone(scene);

  // entity.add appends one allowlisted mechanical primitive. Kept deliberately
  // narrow: fixed field set, fixed shapes, material must already exist in the
  // scene (or be auto-created below), holes must name a host entity.
  if (command.type === 'entity.add') {
    const allowedKeys = ['type', 'entity', 'material', 'hostId'];
    const unknown = Object.keys(command).filter((key) => !allowedKeys.includes(key));
    if (unknown.length) throw new TypeError(`entity.add contains unsupported fields: ${unknown.join(', ')}`);
    const spec = command.entity;
    if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new TypeError('entity must be an object');
    const specKeys = ['id', 'name', 'shape', 'size', 'position', 'material', 'parentId', 'hostId', 'scale'];
    const badSpec = Object.keys(spec).filter((key) => !specKeys.includes(key));
    if (badSpec.length) throw new TypeError(`entity contains unsupported fields: ${badSpec.join(', ')}`);
    if (typeof spec.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(spec.id)) throw new TypeError('entity.id must be a valid ID');
    if (next.entities.some((item) => item.id === spec.id)) throw new Error(`duplicate entity ID: ${spec.id}`);
    if (typeof spec.name !== 'string' || !spec.name.trim() || spec.name.trim().length > 200) throw new TypeError('entity.name must be a non-empty string up to 200 characters');
    const shape = spec.shape ?? 'frustum';
    const KNOWN_SHAPES = ['frustum', 'cylinder', 'box', 'sphere', 'plate', 'shaft', 'hole', 'slot'];
    if (!KNOWN_SHAPES.includes(shape)) throw new TypeError('Unknown primitive shape');
    const size = spec.size;
    if (!Array.isArray(size) || size.length !== 3 || !size.every((value) => Number.isFinite(value) && value > 0)) {
      throw new TypeError('entity.size must contain three positive finite numbers');
    }
    if ((shape === 'cylinder' || shape === 'shaft' || shape === 'hole') && Math.abs(size[0] - size[2]) > 1e-9) {
      throw new TypeError('Cylinder/shaft/hole diameter must match on both ends');
    }
    if (shape === 'slot' && Math.abs(size[0] - size[2]) > 1e-9) {
      throw new TypeError('Slot width must match on x and z');
    }
    if (shape === 'slot' && size[1] < size[0]) {
      throw new TypeError('Slot length (y) must be at least its width');
    }
    if (shape === 'sphere' && (Math.abs(size[0] - size[1]) > 1e-9 || Math.abs(size[1] - size[2]) > 1e-9)) {
      throw new TypeError('Sphere dimensions must use one diameter on all axes');
    }
    if (shape === 'plate' && Math.min(size[0], size[2]) < 4 * size[1]) {
      throw new TypeError('Plate must be thin: smallest face dimension must be at least 4x thickness');
    }
    const position = spec.position ?? [0, 0, 0];
    if (!Array.isArray(position) || position.length !== 3 || !position.every(Number.isFinite)) {
      throw new TypeError('entity.position must contain three finite numbers');
    }
    const rotation = spec.rotation ?? [0, 0, 0, 1];
    if (!Array.isArray(rotation) || rotation.length !== 4 || !rotation.every(Number.isFinite)
        || Math.abs(Math.hypot(...rotation) - 1) > 1e-3) {
      throw new TypeError('entity.rotation must be a normalized quaternion');
    }
    const scale = spec.scale ?? [1, 1, 1];
    if (!Array.isArray(scale) || scale.length !== 3 || !scale.every((value) => Number.isFinite(value) && value > 0)) {
      throw new TypeError('entity.scale must contain three positive finite numbers');
    }
    const parentId = spec.parentId;
    if (parentId !== undefined && !next.entities.some((item) => item.id === parentId)) throw new Error('Unknown parent entity');

    // Material: use an existing scene material by id/name, or create one from
    // the allowlisted catalogue so references always resolve after validation.
    const ALLOWED_MATERIALS = { ABS: '#336699', Nylon: '#88aacc', Polycarbonate: '#cfe8ff', Aluminium: '#b8c4cc', 'Stainless steel': '#9aa5ad', Brass: '#c9a84c' };
    const materialName = spec.material ?? command.material ?? 'ABS';
    const knownMaterial = next.materials.find((m) => m.id === materialName || m.name === materialName);
    if (typeof materialName !== 'string' || (!(materialName in ALLOWED_MATERIALS) && !knownMaterial)) {
      throw new TypeError('Unknown material');
    }
    let materialId = knownMaterial?.id;
    if (!materialId) {
      materialId = `material-${materialName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      let suffix = 2;
      const base = materialId;
      while (next.materials.some((m) => m.id === materialId)) materialId = `${base}-${suffix++}`;
      next.materials.push({
        id: materialId,
        name: materialName,
        baseColor: ALLOWED_MATERIALS[materialName],
        roughness: 0.55,
        metalness: 0,
        evidence: { status: 'ai_suggested', notes: `Created by entity.add from the allowlisted material catalogue (${materialName}).` }
      });
    }

    const attributes = {
      primitive: shape,
      shape,
      legacySize: [...size],
      material: materialName
    };
    if (shape === 'hole' || shape === 'slot') {
      const hostId = spec.hostId ?? command.hostId;
      if (typeof hostId !== 'string' || !hostId) throw new TypeError(shape === 'slot' ? 'slot entities must name a hostId referencing an existing entity' : 'hole entities must name a hostId referencing an existing entity');
      if (!next.entities.some((item) => item.id === hostId)) throw new Error('Unknown host entity');
      attributes.hostId = hostId;
      attributes.annotation = shape === 'slot' ? 'slot-marker' : 'hole-marker';
    }

    let seq = next.entities.length;
    next.entities.push({
      id: spec.id,
      kind: 'part',
      name: spec.name.trim(),
      ...(parentId !== undefined ? { parentId } : {}),
      transform: { translation: [...position], rotation: [...rotation], scale: [...scale] },
      materialRefs: [materialId],
      attributes,
      attributeEvidence: {
        legacySize: { status: 'ai_suggested', notes: 'Size supplied via entity.add; verify independently before manufacturing.' }
      }
    });
    if (parentId !== undefined) {
      next.relationships.push({ id: `rel-${spec.id}-parent-${seq}`, kind: 'contains', from: parentId, to: spec.id });
    }
    if (shape === 'hole' || shape === 'slot') {
      next.relationships.push({ id: `rel-${spec.id}-host-${seq}`, kind: 'hosted_by', from: spec.id, to: attributes.hostId });
    }
    return validateScene(next);
  }

  const entity = next.entities.find((item) => item.id === command.entityId);
  if (!entity) throw new Error('Unknown entity');

  if (command.type === 'entity.remove') {
    // Remove the entity, its subtree, and any relationships touching them.
    // Callers keep history, so removal is undoable from the UI.
    const removeIds = new Set([entity.id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const item of next.entities) {
        if (item.parentId && removeIds.has(item.parentId) && !removeIds.has(item.id)) { removeIds.add(item.id); grew = true; }
      }
    }
    next.entities = next.entities.filter((item) => !removeIds.has(item.id));
    next.relationships = next.relationships.filter((rel) => !removeIds.has(rel.from) && !removeIds.has(rel.to));
    // Markers hosted by a removed part lose their host: drop them too, so the
    // scene never points at a missing entity.
    for (const item of [...next.entities]) {
      const hostId = item.attributes?.hostId;
      if (hostId && removeIds.has(hostId)) { removeIds.add(item.id); }
    }
    next.entities = next.entities.filter((item) => !removeIds.has(item.id));
    next.relationships = next.relationships.filter((rel) => !removeIds.has(rel.from) && !removeIds.has(rel.to));
    return validateScene(next);
  }

  if (command.type === 'entity.duplicate') {
    // Deep-copy one entity with a fresh unique ID, offset position, and a
    // "copy" name. Relationships are not copied; markers keep their host only
    // while the host still exists in the original scene.
    const suffix = Math.random().toString(36).slice(2, 8);
    const newId = `${entity.id}-copy-${suffix}`;
    if (next.entities.some((item) => item.id === newId)) throw new Error('duplicate entity ID');
    const copy = structuredClone(entity);
    copy.id = newId;
    copy.name = `${entity.name} copy`.slice(0, 200);
    const t = copy.transform.translation;
    copy.transform.translation = [t[0] + 0.25, t[1], t[2] + 0.25];
    if (copy.attributes?.hostId && !next.entities.some((item) => item.id === copy.attributes.hostId)) {
      delete copy.attributes.hostId;
    }
    next.entities.push(copy);
    return validateScene(next);
  }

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
  } else if (command.type === 'entity.resize') {
    // Set absolute primitive size (canonical scenes carry it as attributes.legacySize).
    if (!Array.isArray(command.size) || command.size.length !== 3
        || !command.size.every((value) => Number.isFinite(value) && value > 0)) {
      throw new TypeError('size must contain three positive finite numbers');
    }
    entity.attributes = entity.attributes ?? {};
    entity.attributes.legacySize = [...command.size];
  } else if (command.type === 'entity.rename') {
    if (typeof command.name !== 'string' || !command.name.trim() || command.name.trim().length > 200) {
      throw new TypeError('name must be a non-empty string up to 200 characters');
    }
    entity.name = command.name.trim();
  } else {
    throw new Error('Unsupported scene command');
  }

  return validateScene(next);
}
