# Holo Studio Project File Format

**Status:** Version 1 implementation in `src/projectStore.mjs`.

## Purpose

A portable local project file allows a user to save the manufacturing workspace and reopen it later without a cloud account or remote upload.

## Envelope

- `format`: `holo-studio-project`
- `schemaVersion`: integer, currently `1`
- `savedAt`: ISO timestamp
- `scene.parts`: validated scene part records from the current scene model
- `workspace`: current selection, assembled/exploded state, calibration reference, named variants, completed measurements and build-envelope values

## Safety and validation

- Input JSON is limited to 10 MB.
- Unknown formats and schema versions are rejected.
- Part IDs must be unique and scene vectors finite; sizes must be positive.
- Selected part and variant references must resolve to a part in the document.
- Variant IDs and measurement IDs must be unique positive integers.
- Materials must exist in the application's allowlisted material table.
- Calibration must be between 1 and 5000 mm.
- Measurement endpoints must be finite 3D vectors and measurement length positive.
- Non-empty build-envelope values must be finite positive numbers.
- Validation completes before the UI replaces its active scene.

## Version 1 limitations

- Stores the current supported scene representation, not arbitrary CAD/B-rep data.
- Does not embed imported GLB/OBJ/STL binary assets.
- Does not persist browser camera position, undo history, pending first measurement point, or the last prototype-check result.
- Does not provide cloud sync, collaboration, encryption-at-rest or automatic browser refresh recovery.
- Opening a project creates a new undo-history baseline.

## Verification

Run `npm test` for project document unit tests and `npm run build` for TypeScript/Vite validation. Browser-level file picker/download testing remains a separate acceptance test.
