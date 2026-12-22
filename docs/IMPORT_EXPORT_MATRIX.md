# Import and Export Interoperability Matrix

**Date:** 22 December 2026  
**Status:** Planning matrix based on currently inspected source; formats must be tested before being called supported.

## 1. Current evidence

| Format / path | Current status | Notes |
|---|---|---|
| Internal pen scene JSON | Prototype | Renderer-oriented array in `src/scene.mjs`; not yet the canonical project schema |
| GLB / glTF | Planned / investigate | Suitable first asset interchange candidate; actual import/export not verified in inspected React path |
| OBJ | Planned / investigate | Geometry-focused; material/scene hierarchy may be incomplete depending on source |
| STL | Planned / investigate | Mesh geometry; no native assembly hierarchy or rich material semantics |
| Floor-plan JSON | Partial in imported Claude path | Rectangular rooms and openings; schema differs from proposed semantic property scene |
| PNG / JPEG floor-plan image | Partial in imported Claude path | One-image route; local path expects ResPlan-style colours or configured vision provider |
| PDF floor plan | Not verified | Needs secure page extraction, OCR and scale handling |
| Video | Not implemented in inspected paths | Needs frame sampling, timestamps and privacy controls |
| Depth/LiDAR/point cloud scan | Not implemented in inspected paths | Need to choose a first supported device/file format and registration pipeline |

## 2. Format support policy

A format is not "supported" merely because a file picker accepts it. For each format, define:
- supported versions and extensions;
- units and axis conventions;
- geometry types;
- materials/textures;
- object hierarchy and stable IDs;
- metadata and provenance;
- size/complexity limits;
- unsupported features and warning behaviour;
- import validation;
- export fidelity;
- round-trip test fixtures.

## 3. Recommended order

1. Versioned internal scene JSON.
2. GLB/glTF import for the first representative manufacturing assets.
3. GLB/glTF export with geometry/material/transform validation.
4. OBJ and STL only where a pilot workflow needs them.
5. Floor-plan source import into the semantic property schema.
6. PDF, photo/video and scan support after benchmark and capture contracts are defined.

## 4. Round-trip tests

For every supported format:
- import a licensed fixture;
- compare object count, hierarchy, bounds, units and transforms;
- inspect material/texture preservation;
- export and re-import;
- compare geometry within a documented tolerance;
- verify provenance and unsupported-feature warnings;
- fuzz malformed files and oversized inputs;
- verify no embedded script or executable content runs.

## 5. Specialist-tool handoff

Holo Studio's initial role is visualization and concept editing. Export can hand geometry to Blender, CAD or CAE tools for detailed modelling and simulation. Do not imply that exporting a mesh validates mechanical strength, tolerances, structural safety or manufacturing readiness.
