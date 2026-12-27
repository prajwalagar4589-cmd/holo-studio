// Layer modules for the property viewport: furniture, dimensions, room
// labels, navigation graph and evidence are separate toggles sharing one
// enable/disable/update contract. `createPropertyLayers()` returns the
// frozen defaults; `withLayerEnabled(layers, id, enabled)` returns a new
// state (the input is never mutated). The evidence layer additionally
// carries the current evidence manifest so its items can be drawn.

export const PROPERTY_LAYER_IDS = ['furniture', 'dimensions', 'roomLabels', 'navigationGraph', 'evidence'];

const DEFAULTS = {
  furniture: true,
  dimensions: false,
  roomLabels: true,
  navigationGraph: false,
  evidence: false,
};

export function createPropertyLayers(overrides = {}) {
  const layers = {};
  for (const id of PROPERTY_LAYER_IDS) {
    layers[id] = { enabled: overrides[id]?.enabled ?? DEFAULTS[id], ...(overrides[id]?.data ? { data: overrides[id].data } : {}) };
  }
  return layers;
}

export function withLayerEnabled(layers, id, enabled) {
  if (!PROPERTY_LAYER_IDS.includes(id)) throw new Error(`unknown property layer: ${id}`);
  return { ...layers, [id]: { ...(layers[id] ?? {}), enabled: Boolean(enabled) } };
}

export function isLayerEnabled(layers, id) {
  return Boolean(layers?.[id]?.enabled);
}

export function layerSummary(layers) {
  return PROPERTY_LAYER_IDS.map((id) => `${id}:${isLayerEnabled(layers, id) ? 'on' : 'off'}`).join(' ');
}
