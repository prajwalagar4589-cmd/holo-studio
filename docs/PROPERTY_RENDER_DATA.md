# Property Render Data Contract

**Status:** Implemented as renderer-neutral scene descriptors; not yet wired to the React Three Fiber viewport.

## Output

`buildPropertyRenderData(property, options)` separates the semantic property from its renderer. It returns:

- `floors` and optional `ceilings`: room polygon vertices in world coordinates with semantic room IDs and material IDs.
- `panels`: wall box descriptors split around openings, including vertical sill/head bands. Closed semantic doors become door panels; windows become glazing panels.
- `furniture`: optional box descriptors carrying source IDs and evidence labels (for example, AI-suggested).
- `materials`: a cloned material palette with base colours and PBR parameters from the source property.
- `warnings`: references to material IDs that are not present in the material palette.

Wall panel transforms include world position, dimensions and Y rotation. A renderer can map these descriptors to Three.js box meshes; floors/ceilings require polygon triangulation. The data builder does not create or download textures, generate photorealistic materials or run AI.

## Validation and provenance

The builder rejects invalid room polygons, non-positive wall dimensions, out-of-bounds/overlapping openings and invalid furniture dimensions. It does not silently scale geometry. Furniture evidence labels are passed through unchanged; suggested furniture must remain visually distinguishable in the UI.

## Verification

Unit tests cover room surfaces, material colours, wall splitting, glazing, closed doors, optional furniture, missing material warnings and malformed input. These tests do not verify visual quality, lighting, shadows, texture fidelity, frame rate or browser rendering.
