# Property Navigation Graph

**Status:** Implemented as a deterministic domain utility; not yet connected to the walkthrough renderer or movement controller.  
**Date:** 22 December 2026

## Purpose

The graph represents which rooms a person can reach through explicitly traversable openings. It is separate from camera movement and collision resolution, so a guided sales tour and a free-walk controller can share the same connectivity data.

## Rules

- Rooms become graph nodes.
- Only openings with `traversable: true` create edges.
- An opening with `isOpen: false` is excluded.
- The opening should identify two connected rooms through `connectsRoomIds`; the wall's `roomIds` can be used as a fallback.
- Unknown or malformed room pairs produce warnings rather than guessed connections.
- The graph reports isolated rooms and provides a breadth-first reachability query from a starting room.

## Important boundary

Graph reachability is not collision detection. A graph edge does not prove that the opening is wide or high enough for the configured player capsule, that the opening aligns with the wall, or that the geometry is accurate. Those checks belong to the geometry validator and navigation controller before a walkthrough is enabled.
