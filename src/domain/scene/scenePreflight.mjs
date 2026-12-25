// Assembly preflight on the CANONICAL scene (PR #16 model): STEP-style
// advisory checks before export/manufacturing. Pure and renderer-independent.
// Schema-invalid scenes are reported by validateScene elsewhere; this module
// assumes a validated scene and looks for engineering-quality issues:
// unassigned materials, inferred/AI sizes, thin features, missing provenance.

const EPS = 1e-9;

function entityAabb(entity) {
  const size = entity.attributes?.legacySize;
  const c = entity.transform.translation;
  const s = entity.transform.scale;
  if (!Array.isArray(size) || !Array.isArray(c)) return null;
  const ext = [0, 1, 2].map((a) => size[a] * Math.abs(s?.[a] ?? 1));
  return { min: ext.map((e, a) => c[a] - e / 2), max: ext.map((e, a) => c[a] + e / 2) };
}

function overlapFraction(a, b) {
  let vol = 1;
  const dims = (box) => [0, 1, 2].reduce((acc, ax) => acc * (box.max[ax] - box.min[ax]), 1);
  for (let ax = 0; ax < 3; ax++) {
    const o = Math.min(a.max[ax], b.max[ax]) - Math.max(a.min[ax], b.min[ax]);
    if (o <= EPS) return 0;
    vol *= o;
  }
  return vol / Math.min(dims(a), dims(b));
}

/**
 * Run preflight checks on a canonical scene.
 * Returns { issues: [{level, code, entityId?, message}], summary: {errors, warnings, ready} }.
 */
export function preflightScene(scene, { strict = false } = {}) {
  const issues = [];
  const err = (code, message, entityId) => issues.push({ level: 'error', code, message, ...(entityId ? { entityId } : {}) });
  const warn = (code, message, entityId) => issues.push({ level: 'warning', code, message, ...(entityId ? { entityId } : {}) });

  if (!scene || !Array.isArray(scene.entities) || scene.entities.length === 0) {
    return { issues: [{ level: 'error', code: 'empty-scene', message: 'Scene has no entities.' }], summary: { errors: 1, warnings: 0, ready: false } };
  }
  const parts = scene.entities.filter((e) => e.kind === 'part');
  const shapeOf = (p) => p.attributes?.shape ?? 'frustum';
  const isMarker = (p) => ['hole', 'slot'].includes(shapeOf(p));
  const hostParts = parts.filter((p) => !isMarker(p));
  const materialIds = new Set((scene.materials ?? []).map((m) => m.id));
  const lengthUnit = scene.units?.length ?? 'm';

  for (const part of parts) {
    if (!Array.isArray(part.materialRefs) || part.materialRefs.length === 0) {
      warn('unassigned-material', `"${part.name}": no material assigned — mass/cost estimates unavailable.`, part.id);
    } else {
      for (const ref of part.materialRefs) {
        if (!materialIds.has(ref)) err('unknown-material-ref', `"${part.name}": material reference "${ref}" is not in the scene.`, part.id);
      }
    }

    const size = part.attributes?.legacySize;
    if (!Array.isArray(size) || size.some((n) => !Number.isFinite(n) || n <= 0)) {
      err('bad-geometry', `"${part.name}": legacySize must be three positive numbers.`, part.id);
    } else {
      const thin = size.some((d) => d > 0 && d < 0.0005); // <0.5mm in metre scenes
      if (thin) warn('thin-feature', `"${part.name}": a dimension is very small (${size.map((d) => d.toFixed(4)).join(' × ')} ${lengthUnit}) — check it prints/machines.`, part.id);
      const huge = size.some((d) => d > 1000);
      if (huge) warn('oversize', `"${part.name}": a dimension exceeds 1000 ${lengthUnit} — likely a units mistake.`, part.id);
    }

    if (isMarker(part)) {
      // A hole marker is not solid geometry: it must sit inside a host part,
      // carry a named host, and be flagged as a manufacturing annotation.
      const hostId = part.attributes?.hostId;
      const markerCentre = part.transform.translation;
      const insideHost = Array.isArray(size) && hostParts.some((host) => {
        const hs = host.attributes?.legacySize;
        if (!Array.isArray(hs)) return false;
        const hc = host.transform.translation;
        return [0, 1, 2].every((a) => Math.abs(markerCentre[a] - hc[a]) <= hs[a] / 2);
      });
      const kindLabel = shapeOf(part) === 'slot' ? 'slot' : 'hole';
      if (!insideHost) err('hole-outside-host', `"${part.name}": ${kindLabel} marker centre is not inside any solid part.`, part.id);
      if (!hostId) warn('hole-no-host', `"${part.name}": ${kindLabel} marker does not name its host part (attributes.hostId).`, part.id);
      else if (!scene.entities.some((e) => e.id === hostId)) err('hole-unknown-host', `"${part.name}": hostId "${hostId}" does not reference a scene entity.`, part.id);
    }

    const evidence = part.attributeEvidence?.legacySize;
    if (evidence && evidence.status === 'ai_suggested') {
      warn('inferred-geometry', `"${part.name}": dimensions are AI-suggested/illustrative, not measured. Verify before manufacturing.`, part.id);
    }
    if (!evidence) {
      warn('missing-provenance', `"${part.name}": no size provenance recorded.`, part.id);
    }
  }

  // Hole/slot markers are annotations on hosts, not solid parts: exclude
  // them from solid/solid interpenetration so correct markers never clash.
  const boxes = parts.filter((p) => !isMarker(p)).map((p) => ({ part: p, box: entityAabb(p) })).filter((x) => x.box);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const frac = overlapFraction(boxes[i].box, boxes[j].box);
      if (frac > 0.95) {
        warn('nested-overlap', `"${boxes[i].part.name}" largely contains / is contained in "${boxes[j].part.name}" (${Math.round(frac * 100)}% overlap). Confirm this nesting is intended.`);
      } else if (frac > 0.15) {
        (strict ? err : warn)('interpenetration', `"${boxes[i].part.name}" and "${boxes[j].part.name}" interpenetrate (${Math.round(frac * 100)}% of the smaller part's volume). Adjust positions or confirm clearance.`);
      }
    }
  }

  const errors = issues.filter((x) => x.level === 'error').length;
  return { issues, summary: { errors, warnings: issues.length - errors, ready: errors === 0 } };
}
