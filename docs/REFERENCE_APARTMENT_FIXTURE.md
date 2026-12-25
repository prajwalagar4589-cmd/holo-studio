# Reference Apartment Fixture

**Status:** Deterministic semantic fixture implemented for automated domain tests; renderer integration pending.  
**Date:** 22 December 2026

This synthetic four-room apartment is a shared reference input for geometry validation, room connectivity and first-person collision work. It contains living, kitchen, bedroom and bathroom spaces, metre dimensions, wall segments, explicit openings, colour/material definitions and AI-suggested furniture placeholders.

The fixture deliberately labels its dimensions as synthetic and furniture as `ai_suggested`. It is not based on a surveyed property, floor plan or scan and must never be shown as a real reconstruction.

## Intended use

- Regression tests for property geometry and wall/opening rules.
- Verify room reachability when a door is open or closed.
- Test collision boundaries and opening passage.
- Later render a furnished, full-colour walkthrough reference scene.
- Compare future AI reconstruction outputs against known ground-truth geometry and materials.

## Current gaps

No Three.js property renderer, PBR texture mapping, lighting quality presets, furniture collision, vertical navigation or source evidence overlays are wired to this fixture yet.
