# Import and Export Interoperability Matrix

**Date:** 22 December 2026  
**Status:** Updated 24 December 2026 from the integrated React application and automated tests; import support does not imply native-format export or CAD fidelity.

## 1. Current evidence

| Format / path | Current status | Notes |
|---|---|---|
| Canonical scene JSON | Implemented, version 1 | Validated scene document; scene-only JSON intentionally does not embed imported binary assets |
| GLB / self-contained glTF | Import implemented | Local import, mesh hierarchy, inspection, source provenance; external-resource glTF dependencies are not supported. Portable `.holo.zip` preserves original bytes and SHA-256. No native GLB export yet |
| OBJ | Import implemented | Local geometry import and hierarchy inspection; material fidelity is limited; no OBJ export |
| STL | Import implemented | Local mesh import; source units require user calibration; no native assembly semantics or STL export |
| Floor-plan semantic geometry | Implemented prototype | User-traced room polygons, measured scale and manual opening annotations generate a navigable single-floor draft |
| PNG / JPEG floor-plan image | Partial, local workflow | Manual tracing/calibration and optional local Gemma room-outline suggestions; not automatic photo-to-3D reconstruction |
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

## 3. Portable project package

The `.holo.zip` package uses a versioned manifest and contains the canonical scene JSON plus an optional original imported GLB/glTF/OBJ/STL asset. The asset entry includes its filename, byte length and SHA-256 digest. Manifest version 2 also stores validated child-index-path visibility/transform overrides for imported assembly nodes; version 1 packages remain readable. The original source file is never rewritten. See [Portable Project Format](PORTABLE_PROJECT_FORMAT.md).

## 4. Recommended order

1. Versioned internal scene JSON.
2. GLB/glTF import for the first representative manufacturing assets.
3. GLB/glTF export with geometry/material/transform validation.
4. OBJ and STL only where a pilot workflow needs them.
5. Floor-plan source import into the semantic property schema.
6. PDF, photo/video and scan support after benchmark and capture contracts are defined.

## 5. Round-trip tests

For every supported format:
- import a licensed fixture;
- compare object count, hierarchy, bounds, units and transforms;
- inspect material/texture preservation;
- export and re-import;
- compare geometry within a documented tolerance;
- verify provenance and unsupported-feature warnings;
- fuzz malformed files and oversized inputs;
- verify no embedded script or executable content runs.

## 6. Specialist-tool handoff

Holo Studio's initial role is visualization and concept editing. Export can hand geometry to Blender, CAD or CAE tools for detailed modelling and simulation. Do not imply that exporting a mesh validates mechanical strength, tolerances, structural safety or manufacturing readiness.


## Calibrated GLB export — 24 December 2026

The manufacturing workspace now exports a calibrated binary GLB for imported assets after a user supplies a known longest bounding-box extent. It converts source-local coordinates to glTF metres on a clone, exports visible mesh nodes and preserves current node transforms. Hidden nodes are omitted. The visual section plane is not baked. This is mesh interchange only; it does not produce STEP, native CAD features, constraints or engineering validation. Browser E2E is pending for the new exporter.
