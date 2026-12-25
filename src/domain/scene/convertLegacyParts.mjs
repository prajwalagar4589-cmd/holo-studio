import { validateParts } from '../../scene.mjs';
import { validateScene } from './validateScene.mjs';

function safeId(value) {
  return String(value).replace(/[^A-Za-z0-9._:-]/g, '-');
}

/**
 * Bridge the current renderer-oriented pen array into the canonical scene draft.
 * This is a migration adapter, not a general CAD importer.
 */
export function convertLegacyPartsToScene(parts, sceneId = 'legacy-pen-scene') {
  validateParts(parts);
  const materialsByColor = new Map();
  const entities = [{
    id: 'legacy-assembly-root',
    kind: 'assembly',
    name: 'Imported legacy assembly',
    transform: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] },
    attributes: { sourceFormat: 'legacy-pen-array' }
  }];
  const relationships = [];

  parts.forEach((part, index) => {
    const partId = `legacy-part-${index}-${safeId(part.id)}`;
    const materialId = materialsByColor.get(part.color) ?? `legacy-material-${part.color.slice(1).toLowerCase()}`;
    if (!materialsByColor.has(part.color)) materialsByColor.set(part.color, materialId);

    entities.push({
      id: partId,
      kind: 'part',
      name: part.id,
      parentId: 'legacy-assembly-root',
      transform: {
        translation: [...part.position],
        rotation: [0, 0, 0, 1],
        scale: [...(part.scale ?? [1, 1, 1])]
      },
      materialRefs: [materialId],
      attributes: {
        primitive: part.shape ?? 'frustum',
        shape: part.shape ?? 'frustum',
        legacySize: [...part.size],
        sourcePartId: part.id,
        material: part.material ?? 'ABS',
        // Hole markers keep their host link through the bridge so the scene
        // stays self-describing after a service round-trip.
        ...(part.shape === 'hole' && part.host ? { hostId: `legacy-part-${parts.findIndex((p) => p.id === part.host)}-${safeId(part.host)}`, annotation: 'hole-marker' } : {})
      },
      attributeEvidence: {
        legacySize: {
          status: 'ai_suggested',
          notes: 'Illustrative dimensions from the legacy demo; not measured.'
        }
      }
    });
    relationships.push({
      id: `legacy-contains-${index}`,
      kind: 'contains',
      from: 'legacy-assembly-root',
      to: partId
    });
    if (part.shape === 'hole' && part.host) {
      const hostIndex = parts.findIndex((p) => p.id === part.host);
      if (hostIndex >= 0) {
        relationships.push({
          id: `legacy-hostedby-${index}`,
          kind: 'hosted_by',
          from: partId,
          to: `legacy-part-${hostIndex}-${safeId(part.host)}`
        });
      }
    }
  });

  const materials = [...materialsByColor.entries()].map(([color, id]) => ({
    id,
    name: `Legacy colour ${color}`,
    baseColor: color,
    roughness: 0.55,
    metalness: 0,
    evidence: {
      status: 'observed',
      notes: 'Copied from the legacy demo colour value; not a measured physical finish.'
    }
  }));

  return validateScene({
    schemaVersion: '0.1.0',
    sceneId,
    name: 'Legacy pen assembly',
    units: { length: 'm', angle: 'rad' },
    coordinateSystem: { handedness: 'right', up: 'Y', forward: '-Z' },
    entities,
    relationships,
    assets: [],
    materials,
    revisions: [],
    metadata: {
      migratedFrom: 'src/scene.mjs',
      note: 'Legacy demo geometry is illustrative and requires independent dimension verification.'
    }
  });
}
