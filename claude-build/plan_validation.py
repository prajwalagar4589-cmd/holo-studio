"""Conservative geometry checks for Holo Studio's rectangular room-plan schema.

This is a sanity checker, not a building-code, architectural, structural, or
survey validation system. Coordinates and dimensions are metres.
"""
from __future__ import annotations

import math

SIDES = {"N", "S", "E", "W"}
OPENING_TYPES = {"door", "window", "open"}
MAX_ABS_COORDINATE_M = 1000.0
MAX_ROOM_DIMENSION_M = 100.0
EPSILON = 1e-6


def _number(value, field: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{field} must be a number")
    value = float(value)
    if not math.isfinite(value):
        raise ValueError(f"{field} must be finite")
    return value


def validate_plan(plan: dict) -> dict:
    """Validate room rectangles and opening bounds; return the original plan."""
    if not isinstance(plan, dict):
        raise ValueError("plan must be an object")
    rooms = plan.get("rooms")
    if not isinstance(rooms, list) or not rooms:
        raise ValueError("plan must contain a non-empty rooms list")

    rectangles = []
    for index, room in enumerate(rooms):
        prefix = f"rooms[{index}]"
        if not isinstance(room, dict):
            raise ValueError(f"{prefix} must be an object")
        name = room.get("name")
        if not isinstance(name, str) or not name.strip():
            raise ValueError(f"{prefix}.name must be a non-empty string")

        x = _number(room.get("x"), f"{prefix}.x")
        z = _number(room.get("z"), f"{prefix}.z")
        width = _number(room.get("w"), f"{prefix}.w")
        depth = _number(room.get("d"), f"{prefix}.d")
        if width <= 0 or depth <= 0:
            raise ValueError(f"{prefix} width and depth must be positive")
        if width > MAX_ROOM_DIMENSION_M or depth > MAX_ROOM_DIMENSION_M:
            raise ValueError(f"{prefix} dimensions exceed the sanity limit")
        if max(abs(x), abs(z), abs(x + width), abs(z + depth)) > MAX_ABS_COORDINATE_M:
            raise ValueError(f"{prefix} coordinates exceed the sanity limit")

        rectangles.append((x, z, x + width, z + depth, index))

        openings = room.get("openings", [])
        if not isinstance(openings, list):
            raise ValueError(f"{prefix}.openings must be a list")
        for oi, opening in enumerate(openings):
            op = f"{prefix}.openings[{oi}]"
            if not isinstance(opening, dict):
                raise ValueError(f"{op} must be an object")
            side = opening.get("side")
            kind = opening.get("type")
            if side not in SIDES:
                raise ValueError(f"{op}.side must be one of N, S, E, W")
            if kind not in OPENING_TYPES:
                raise ValueError(f"{op}.type must be door, window, or open")
            at = _number(opening.get("at"), f"{op}.at")
            span = _number(opening.get("w"), f"{op}.w")
            wall_length = width if side in ("N", "S") else depth
            if at < -EPSILON or span <= 0 or at + span > wall_length + EPSILON:
                raise ValueError(f"{op} falls outside its room wall")

    # Axis-aligned rooms may share edges, but their interiors must not overlap.
    rectangles.sort(key=lambda r: r[0])
    active = []
    for rect in rectangles:
        x0, z0, x1, z1, idx = rect
        active = [other for other in active if other[2] > x0 + EPSILON]
        for other in active:
            ox0, oz0, ox1, oz1, oi = other
            overlap_x = min(x1, ox1) - max(x0, ox0)
            overlap_z = min(z1, oz1) - max(z0, oz0)
            if overlap_x > EPSILON and overlap_z > EPSILON:
                raise ValueError(f"rooms[{idx}] overlaps rooms[{oi}]")

        active.append(rect)

    return plan
