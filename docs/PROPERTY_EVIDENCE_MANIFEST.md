# Property Evidence Manifest

**Status:** Metadata contract and validation implemented; browser upload UI, byte hashing/sniffing, storage and AI processing are not implemented.

## Evidence roles

- `floor_plan`: JPEG, PNG, WebP or PDF.
- `photo`: JPEG, PNG or WebP.
- `scan`: GLB, glTF JSON, OBJ or STL MIME types.

The manifest records a stable ID, safe basename, role, MIME type, byte size, SHA-256 digest and provenance label. Default limits are 40 files, 100 MiB per file and 500 MiB total. Duplicate content hashes are surfaced as warnings rather than silently discarded.

## Security boundary

The manifest function accepts metadata only. The upload adapter must independently read the bytes, compute SHA-256 and sniff the actual file signature before calling it; browser-supplied MIME metadata is not proof of content. The manifest does not upload, parse, store or transmit files. PDF extraction, GLTF external-resource handling, malware scanning, archive-bomb protection, user consent and deletion controls remain required before production use.

## Evidence semantics

A user-uploaded file is recorded as observed evidence, not as proof that every geometric feature inside it is measured. Derived dimensions, inferred surfaces and AI-suggested furnishing must receive their own attribute-level provenance in the reconstructed property scene. A floor plan cannot establish unseen finishes or vertical dimensions by itself.

## Verification

Unit tests cover role/MIME allowlists, safe filenames, SHA-256 format, count/per-file/aggregate limits, duplicate IDs/content, immutability and manifest timestamps.
