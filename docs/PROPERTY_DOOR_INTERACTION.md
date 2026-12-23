# Property Door Interaction Prototype

**Status:** Implemented in the synthetic reference apartment; browser E2E and ergonomic testing remain.

## Behaviour

The property viewport carries a set of open door IDs. Clicking a rendered closed door panel or using the toolbar toggles its semantic `isOpen` state. The property render data is rebuilt from the updated semantic property, so the closed door panel disappears when opened and returns when closed.

The same property state is passed to the first-person controller. The collision core removes a door span only when it is explicitly traversable, open, low-sill and tall enough for the configured body height. The room connectivity graph also excludes closed doors. The first-person unit test verifies that an explicitly opened annotated door allows movement from the kitchen into the bathroom.

## Limits

- The current control is an instantaneous open/close toggle, not an animated door with hinge constraints or handle interaction.
- It is demonstrated on the synthetic bathroom door. The generic annotation pipeline supports additional traced doors.
- No automatic opening state is inferred from source images.
- Browser pointer interaction, mobile/touch controls and real property testing remain.

## Verification

GitHub Actions run #436 passed for the viewport integration commit, including unit tests, TypeScript/Vite build, schema validation and Python service tests.
