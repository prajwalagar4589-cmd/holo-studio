// Shareable view links: floor, camera, view mode and selection encoded
// in the URL hash, e.g.
//   #/property?floor=1&cam=4.5,8.5,11&mode=blueprint&sel=living&layers=furniture,roomLabels
// Works for built-in scenes with no extra payload. For imported projects
// the hash still works, but the project itself must be opened separately
// (the hash stores view state only, never project geometry).
//
// The property id is included so a link names its scene honestly:
// `#/property?id=<propertyId>&...`. Receivers should ignore unknown ids
// rather than pretending they loaded a different property.

export function parsePropertyViewHash(hash) {
  if (typeof hash !== 'string') return null;
  const match = hash.match(/^#\/property\?(.+)$/);
  if (!match) return null;
  const params = new URLSearchParams(match[1]);
  const view = {};
  const id = params.get('id');
  if (id) view.propertyId = id;
  const floor = Number(params.get('floor'));
  if (params.has('floor') && Number.isFinite(floor)) view.floor = floor;
  const camRaw = params.get('cam');
  if (camRaw) {
    const cam = camRaw.split(',').map(Number);
    if (cam.length === 3 && cam.every(Number.isFinite)) view.camera = cam;
  }
  const mode = params.get('mode');
  if (mode && ['realistic', 'blueprint', 'clay', 'seeThrough'].includes(mode)) view.visualMode = mode;
  const sel = params.get('sel');
  if (sel) view.selection = sel;
  const layers = params.get('layers');
  if (layers) view.layers = layers.split(',').filter(Boolean);
  const walk = params.get('walk');
  if (walk === '1' || walk === '0') view.walkMode = walk === '1';
  return view;
}

export function buildPropertyViewHash(view) {
  const params = new URLSearchParams();
  if (view.propertyId) params.set('id', view.propertyId);
  if (Number.isFinite(view.floor)) params.set('floor', String(view.floor));
  if (Array.isArray(view.camera) && view.camera.length === 3 && view.camera.every(Number.isFinite)) {
    params.set('cam', view.camera.map((v) => Number(v).toFixed(2)).join(','));
  }
  if (view.visualMode) params.set('mode', view.visualMode);
  if (view.selection) params.set('sel', view.selection);
  if (Array.isArray(view.layers) && view.layers.length) params.set('layers', view.layers.join(','));
  if (view.walkMode != null) params.set('walk', view.walkMode ? '1' : '0');
  const query = params.toString();
  return query ? `#/property?${query}` : '#/property';
}
