"""Open-air carparks, bus depots and heavy-vehicle parks: painted lot lines and parked vehicles.

Called from ground.py to emit painted bay markings into the ground tiles and save parked vehicle
placements to data/work/parked.pkl. Can also be run directly (after index.py) to write
public/city/parked.bin and record its checksum in manifest.json."""
import json
import math
import os
import pickle
import re
import numpy as np
import shapely
from shapely.geometry import LineString, Polygon
from roads import markings
from common import *

MAGIC = 0x314B5250  # 'PRK1'

# Vehicle kind ids match src/street/vehicle-spec.ts:
# 0 CAR, 1 SUV, 2 TAXI, 3 VAN, 4 LORRY, 5 TRUCK, 6 BUS, 7 DECKER
BUS_RE = re.compile(r'\b(bus\s+(depot|park|interchange|terminal)|coach\s+park)', re.I)
HEAVY_RE = re.compile(r'\b(heavy\s+vehicle|lorry\s+park|truck\s+park|trailer\s+park)', re.I)

# Per-category bay dimensions (width, depth, driving aisle, line code, min area, kinds, weights)
SPEC = {
    'car':   dict(w=2.5, d=5.0, aisle=6.0, aisle_half=2.6, code='K', min_area=30.,  kinds=(0, 1, 2, 3), weights=(.56, .24, .07, .13)),
    'bus':   dict(w=3.5, d=13.0, aisle=12.0, aisle_half=4.5, code='O', min_area=150., kinds=(6, 7),       weights=(.55, .45)),
    'heavy': dict(w=3.6, d=12.8, aisle=12.0, aisle_half=4.5, code='O', min_area=150., kinds=(4, 5),       weights=(.55, .45)),
}


def classify(t):
    """Return 'bus', 'heavy', 'car', or None for an OSM area's tags."""
    if 'building' in t or t.get('location') == 'underground' or str(t.get('layer', '0')).startswith('-'):
        return None
    if t.get('access') == 'no' or t.get('landuse') == 'construction':
        return None
    pk = t.get('parking', '')
    if pk in ('multi-storey', 'underground', 'rooftop', 'carports', 'sheds'):
        return None
    name = t.get('name', '') or ''
    am = t.get('amenity', '')
    if am == 'bus_station' or BUS_RE.search(name) or (am == 'parking' and t.get('bus') in ('yes', 'designated')):
        return 'bus'
    if HEAVY_RE.search(name) or (am == 'parking' and t.get('hgv') in ('yes', 'designated')):
        return 'heavy'
    if am == 'parking' and pk in ('', 'surface', 'street_side', 'lane'):
        if t.get('motorcycle') == 'only' or t.get('bicycle') == 'only':
            return None
        return 'car'
    return None


def _dominant_angle(poly):
    """Orientation (radians) of a polygon's longest straight boundary edge, or its minimum rotated rectangle."""
    s = shapely.simplify(poly, 1.0)
    if s.geom_type != 'Polygon' or s.is_empty:
        s = poly
    best_len, best_ang = 0.0, 0.0
    c = shapely.get_coordinates(s.exterior)
    if len(c) >= 2:
        d = c[1:] - c[:-1]
        lens = np.hypot(d[:, 0], d[:, 1])
        k = int(np.argmax(lens))
        if lens[k] >= 6.0:
            return float(math.atan2(d[k, 1], d[k, 0]))
    rect = shapely.minimum_rotated_rectangle(poly)
    if rect.geom_type == 'Polygon':
        rc = shapely.get_coordinates(rect.exterior)
        if len(rc) >= 4:
            e0, e1 = rc[1] - rc[0], rc[2] - rc[1]
            e = e0 if np.hypot(*e0) >= np.hypot(*e1) else e1
            return float(math.atan2(e[1], e[0]))
    return best_ang


class _BayGrid:
    """Fast 2D spatial hash for checking bay-to-bay non-overlap."""
    def __init__(self, cell=8.0):
        self.cell = cell
        self.bins = {}

    def _keys(self, x, y, r):
        c = self.cell
        x0, x1 = int(math.floor((x - r) / c)), int(math.floor((x + r) / c))
        y0, y1 = int(math.floor((y - r) / c)), int(math.floor((y + r) / c))
        for gx in range(x0, x1 + 1):
            for gy in range(y0, y1 + 1):
                yield (gx, gy)

    def clear(self, x, y, ang, w, d):
        r = math.hypot(w, d) * 0.5
        ca, sa = math.cos(ang), math.sin(ang)
        hw, hd = w * 0.46, d * 0.46
        seen = set()
        for k in self._keys(x, y, r):
            for item in self.bins.get(k, ()):
                idx = item[0]
                if idx in seen:
                    continue
                seen.add(idx)
                ox, oy, oca, osa, ohw, ohd, orad = item[1:]
                dx, dy = ox - x, oy - y
                if dx * dx + dy * dy > (r + orad) * (r + orad):
                    continue
                # Separating-axis test (4 axes) for two oriented rectangles
                if self._obb_overlap(dx, dy, ca, sa, hw, hd, oca, osa, ohw, ohd):
                    return False
        return True

    @staticmethod
    def _obb_overlap(dx, dy, ca, sa, hw, hd, oca, osa, ohw, ohd):
        # Project onto A's forward (ca, sa) and left (-sa, ca)
        for ax, ay, ext_a in ((ca, sa, hd), (-sa, ca, hw)):
            dist = abs(dx * ax + dy * ay)
            ext_b = abs(oca * ax + osa * ay) * ohd + abs(-osa * ax + oca * ay) * ohw
            if dist >= ext_a + ext_b:
                return False
        # Project onto B's forward (oca, osa) and left (-osa, oca)
        for ax, ay, ext_b in ((oca, osa, ohd), (-osa, oca, ohw)):
            dist = abs(dx * ax + dy * ay)
            ext_a = abs(ca * ax + sa * ay) * hd + abs(-sa * ax + ca * ay) * hw
            if dist >= ext_a + ext_b:
                return False
        return True

    def add(self, idx, x, y, ang, w, d):
        r = math.hypot(w, d) * 0.5
        item = (idx, x, y, math.cos(ang), math.sin(ang), w * 0.46, d * 0.46, r)
        for k in self._keys(x, y, r):
            self.bins.setdefault(k, []).append(item)


def _bay_corners(cx, cy, ang, w, d, inset=0.15):
    ca, sa = math.cos(ang), math.sin(ang)
    fx, fy = ca * (d * 0.5 - inset), sa * (d * 0.5 - inset)
    lx, ly = -sa * (w * 0.5 - inset), ca * (w * 0.5 - inset)
    return (
        (cx - fx - lx, cy - fy - ly),
        (cx + fx - lx, cy + fy - ly),
        (cx + fx + lx, cy + fy + ly),
        (cx - fx + lx, cy - fy + ly),
    )


def _place_aisle_bays(poly, aisles, cat, grid, bays):
    """Place perpendicular bays along service=parking_aisle segments inside poly."""
    sp = SPEC[cat]
    bw, bd, ah = sp['w'], sp['d'], sp['aisle_half']
    clipped = [shapely.intersection(g, poly) for g in aisles]
    parts = []
    for g in clipped:
        if g.is_empty:
            continue
        for p in shapely.get_parts(g):
            if p.geom_type == 'LineString' and p.length >= 2.5:
                parts.append(p)
    if not parts:
        return 0
    aisle_zone = shapely.union_all([p.buffer(ah, cap_style='flat') for p in parts])
    shapely.prepare(aisle_zone)
    shapely.prepare(poly)

    added = 0
    offset = ah + bd * 0.5 + 0.1
    for line in parts:
        coords = shapely.get_coordinates(shapely.simplify(line, 0.25))
        for a, b in zip(coords[:-1], coords[1:]):
            dv = b - a
            seg_len = float(np.hypot(dv[0], dv[1]))
            if seg_len < bw:
                continue
            ux, uy = dv[0] / seg_len, dv[1] / seg_len
            nx, ny = -uy, ux
            n_slots = int(seg_len // bw)
            margin = (seg_len - n_slots * bw) * 0.5
            for s_idx in range(n_slots):
                s = margin + (s_idx + 0.5) * bw
                px, py = a[0] + ux * s, a[1] + uy * s
                for side in (1.0, -1.0):
                    cx = px + nx * side * offset
                    cy = py + ny * side * offset
                    ang = math.atan2(ny * side, nx * side)
                    corners = _bay_corners(cx, cy, ang, bw, bd)
                    xs = np.array([c[0] for c in corners] + [cx])
                    ys = np.array([c[1] for c in corners] + [cy])
                    if not shapely.contains_xy(poly, xs, ys).all():
                        continue
                    if shapely.contains_xy(aisle_zone, xs, ys).any():
                        continue
                    if not grid.clear(cx, cy, ang, bw, bd):
                        continue
                    idx = len(bays)
                    bays.append((cx, cy, ang, bw, bd, cat))
                    grid.add(idx, cx, cy, ang, bw, bd)
                    added += 1
    return added


def _place_grid_bays(poly, aisle_zone, cat, grid, bays):
    """Fill an open-air carpark / bus depot / heavy yard with oriented paired bay rows and aisles."""
    sp = SPEC[cat]
    bw, bd, aw = sp['w'], sp['d'], sp['aisle']
    theta = _dominant_angle(poly)
    ct, st = math.cos(theta), math.sin(theta)
    # Rotate exterior coordinates into local (u, v) frame
    c = shapely.get_coordinates(poly.exterior)
    u = c[:, 0] * ct + c[:, 1] * st
    v = -c[:, 0] * st + c[:, 1] * ct
    u0, u1 = float(u.min()), float(u.max())
    v0, v1 = float(v.min()), float(v.max())
    span_u, span_v = u1 - u0, v1 - v0
    if span_u < bw or span_v < bd:
        return 0

    # Build row v-centres and facing directions (+1 or -1 in local v)
    rows = []
    if span_v < bd * 2 + aw:
        # Narrow strip: one row along an edge, or two rows if no internal aisle is needed
        if span_v >= bd + aw * 0.65:
            rows.append((v0 + bd * 0.5 + 0.3, -1.0))
        else:
            rows.append(((v0 + v1) * 0.5, 1.0))
    else:
        # Double-loaded rows: [row+, row-, aisle] repeating, starting with a perimeter row
        cur = v0 + 0.4
        # Perimeter single row facing inward (-1 points toward v0 edge, +1 points toward v1 edge)
        if cur + bd <= v1 - 0.4:
            rows.append((cur + bd * 0.5, -1.0))
            cur += bd + aw
        while cur + bd <= v1 - 0.4:
            # First row of back-to-back pair faces toward the previous aisle (-v -> bay points +v)
            rows.append((cur + bd * 0.5, 1.0))
            cur += bd
            if cur + bd <= v1 - 0.4:
                # Second row faces toward the next aisle (+v -> bay points -v)
                rows.append((cur + bd * 0.5, -1.0))
                cur += bd + aw
            else:
                break

    if not rows:
        return 0

    shapely.prepare(poly)
    us = np.arange(u0 + bw * 0.5 + 0.3, u1 - bw * 0.5 - 0.2, bw)
    if len(us) == 0:
        return 0

    # Vectorised candidate generation + containment check
    added = 0
    for vc, face in rows:
        ang = theta + (math.pi * 0.5 if face > 0 else -math.pi * 0.5)
        cxs = us * ct - vc * st
        cys = us * st + vc * ct
        ca, sa = math.cos(ang), math.sin(ang)
        fx, fy = ca * (bd * 0.5 - 0.15), sa * (bd * 0.5 - 0.15)
        lx, ly = -sa * (bw * 0.5 - 0.15), ca * (bw * 0.5 - 0.15)
        ok = shapely.contains_xy(poly, cxs, cys)
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            ok &= shapely.contains_xy(poly, cxs + sx * fx + sy * lx, cys + sx * fy + sy * ly)
        if aisle_zone is not None:
            ok &= ~shapely.contains_xy(aisle_zone, cxs, cys)
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                ok &= ~shapely.contains_xy(aisle_zone, cxs + sx * fx + sy * lx, cys + sx * fy + sy * ly)
        for cx, cy in zip(cxs[ok], cys[ok]):
            if not grid.clear(cx, cy, ang, bw, bd):
                continue
            idx = len(bays)
            bays.append((float(cx), float(cy), ang, bw, bd, cat))
            grid.add(idx, float(cx), float(cy), ang, bw, bd)
            added += 1
    return added


def build(A, at, L, lt, B, polys, prints, holes, T):
    """Generate open-air carpark / bus / heavy bays, painted lot-line quads, and parked vehicles.

    Returns (lot_polys, (pq, pi, pm), parked_count) and writes data/work/parked.pkl."""
    # 1. Collect open-air parking polygons by category
    raw_by_cat = {'bus': [], 'heavy': [], 'car': []}
    spaces = []
    for g, t in zip(A.geometry, at):
        if g.is_empty:
            continue
        if t.get('amenity') == 'parking_space' and 'building' not in t and t.get('location') != 'underground' and not str(t.get('layer', '0')).startswith('-'):
            if 7.0 <= g.area <= 70.0:
                spaces.append((g, t))
            continue
        cat = classify(t)
        if cat and g.area >= SPEC[cat]['min_area']:
            raw_by_cat[cat].append(g)

    # 2. Build obstacle union (buildings, water, non-parking roads, viaducts, cuttings)
    obs_list = [shapely.buffer(B.geometry.values[B.keep.values], 1.0, quad_segs=2)]
    for k in ('water', 'pond', 'tidal', 'pool', 'express', 'major', 'minor', 'rail', 'runway', 'taxi'):
        if len(polys[k]):
            obs_list.append(shapely.buffer(np.asarray(polys[k], dtype=object), 0.8, quad_segs=2))
    if len(prints):
        obs_list.append(shapely.buffer(np.array([shapely.force_2d(g) for g, *_ in prints], dtype=object), np.array([w for _, w, _ in prints]) + 1.5, cap_style='flat'))
    if len(holes):
        obs_list.append(shapely.buffer(np.asarray(holes, dtype=object), 1.5, quad_segs=2))
    obs_arr = np.concatenate(obs_list)
    obs_tree = shapely.STRtree(obs_arr)

    # Parking aisles from OSM lines
    aisle_geoms = np.array([g for g, t in zip(L.geometry, lt) if t.get('service') == 'parking_aisle' and not str(t.get('layer', '0')).startswith('-') and t.get('tunnel') != 'yes' and t.get('covered') != 'yes'], dtype=object)
    aisle_tree = shapely.STRtree(aisle_geoms) if len(aisle_geoms) else None

    def clean_poly(g):
        hits = obs_tree.query(g, predicate='intersects')
        if len(hits):
            g = shapely.difference(g, shapely.union_all(obs_arr[hits]))
        if g.is_empty:
            return []
        return [p for p in shapely.get_parts(g) if p.geom_type == 'Polygon' and not p.is_empty]

    # Deduplicate overlapping polygons (bus > heavy > car)
    claimed = []
    lot_polys_by_cat = {'bus': [], 'heavy': [], 'car': []}
    for cat in ('bus', 'heavy', 'car'):
        if not raw_by_cat[cat]:
            continue
        merged = shapely.union_all(raw_by_cat[cat])
        if claimed:
            merged = shapely.difference(merged, shapely.union_all(claimed))
        for p in shapely.get_parts(merged):
            if p.geom_type != 'Polygon' or p.area < SPEC[cat]['min_area']:
                continue
            for cp in clean_poly(p):
                if cp.area >= SPEC[cat]['min_area']:
                    lot_polys_by_cat[cat].append(cp)
                    claimed.append(cp)

    grid = _BayGrid(cell=8.0)
    bays = []  # (cx, cy, ang, w, d, cat)
    bay_lot_id = []

    # Tier 1: explicit amenity=parking_space polygons
    for g, t in spaces:
        if len(obs_tree.query(g, predicate='intersects')):
            continue
        rect = shapely.minimum_rotated_rectangle(g)
        if rect.geom_type != 'Polygon':
            continue
        rc = shapely.get_coordinates(rect.exterior)
        if len(rc) < 4:
            continue
        e0, e1 = rc[1] - rc[0], rc[2] - rc[1]
        l0, l1 = float(np.hypot(*e0)), float(np.hypot(*e1))
        if l0 >= l1:
            depth, width, vec = l0, l1, e0
        else:
            depth, width, vec = l1, l0, e1
        if width < 1.8 or depth < 3.8:
            continue
        cat = 'bus' if depth >= 8.5 and t.get('bus') == 'yes' else 'heavy' if depth >= 8.5 else 'car'
        cx, cy = float(g.centroid.x), float(g.centroid.y)
        ang = float(math.atan2(vec[1], vec[0]))
        bw, bd = min(max(width, 2.2), 4.0), min(max(depth, 4.5), 14.0)
        if grid.clear(cx, cy, ang, bw, bd):
            idx = len(bays)
            bays.append((cx, cy, ang, bw, bd, cat))
            bay_lot_id.append(-1)
            grid.add(idx, cx, cy, ang, bw, bd)

    # Tier 2 & 3: aisle-driven then oriented grid for each open-air lot polygon
    lot_id = 0
    lot_polys = []
    for cat in ('bus', 'heavy', 'car'):
        for poly in lot_polys_by_cat[cat]:
            lot_id += 1
            start_n = len(bays)
            aisles = []
            aisle_zone = None
            if aisle_tree is not None:
                hi = aisle_tree.query(poly, predicate='intersects')
                if len(hi):
                    aisles = list(aisle_geoms[hi])
            n_aisle = _place_aisle_bays(poly, aisles, cat, grid, bays) if aisles else 0
            # For bus/heavy yards or lots without enough aisle bays, run oriented grid fallback
            if n_aisle < 2 or (cat in ('bus', 'heavy') and poly.area > 1500):
                if aisles:
                    aisle_zone = shapely.union_all([g.buffer(SPEC[cat]['aisle_half'], cap_style='flat') for g in aisles])
                    shapely.prepare(aisle_zone)
                _place_grid_bays(poly, aisle_zone, cat, grid, bays)
            added = len(bays) - start_n
            if added > 0:
                bay_lot_id.extend([lot_id] * added)
                lot_polys.append(poly)

    # 3. Emit deduplicated painted lot lines (U-shaped stalls: left, right, rear)
    lines = []
    codes = []
    seen_seg = set()

    def add_seg(p0, p1, code):
        mx = int(round((p0[0] + p1[0]) * 2))
        my = int(round((p0[1] + p1[1]) * 2))
        dx, dy = p1[0] - p0[0], p1[1] - p0[1]
        ang_q = int(round((math.atan2(dy, dx) % math.pi) / math.pi * 16)) & 15
        key = (mx, my, ang_q)
        if key in seen_seg:
            return
        seen_seg.add(key)
        lines.append(LineString([p0, p1]))
        codes.append(code)

    for cx, cy, ang, bw, bd, cat in bays:
        ca, sa = math.cos(ang), math.sin(ang)
        fx, fy = ca * (bd * 0.5), sa * (bd * 0.5)
        lx, ly = -sa * (bw * 0.5), ca * (bw * 0.5)
        fl = (cx - fx + lx, cy - fy + ly)  # aisle-end left
        fr = (cx - fx - lx, cy - fy - ly)  # aisle-end right
        rl = (cx + fx + lx, cy + fy + ly)  # rear-end left
        rr = (cx + fx - lx, cy + fy - ly)  # rear-end right
        code = SPEC[cat]['code']
        add_seg(fl, rl, code)
        add_seg(fr, rr, code)
        add_seg(rl, rr, code)

    if lines:
        pq, pi, _ = markings.quads(np.array(lines, dtype=object), np.array(codes))
        pm = np.full(len(pq), 30, dtype=np.int32)
    else:
        pq = np.empty((0, 4, 2), dtype=float)
        pi = np.empty(0, dtype='u4')
        pm = np.empty(0, dtype=np.int32)

    # 4. Populate a realistic share of bays with parked vehicles
    rng = np.random.default_rng(42)
    lot_occ = {}
    parked = []  # (x, y, z, heading, kind, colour)
    for (cx, cy, ang, bw, bd, cat), lid in zip(bays, bay_lot_id):
        if lid not in lot_occ:
            base = 0.65 if cat == 'bus' else 0.60 if cat == 'heavy' else 0.62
            lot_occ[lid] = float(np.clip(rng.normal(base, 0.12), 0.35, 0.85))
        if rng.random() > lot_occ[lid]:
            continue
        sp = SPEC[cat]
        kind = int(rng.choice(sp['kinds'], p=sp['weights']))
        colour = int(rng.integers(0, 8))
        # Subtle natural parking variation + reverse-in (65%) vs head-in (35%)
        ca, sa = math.cos(ang), math.sin(ang)
        jf = float(rng.uniform(-0.18, 0.18))
        jl = float(rng.uniform(-0.10, 0.10))
        vx = cx + ca * jf - sa * jl
        vy = cy + sa * jf + ca * jl
        heading = (ang + (math.pi if rng.random() < 0.65 else 0.0) + float(rng.uniform(-0.035, 0.035))) % (2 * math.pi)
        parked.append((vx, vy, heading, kind, colour))

    if parked:
        arr = np.array(parked, dtype=float)
        zs = T(arr[:, 0], arr[:, 1])
        parked_arr = np.c_[arr[:, 0], arr[:, 1], zs, arr[:, 2], arr[:, 3], arr[:, 4]]
    else:
        parked_arr = np.empty((0, 6), dtype=float)

    pickle.dump(parked_arr, open(f'{WORK}/parked.pkl', 'wb'))
    by_cat = {c: sum(1 for b in bays if b[5] == c) for c in ('car', 'bus', 'heavy')}
    print(f'parking: {len(lot_polys)} open-air lots, {len(bays)} bays ({by_cat}), {len(pq)} lot-line quads, {len(parked_arr)} parked vehicles')
    return lot_polys, (pq, pi, pm), len(parked_arr)


def write_bin():
    """Encode data/work/parked.pkl into public/city/parked.bin and record its checksum in manifest.json."""
    from traffic import cols, write
    arr = pickle.load(open(f'{WORK}/parked.pkl', 'rb'))
    if len(arr):
        order = np.lexsort((arr[:, 0] // 500, arr[:, 1] // 500))
        arr = arr[order]
    v = lambda t: np.round(t).astype(int)
    body = cols(
        v(arr[:, 0] * 8),
        v(arr[:, 1] * 8),
        v((arr[:, 2] + 60) * 20),
        v(arr[:, 3] / (2 * math.pi) * 256) & 255,
        arr[:, 4].astype(int),
        arr[:, 5].astype(int),
    ) if len(arr) else b''
    crc = write('parked.bin', [MAGIC, len(arr)], body)
    f = f'{OUT}/manifest.json'
    if os.path.exists(f):
        m = json.load(open(f))
        m['parked'] = crc
        json.dump(m, open(f + '.next', 'w'), separators=(',', ':'))
        os.replace(f + '.next', f)
    print(f'parked.bin: {len(arr)} vehicles, crc {crc}')
    return crc


if __name__ == '__main__':
    write_bin()
