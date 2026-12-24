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


## Undoable assembly reparenting — 25 December 2026

- The canonical scene command layer now supports `entity.reparent` for assembly, part and fastener entities. The new parent must be an assembly; the root can be selected explicitly with `parentId: null`.
- Reparenting updates the entity's `parentId` and its `contains` relationship together. Existing relationship evidence is preserved when possible; otherwise a unique relationship ID is generated.
- The command clones and validates the resulting scene. Self-parenting, unknown/non-assembly parents and ancestor cycles are rejected. Existing scene history makes the operation undoable.
- The manufacturing toolbar exposes a part reparent control. The initial UI supports moving selected parts between existing assemblies or to the top level; creating new subassemblies and reparenting assembly nodes are not yet exposed in the UI.


## Subassembly creation — 25 December 2026

- The canonical scene command layer now supports `assembly.create`, creating a new assembly with identity transform and optional existing assembly parent. A `contains` relationship is created with a collision-free ID when nested.
- The manufacturing toolbar exposes a create-subassembly action when a part is selected. The new group is created alongside the selected part under its current parent, then selected as the target for reparenting.
- Creation and reparenting are separate scene-history entries, so each action can be undone independently. The selected part can then be moved into the new group using the existing validated reparent command.
- This remains structural organization only. It does not infer mechanical function, mates, clearances or assembly constraints.


## Safe empty-assembly deletion — 25 December 2026

- The canonical scene command layer now supports `assembly.delete`, but only for empty assembly nodes. A non-empty assembly is rejected so child components cannot be orphaned or silently discarded.
- Containment relationships to/from the deleted empty assembly are removed. If non-containment relationships (for example, mates or references) still point to the assembly, deletion is rejected until those relationships are explicitly resolved.
- The manufacturing tree allows selecting assembly nodes. The Delete empty assembly action is enabled only when the selected assembly has no child entities; the existing scene history makes deletion undoable.
- This is conservative hierarchy cleanup, not a general cascade delete.


## Nested assembly reparenting — 25 December 2026

- The hierarchy toolbar now supports reparenting a selected assembly node as well as a part. Moving a subassembly moves its complete descendant hierarchy because child entities remain attached through their parent IDs.
- The target must be another assembly or top level. The command validator rejects self-parenting and ancestor cycles; a group cannot be moved beneath one of its own descendants.
- The same Undo history applies to assembly-node moves. This is a structural operation; it does not preserve or solve mechanical constraints because mate/joint authoring is not yet implemented.

Reparenting preserves the complete world matrix by converting between parent coordinate frames. If the new local transform cannot be represented as TRS without shear, the command is rejected. `parentId` and `contains` relationships are updated together. The UI can create subassemblies, move parts or whole subassemblies, delete empty assemblies and undo each structural change. This remains hierarchy management, not mechanical mate/joint solving or metrology.


## Draft hierarchy-aware BOM export — 25 December 2026

The manufacturing workspace can export a CSV BOM from canonical part and fastener entities. It includes part number, component, quantity, material, full hierarchy path, evidence status and entity IDs. Grouping occurs only when part number, component and material match; missing part numbers remain separate rows and are reported. CSV formula-like cells are neutralized. The export is a draft and does not infer cost, supplier, compliance or engineering approval. Validate against manually reviewed assemblies before production use.


## Evidence-aware BOM metadata — 25 December 2026

The selected part inspector can save part number and physical material metadata as undoable scene revisions. Part-number and material evidence are tracked independently. `measured` requires a linked source asset, but Holo Studio does not verify the source's contents or the truth of user-entered values. BOM export uses physical material metadata, includes both evidence columns, and marks grouped rows as `mixed` when provenance differs. Visual preview material is a separate what-if control.


## Per-component quantity semantics — 25 December 2026

A part or fastener may specify a positive integer `attributes.quantity` (default 1; maximum 1,000,000). The BOM sums these values when identical part number, component and physical material rows are grouped. This is a count of discrete units per modeled entity; it is not an assembly-level multiplier and must not be used for length, mass, area or volume. Those require separately typed units.


## Fasteners as first-class BOM components — 25 December 2026

Fastener entities are selectable in the assembly tree and use the same evidence-aware metadata editor as parts. Their part number, physical material, quantity and provenance flow into the BOM. Typed thread, standard, diameter, length, grade and finish fields are still pending and must be sourced explicitly; geometry alone cannot establish a fastener standard or grade.


## Nested assembly quantity semantics — 25 December 2026

An assembly may specify a positive integer `attributes.quantity` (default 1; maximum 1,000,000). Every descendant part/fastener's own quantity is multiplied by the quantity of each ancestor assembly. Nested assembly quantities compose multiplicatively. Invalid counts and products outside JavaScript's safe-integer range are rejected. These are discrete unit counts only—not stock length, area, mass, volume, yield or scrap calculations.


## Embedded manufacturing source evidence — 25 December 2026

Source documents can be attached to a scene as bounded `source_document` assets. Supported formats are PDF, PNG/JPEG/WebP, TXT/CSV/JSON, STEP and DXF; each file is limited to 2 MB and total embedded source data to 4 MB per scene. Upload validates file signatures or text structure, stores a SHA-256 digest, and download verifies the digest. Documents can be linked independently to part-number and material evidence; BOM CSV lists their names. A linked source cannot be detached until evidence is unlinked and saved. Hash verification proves byte integrity only—not authenticity, correctness or engineering approval.
