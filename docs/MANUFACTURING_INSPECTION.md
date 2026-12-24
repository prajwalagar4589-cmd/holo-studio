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


## Nested canonical assembly hierarchy — 25 December 2026

- The manufacturing workspace now renders the canonical scene's `parentId` hierarchy recursively instead of flattening every part under one visual root. Nested assembly groups remain visible and their children are indented in source order.
- The renderer-independent `buildAssemblyTree` helper rejects duplicate IDs, unresolved parents, cycles and unreachable entities rather than silently hiding malformed components.
- The existing flat pen scene remains supported: its migrated assembly root simply renders one level of child parts.
- Current scope is inspection/navigation only. The UI does not yet create subassemblies, reparent parts, define mates/joints, solve constraints or perform motion simulation. Selection remains available for part entities; non-part entities are shown as structural labels.
- This is a step toward manufacturing assembly workflows, not a claim of CAD constraint solving or engineering validation.


## Safe assembly reparenting — 25 December 2026

The inspector now supports moving a selected part into another assembly or to the scene root. The command computes the old world transform and new parent's world transform, then derives a new local transform so the part does not jump when reparented. It rejects non-assembly parents, cycles and cases where preserving the transform would require shear. Changes are undoable scene revisions. Unit and browser coverage are pending CI; this is not a mate/joint or constraint solver.

Containment integrity is part of the reparent command: `parentId` and the canonical `contains` relationship are updated together; detaching removes stale containment, and attaching a previously top-level entity creates a unique relationship. This keeps the hierarchy graph consistent for downstream BOM/export workflows.
