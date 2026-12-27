# Portable Project Format

**Status:** Implemented locally in `src/domain/scene/portableProject.mjs`.

## Purpose

A `.holo.zip` file preserves the validated canonical scene, the original imported mesh file and safe, validated assembly-node overrides. It works locally without a cloud account or remote upload.

## ZIP entries

- `manifest.json` — strict format/version and asset metadata.
- `scene.holo-scene.json` — canonical versioned scene document.
- `assets/source.<ext>` — optional original GLB, self-contained glTF, OBJ or STL bytes.

The package is subject to the limits in `src/projectPackage.mjs` (60 MB total, 50 MB per asset entry).

## Manifest versions

### Version 1

Version 1 contains `format`, `version`, `scenePath` and `asset`. It remains readable for backward compatibility. Version 1 did not persist imported-node overrides.

### Version 2

Version 2 adds `assetOverrides`, an array of strictly validated node changes. Each entry uses a slash-separated child-index path from the imported asset root and may contain:
- `visible` — boolean visibility override;
- `position` — finite local position vector;
- `rotationDeg` — finite local Euler rotation in degrees;
- `scale` — strictly positive finite local scale vector.

Unknown fields, duplicate paths, unsafe paths, invalid vectors and more than 5,000 overrides are rejected. Overrides require an attached imported asset. The workspace exposes these fields through the selected-component transform editor; transform, visibility, isolate and reset changes share an undo/redo snapshot history.

## Integrity and restore order

1. Validate ZIP entry set and manifest.
2. Validate canonical scene JSON.
3. Validate asset filename, extension, size and SHA-256 format.
4. Verify the original asset bytes against the manifest SHA-256.
5. Load the asset locally.
6. Apply validated overrides to the matching child-index paths.
7. Only then replace the active project state.

If an override path no longer exists in the asset hierarchy, restore fails instead of silently applying it to a different node.

## What this package does not do

- It does not rewrite or export modified GLB/OBJ/STL geometry.
- It does not store a CAD/B-rep feature tree, parametric constraints, joints or simulation state.
- It does not persist camera position, undo history or active gesture state.
- It does not encrypt the file; users are responsible for protecting exported project files.
- It does not validate engineering tolerances or certify manufacturing suitability.

Scene-only JSON remains available but does not include the imported binary asset or its node overrides.
