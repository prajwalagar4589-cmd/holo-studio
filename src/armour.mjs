// Provisional full-height armour blockout. All geometry is estimated and intentionally simple.
// Units: metres in the renderer; dimensions_mm are explicit scene metadata.
// This is NOT a screen-accurate mesh and must not be presented as millimetre-verified.
const MODEL_SCALE = 0.86;
const part = (id, size, position, shape = 'box', color = '#a51f28', extra = {}) => {
  const scaledSize = size.map(v => v * MODEL_SCALE);
  const scaledPosition = [position[0] * MODEL_SCALE, position[1] * MODEL_SCALE + 0.305, position[2] * MODEL_SCALE];
  return {
  id, size: scaledSize, position: scaledPosition, shape, color,
  dimensions_mm: scaledSize.map(v => Math.round(v * 1000)),
  dimension_status: 'estimated',
  source: 'procedural-blockout-2026-12-25',
  ...extra
  };
};

export const armour = [
  // Head and neck
  part('helmet-shell', [.23,.29,.25], [0,1.59,0], 'sphere', '#9d1f28'),
  part('helmet-faceplate', [.205,.17,.045], [0,1.55,.116], 'box', '#c99b3b'),
  part('neck-guard', [.19,.09,.18], [0,1.42,0], 'cylinder', '#9d1f28'),
  // Torso
  part('chest-shell', [.48,.43,.25], [0,1.19,0], 'box', '#a51f28'),
  part('back-shell', [.43,.39,.13], [0,1.2,-.17], 'box', '#8d1822'),
  part('abdomen-upper', [.34,.16,.2], [0,.91,0], 'box', '#a51f28'),
  part('abdomen-lower', [.32,.13,.19], [0,.78,0], 'box', '#8d1822'),
  part('arc-reactor-housing', [.15,.15,.035], [0,1.22,.145], 'cylinder', '#d9c27c'),
  // Arms — paired components
  part('left-shoulder', [.2,.2,.2], [-.34,1.36,0], 'sphere', '#b52832'),
  part('right-shoulder', [.2,.2,.2], [.34,1.36,0], 'sphere', '#b52832'),
  part('left-bicep', [.15,.31,.16], [-.39,1.13,0], 'cylinder', '#a51f28'),
  part('right-bicep', [.15,.31,.16], [.39,1.13,0], 'cylinder', '#a51f28'),
  part('left-elbow', [.16,.13,.16], [-.4,.94,0], 'sphere', '#c99b3b'),
  part('right-elbow', [.16,.13,.16], [.4,.94,0], 'sphere', '#c99b3b'),
  part('left-forearm', [.17,.31,.18], [-.41,.75,.015], 'cylinder', '#a51f28'),
  part('right-forearm', [.17,.31,.18], [.41,.75,.015], 'cylinder', '#a51f28'),
  part('left-hand', [.14,.13,.17], [-.41,.52,.035], 'sphere', '#c99b3b'),
  part('right-hand', [.14,.13,.17], [.41,.52,.035], 'sphere', '#c99b3b'),
  // Pelvis and legs
  part('pelvis-front', [.37,.19,.22], [0,.66,.02], 'box', '#c99b3b'),
  part('pelvis-back', [.36,.18,.17], [0,.66,-.13], 'box', '#8d1822'),
  part('left-thigh', [.19,.39,.22], [-.14,.39,0], 'cylinder', '#a51f28'),
  part('right-thigh', [.19,.39,.22], [.14,.39,0], 'cylinder', '#a51f28'),
  part('left-knee', [.18,.15,.2], [-.14,.17,.035], 'sphere', '#c99b3b'),
  part('right-knee', [.18,.15,.2], [.14,.17,.035], 'sphere', '#c99b3b'),
  part('left-shin', [.18,.35,.22], [-.14,-.08,0], 'cylinder', '#a51f28'),
  part('right-shin', [.18,.35,.22], [.14,-.08,0], 'cylinder', '#a51f28'),
  part('left-foot', [.19,.1,.32], [-.14,-.305,.055], 'box', '#c99b3b'),
  part('right-foot', [.19,.1,.32], [.14,-.305,.055], 'box', '#c99b3b')
];

export const armourMetadata = {
  schemaVersion: 1,
  name: 'Life-size Iron Man armour — procedural blockout',
  variant: 'Mark III (provisional visual direction; not yet approved)',
  height_mm: 1800,
  units: 'metres in scene; millimetres in dimensions_mm',
  accuracy: 'estimated blockout only',
  disclaimer: 'Not a movie-accurate or wearable fit model. Replace with rights-cleared reference geometry and validated measurements.'
};
