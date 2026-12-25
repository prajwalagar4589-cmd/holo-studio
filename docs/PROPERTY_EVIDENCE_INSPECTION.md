# Local Property Evidence Inspection

**Status:** Browser-compatible metadata preflight, file-signature checks and SHA-256 hashing implemented; no upload/storage/provider integration.

## Flow

The caller selects a file and passes the File-like object, stable evidence ID and role to `inspectPropertyEvidenceFile`. The function enforces a per-file size cap, reads the bytes locally, checks supported signatures for PNG/JPEG/WebP/PDF, GLB/glTF JSON, OBJ and STL, compares detected MIME with a non-generic browser-declared MIME, and computes SHA-256 with Web Crypto.

The returned record can be passed to `createPropertyEvidenceManifest`, which applies role-specific MIME rules, file-count and aggregate-size limits, duplicate detection and provenance labels.

## Security limits

- Browser MIME metadata is not trusted; signature inspection is performed on bytes.
- This is format identification, not a full parser or malware scanner.
- PDF contents are not parsed; GLTF external resources and archive/package traversal are not resolved; OBJ/STL geometry is not validated here.
- The function reads the entire file into memory, so the configured size limit is important.
- No file is uploaded, stored or transmitted. A future upload flow must add explicit consent, private storage, deletion, server-side revalidation and provider-data controls.

## Verification

Tests use synthetic byte fixtures for image/PDF and supported 3D formats, then verify hash output, MIME mismatch rejection, invalid signatures, identifiers and size limits.
