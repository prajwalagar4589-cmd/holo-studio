# First-Person Walkthrough Collision Core

**Status:** Implemented as a deterministic horizontal collision prototype; not yet connected to a rendered camera or floor-support system.  
**Date:** 22 December 2026

## Implemented behaviour

- Converts semantic wall segments into collision segments.
- Removes only opening spans explicitly marked traversable and open, with a low enough sill and sufficient head clearance for the configured player height.
- Treats closed doors, windows, unknown openings and undersized openings as solid.
- Models the player's horizontal footprint as a circle and expands wall collision by half the wall thickness.
- Uses movement substeps to reduce tunnelling and iterative overlap resolution to provide basic wall sliding.
- Uses elapsed movement distance, not frame count; a caller should supply frame-time-scaled displacement.

## Deliberate simplifications

This is not yet a production character controller. It does not implement floor polygon containment, vertical motion, stairs/ramps, door animation, furniture collision, room transition labels, camera look, pointer lock, or renderer integration. The circular horizontal proxy is not a full 3D capsule sweep. The current solver is intended for a single-storey reference-flat milestone.

## Input

The property uses metre units, wall endpoints as [x,z], positive wall thickness/height, and openings with offset/width measured along the wall. A doorway is passable only when `traversable: true`, `isOpen !== false`, sill height is at most 0.05 m and head height is at least the configured body height.

## Verification

```bash
npm test
npm run build
```

Automated tests cover wall blocking, open-door traversal, closed-door blocking, insufficient head clearance, wall sliding, collision segment splitting and invalid movement input. A passing unit test does not establish comfortable or physically accurate navigation in a rendered property.
