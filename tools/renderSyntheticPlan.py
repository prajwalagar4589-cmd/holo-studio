#!/usr/bin/env python3
"""Render one synthetic floor plan (ground-truth JSON) to a PNG line drawing.

Input : a ground-truth JSON written by tools/syntheticDataset.mjs
Output: a clean top-down architectural-style plan image:
  - walls drawn as double lines offset by wall thickness (outer 0.18 m,
    interior 0.12 m), with door/window gaps cut into them
  - door swings (arc + leaf), window glazing lines
  - room labels + filled size dimensions (e.g. "3.42 x 2.80")
  - outer dimension lines with tick marks and overall length labels

Pillow only (no numpy needed). Deterministic: same JSON -> same pixels.
A tiny built-in 5x7 bitmap font keeps this dependency-free.
"""
import json
import math
import sys

# ---------------------------------------------------------------- 5x7 font
# Each glyph: 7 rows of 5 bits. Covers A-Z 0-9 and . x : - ( ) / space.
FONT = {
    'A': [0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11], 'B': [0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E],
    'C': [0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E], 'D': [0x1E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1E],
    'E': [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F], 'F': [0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10],
    'G': [0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F], 'H': [0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11],
    'I': [0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E], 'J': [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0C],
    'K': [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11], 'L': [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F],
    'M': [0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11], 'N': [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
    'O': [0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E], 'P': [0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10],
    'Q': [0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D], 'R': [0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11],
    'S': [0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E], 'T': [0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
    'U': [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E], 'V': [0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04],
    'W': [0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x11], 'X': [0x11, 0x0A, 0x04, 0x04, 0x04, 0x0A, 0x11],
    'Y': [0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04], 'Z': [0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F],
    '0': [0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E], '1': [0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E],
    '2': [0x0E, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1F], '3': [0x1F, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0E],
    '4': [0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02], '5': [0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E],
    '6': [0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E], '7': [0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
    '8': [0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E], '9': [0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C],
    '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x0C, 0x0C], 'x': [0x00, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x00],
    ':': [0x00, 0x0C, 0x0C, 0x00, 0x0C, 0x0C, 0x00], '-': [0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00],
    '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02], ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
    '/': [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10], ' ': [0, 0, 0, 0, 0, 0, 0],
}
CHAR_W = 6  # 5 px glyph + 1 px spacing, scaled by `scale`


def draw_text(draw, x, y, text, scale, fill):
    """Draw text with its top-left at (x, y); returns pixel width consumed."""
    cx = x
    for ch in text.upper():
        glyph = FONT.get(ch, FONT[' '])
        for row in range(7):
            bits = glyph[row]
            for col in range(5):
                if bits & (0x10 >> col):
                    px = cx + col * scale
                    py = y + row * scale
                    draw.rectangle([px, py, px + scale - 1, py + scale - 1], fill=fill)
        cx += CHAR_W * scale
    return cx - x


def text_width(text, scale):
    return len(text) * CHAR_W * scale - scale


# ---------------------------------------------------------------- geometry

def lerp(a, b, t):
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]


def offset_point(p, direction, dist):
    return [p[0] + direction[0] * dist, p[1] + direction[1] * dist]


def normal_of(seg_start, seg_end):
    dx, dy = seg_end[0] - seg_start[0], seg_end[1] - seg_start[1]
    length = math.hypot(dx, dy) or 1.0
    return [-dy / length, dx / length]


def wall_pieces_for_span(start, end, openings_on_wall, thickness_m, ppm):
    """Return list of (a, b) pixel segments of wall centreline pieces to draw.

    Openings cut gaps into the wall; the renderer draws each remaining piece
    as two parallel lines (thickness apart) plus end caps.
    """
    length_m = math.hypot(end[0] - start[0], end[1] - start[1])
    if length_m <= 0:
        return []
    ux, uz = (end[0] - start[0]) / length_m, (end[1] - start[1]) / length_m
    gaps = []
    for o in openings_on_wall:
        # project opening endpoints onto the wall axis
        def along(p):
            return (p[0] - start[0]) * ux + (p[1] - start[1]) * uz
        t0, t1 = sorted([along(o['worldStart']), along(o['worldEnd'])])
        gaps.append((max(0.0, t0), min(length_m, t1)))
    gaps.sort()
    pieces, cursor = [], 0.0
    for g0, g1 in gaps:
        if g0 > cursor + 1e-9:
            pieces.append((cursor, g0))
        cursor = max(cursor, g1)
    if cursor < length_m - 1e-9:
        pieces.append((cursor, length_m))

    result = []
    for a_m, b_m in pieces:
        a = [start[0] + ux * a_m, start[1] + uz * a_m]
        b = [start[0] + ux * b_m, start[1] + uz * b_m]
        result.append((a, b))
    return result


def draw_wall_piece(draw, a, b, n, half_px, fill, width=2):
    a_off = [a[0] + n[0] * half_px, a[1] + n[1] * half_px]
    b_off = [b[0] + n[0] * half_px, b[1] + n[1] * half_px]
    a_off2 = [a[0] - n[0] * half_px, a[1] - n[1] * half_px]
    b_off2 = [b[0] - n[0] * half_px, b[1] - n[1] * half_px]
    draw.line([a_off, b_off], fill=fill, width=width)
    draw.line([a_off2, b_off2], fill=fill, width=width)
    draw.line([a_off, a_off2], fill=fill, width=width)
    draw.line([b_off, b_off2], fill=fill, width=width)


def draw_door_leaf_swing(draw, hinge, other_end, ppm, fill):
    """Door leaf (hinge->other_end direction, length=opening width) + swing arc."""
    dx, dy = other_end[0] - hinge[0], other_end[1] - hinge[1]
    length = math.hypot(dx, dy)
    if length <= 0:
        return
    ux, uy = dx / length, dy / length
    # leaf drawn closed against the wall direction (perpendicular swing side):
    # leaf extends from hinge into the room on the +normal side.
    leaf_end = [hinge[0] - uy * length, hinge[1] + ux * length]
    draw.line([hinge, leaf_end], fill=fill, width=2)
    # swing arc: quarter circle from leaf_end back to other_end (the jamb)
    bbox = [min(hinge[0], leaf_end[0], other_end[0]), min(hinge[1], leaf_end[1], other_end[1]),
            max(hinge[0], leaf_end[0], other_end[0]), max(hinge[1], leaf_end[1], other_end[1])]
    # PIL arc angles: 0=east, increasing clockwise (y-down).
    start_deg = math.degrees(math.atan2(leaf_end[1] - hinge[1], leaf_end[0] - hinge[0]))
    end_deg = math.degrees(math.atan2(other_end[1] - hinge[1], other_end[0] - hinge[0]))
    # normalise to a 90-degree sweep
    sweep = (end_deg - start_deg) % 360
    if sweep > 180:
        start_deg, end_deg = end_deg, start_deg
    r = length
    box = [hinge[0] - r, hinge[1] - r, hinge[0] + r, hinge[1] + r]
    draw.arc(box, start_deg % 360, end_deg % 360 if end_deg >= start_deg else end_deg % 360 + 360, fill=fill, width=1)


def draw_window(draw, start_px, end_px, fill):
    n = normal_of(start_px, end_px)
    mx, my = (start_px[0] + end_px[0]) / 2, (start_px[1] + end_px[1]) / 2
    draw.line([start_px, end_px], fill=fill, width=2)
    for s in (-3, 3):
        a = [start_px[0] + n[0] * s, start_px[1] + n[1] * s]
        b = [end_px[0] + n[0] * s, end_px[1] + n[1] * s]
        draw.line([a, b], fill=fill, width=1)
    # mullion at midpoint
    a = [mx + n[0] * 3, my + n[1] * 3]
    b = [mx - n[0] * 3, my - n[1] * 3]
    draw.line([a, b], fill=fill, width=1)


def draw_dimension(draw, a_px, b_px, label, text_scale, fill, tick=7):
    draw.line([a_px, b_px], fill=fill, width=1)
    for p in (a_px, b_px):
        draw.line([(p[0] - tick, p[1] - tick), (p[0] + tick, p[1] + tick)], fill=fill, width=1)
    w = text_width(label, text_scale)
    mid = [(a_px[0] + b_px[0]) / 2, (a_px[1] + b_px[1]) / 2]
    tx = int(mid[0] - w / 2)
    ty = int(mid[1] - 4 * text_scale)
    # white-ish backdrop so the label reads over the line
    draw.rectangle([tx - 3, ty - 2, tx + w + 3, ty + 7 * text_scale + 2], fill=(255, 255, 255))
    draw_text(draw, tx, ty, label, text_scale, fill)


def fmt(v):
    return f"{v:.2f}"


# ---------------------------------------------------------------- render

def render_ground_truth(gt, out_path):
    from PIL import Image, ImageDraw

    ppm = gt['pixelsPerMeter']
    margin = gt['transform']['imageOrigin'][0]  # px margin already baked in
    width, height = gt['imageSize']['width'], gt['imageSize']['height']
    img = Image.new('RGB', (width, height), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    ink = (17, 17, 17)
    grey = (120, 120, 120)

    def to_px(wp):
        return [margin + wp[0] * ppm, margin + wp[1] * ppm]

    outer_w, outer_d = gt['outerSizeMeters']['width'], gt['outerSizeMeters']['depth']
    openings = gt.get('openings', [])
    doors = [o for o in openings if o['type'] == 'door']
    windows = [o for o in openings if o['type'] == 'window']

    # --- walls: derive segments from room boundaries, dedupe ---
    wall_map = {}  # key -> (startIdx-room edges...) store world endpoints + room count
    for room in gt['rooms']:
        pts = room['worldBoundary']
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            ka = f"{round(a[0], 6)},{round(a[1], 6)}"
            kb = f"{round(b[0], 6)},{round(b[1], 6)}"
            key = tuple(sorted([ka, kb]))
            if key in wall_map:
                wall_map[key]['rooms'] = wall_map[key]['rooms'] + 1
            else:
                wall_map[key] = {'a': a, 'b': b, 'rooms': 1}

    def openings_on(a, b):
        found = []
        for o in openings:
            s, e = o['worldStart'], o['worldEnd']
            # both endpoints collinear & within the wall segment
            for p in (s, e):
                pass
            dx, dy = b[0] - a[0], b[1] - a[1]
            L = math.hypot(dx, dy)
            if L < 1e-9:
                continue
            def proj(p):
                t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L)
                dev = abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / L
                return t, dev
            t0, d0 = proj(s)
            t1, d1 = proj(e)
            if d0 < 1e-6 and d1 < 1e-6 and -1e-9 <= t0 <= 1 + 1e-9 and -1e-9 <= t1 <= 1 + 1e-9:
                found.append(o)
        return found

    for seg in wall_map.values():
        a, b = seg['a'], seg['b']
        is_outer = seg['rooms'] == 1
        thickness_m = 0.18 if is_outer else 0.12
        half_px = thickness_m * ppm / 2
        n = normal_of(a, b)
        pieces = wall_pieces_for_span(a, b, openings_on(a, b), thickness_m, ppm)
        for pa, pb in pieces:
            draw_wall_piece(draw, to_px(pa), to_px(pb), n, half_px, ink, width=2)

    # --- windows (glazing inside the gap) ---
    for w in windows:
        draw_window(draw, w['pixelStart'], w['pixelEnd'], ink)

    # --- door leaves + swings ---
    for d in doors:
        draw_door_leaf_swing(draw, d['pixelStart'], d['pixelEnd'], ppm, ink)

    # --- room labels + dimensions ---
    text_scale = 2 if ppm >= 80 else 1
    for room in gt['rooms']:
        pts = room['worldBoundary']
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        cx_m, cy_m = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        cpx, cpy = to_px([cx_m, cy_m])
        label = room['name'].upper()
        dim = f"{fmt(room['dimensionsMeters']['width'])} x {fmt(room['dimensionsMeters']['depth'])}"
        lw = text_width(label, text_scale)
        draw_text(draw, int(cpx - lw / 2), int(cpy - 9 * text_scale), label, text_scale, ink)
        dw = text_width(dim, text_scale)
        draw_text(draw, int(cpx - dw / 2), int(cpy + 1), dim, text_scale, grey)

    # --- outer dimensions (below south edge, right of east edge) ---
    dim_off_min = 0.45  # metres outside the plan
    dim_off_px = dim_off_min * ppm
    dim_scale = 2 if ppm >= 80 else 1
    # south edge (y = bottom): horizontal dimension
    # (world z grows downward in pixels; south = z=outer_d edge)
    y_dim = margin + outer_d * ppm + dim_off_px
    if y_dim + 12 * dim_scale < height:
        draw_dimension(draw,
                       [margin, y_dim], [margin + outer_w * ppm, y_dim],
                       fmt(outer_w), dim_scale, grey)
        # extension lines
        draw.line([(margin, margin + outer_d * ppm + 4), (margin, y_dim + 4)], fill=grey, width=1)
        draw.line([(margin + outer_w * ppm, margin + outer_d * ppm + 4),
                   (margin + outer_w * ppm, y_dim + 4)], fill=grey, width=1)
    # east edge: vertical dimension
    x_dim = margin + outer_w * ppm + dim_off_px
    if x_dim + 12 * dim_scale < width:
        # vertical label: draw horizontally at midpoint (readable, still a dimension line)
        draw_dimension(draw,
                       [x_dim, margin], [x_dim, margin + outer_d * ppm],
                       fmt(outer_d), dim_scale, grey)
        draw.line([(margin + outer_w * ppm + 4, margin), (x_dim + 4, margin)], fill=grey, width=1)
        draw.line([(margin + outer_w * ppm + 4, margin + outer_d * ppm),
                   (x_dim + 4, margin + outer_d * ppm)], fill=grey, width=1)

    img.save(out_path)
    return {'width': width, 'height': height}


def main(argv):
    if len(argv) != 3:
        print("usage: renderSyntheticPlan.py <ground-truth.json> <out.png>", file=sys.stderr)
        return 2
    with open(argv[1], 'r', encoding='utf-8') as f:
        gt = json.load(f)
    info = render_ground_truth(gt, argv[2])
    print(json.dumps({'rendered': argv[2], **info}))
    return 0


if __name__ == '__main__':
    raise SystemExit(main(sys.argv))
