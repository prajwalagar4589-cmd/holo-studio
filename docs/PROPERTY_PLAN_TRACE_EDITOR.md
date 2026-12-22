# Floor-plan tracing editor

**Status:** Manual, local-browser workflow implemented. It produces a validated geometric draft from user-traced room polygons and known dimensions. It is not AI plan recognition or photorealistic reconstruction.

## User workflow

1. Select a PNG, JPEG or WebP floor-plan image. The app checks the file signature and size locally before creating a browser object URL; no upload or AI request occurs.
2. In **Calibrate**, click two endpoints of a real dimension and enter its known length in metres. Add more observations when possible; conflicting scales are rejected instead of stretching the plan.
3. In **Trace rooms**, click the vertices around each room and close the polygon. Self-intersections, duplicate edges, zero-area shapes and points outside the source image are rejected. The first room becomes the default entry room; the user can change it.
4. Build the 3D draft. The plan-to-property builder creates metric room polygons and shared walls, including T-junction splitting.
5. In **Doors / windows**, select a generated wall, click the two endpoints of an opening on the source plan, choose door or window, and add it. Interior doors are only accepted on walls connecting exactly two rooms.
6. The same property draft is rendered in the full-colour property viewport. First-person walking starts at the selected entry room. Doors can be opened in the viewport to traverse between connected rooms.

## Evidence and privacy

- The source image is signature-checked and hashed locally.
- Tracing uses a browser object URL and in-memory state. No upload, server storage or AI provider is involved.
- The trace and generated draft are session-only; refresh/reload loses them.
- The image input for tracing currently accepts PNG/JPEG/WebP. PDF evidence can still be recorded in the evidence manifest but is not traceable in this editor.

## Geometry assumptions and limitations

- Room boundaries and door/window spans are manually traced by the user; no OCR, raster segmentation, symbol recognition or automatic room extraction exists.
- Scale is measured only from user-entered real dimensions. One observation is accepted; multiple observations are checked for agreement.
- Wall thickness and height, ceiling height, floor finish and opening vertical dimensions use defaults unless changed in later tooling.
- Exterior doors are not currently accepted as traversable doors; the controller starts inside the selected entry room.
- Furniture, stairs, ceiling/roof detail, plumbing/electrical systems, structural analysis and photo-based materials are not reconstructed.
- The viewport is a geometric draft with default materials, not a photorealistic scan reconstruction. It does not infer unseen surfaces from photos.

## Verification

Unit tests cover polygon validity, self-intersection, image bounds, scale measurement, conflicting calibration, adjacent versus overlapping rooms, metric property creation and coordinate transform round-tripping. Browser tracing, pointer ergonomics and real floor-plan accuracy still require manual review.


## CI update

GitHub Actions run #523 passed on the latest implementation: 104/104 Node tests, TypeScript/Vite build, scene-schema JSON validation and Python service tests. This does not include browser E2E, human tracing usability or validation against a real measured property.
