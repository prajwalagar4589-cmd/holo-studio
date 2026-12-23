# Manufacturing inspector and measurement

## Current implementation

- Select a scene component in the 3D view or component list.
- Calibrate the scene by entering the known real-world length of its longest side.
- Inspect X/Y/Z dimensions, the current rendered primitive's volume, material density and estimated mass.
- Preview independent X/Y/Z scale changes from 50% to 200%; apply them as one undoable scene revision or reset them.
- Save named variant snapshots in the current session. Each snapshot records scale, material, dimensions and mass and can be previewed before applying.
- Measure between two clicked surface points. The measurement line and endpoints are rendered in the scene.

## Calculation contract

Let (k) be millimetres per scene unit, obtained from the entered longest-side length divided by the original scene's longest axis-aligned extent. For the current truncated-cylinder primitive, with top diameter (d_t), bottom diameter (d_b), height (h), and axis scale factors (s_x,s_y,s_z):

[
V_{mm^3} = rac{pi h}{12}(d_t^2+d_td_b+d_b^2)s_xs_ys_zk^3
]

[
m_g = rac{V_{mm^3}}{1000}ho_{g/cm^3}
]

A point-to-point measurement uses Euclidean distance in scene coordinates multiplied by (k).

## Known limitations

- The current pen geometry is a collection of cylinders/frustums. The volume calculation is valid for those displayed primitives, not arbitrary imported or hollow CAD meshes.
- Material densities are reference estimates. No material grade, temperature, porosity or process variation is modelled.
- Manual calibration errors propagate directly into dimensions and cubically into volume/mass.
- Variants are in-memory only and disappear on reload.
- Scale previews do not perform stress, deflection, fit, tolerance, fatigue, thermal or manufacturability analysis.
- The feature is a foundation for the broader R&D workspace, not a claim of manufacturing readiness.


## Interaction and calibration follow-up

The stacked follow-up branch recalculates each saved variant's displayed dimensions and estimated mass from its stored scale/material using the current calibration factor. It also separates measurement clicks from orbit drags by capturing the initial pointer position and accepting the measurement only on pointer-up within a 5 px movement threshold. Unit tests cover the pure click/drag threshold; actual browser pointer-capture behaviour remains to be manually checked.
