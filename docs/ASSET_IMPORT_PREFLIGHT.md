# Local asset import preflight

**Status:** Implemented preflight boundary; actual geometry loaders and viewport integration are not yet implemented.

## Accepted formats and current guardrails

- GLB: require the binary glTF magic, version 2 and exact declared byte length.
- glTF JSON: require asset version 2.0 and block external buffer/image URLs. Self-contained data/blob URIs are permitted by preflight.
- OBJ: require recognizable geometry records.
- STL: recognize the ASCII header; binary STL is accepted for content handoff but must be validated by the eventual parser.
- Maximum file size: 50 MB.
- Require a simple local filename and reject mismatched declared MIME types when a MIME type is supplied.

The preflight result records local-file provenance, explicitly unspecified units and a not-yet-parsed geometry status. It must not be interpreted as successful import.

## Security and correctness boundary

This module does not parse mesh geometry, execute embedded content, fetch external resources, hash assets, infer units, preserve hierarchy or validate transforms/topology. The actual loader must remain local-only, enforce triangle/vertex/node limits, reject malformed offsets and non-finite coordinates, preserve source node transforms, and surface unit ambiguity for user confirmation. glTF external URI support requires a separate reviewed multi-file import contract; it must not silently make network requests.

## Verification

Run `node --test tests/*.test.mjs`. Unit tests cover GLB header/version/length, self-contained and external-resource glTF, malformed JSON, file/path/size/MIME checks, and OBJ/STL signatures. Browser loader and real asset round-trip tests remain outstanding.
