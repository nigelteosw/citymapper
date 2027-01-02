"""Clean-room 3D station exterior generator for all Singapore MRT and LRT stations.

Built purely from this map's own data (public/city/rail.bin, terrain, and solved tracks) and
publicly documented Singapore MRT/LRT architectural families (LTA, SMRT, SBS Transit, Land
Transport Guru). No third-party station code or vendored geometry is used.

Writes data/work/shells.json and data/work/shells.bin for pipeline/stations.py and bake.py.
"""
import gzip
import json
import math
import os
import re
from collections import defaultdict

import numpy as np
import shapely
from common import OUT, WORK, Terrain

RAIL_BIN = f'{OUT}/rail.bin'
LRT_LINES = {'BP', 'SK', 'PG'}
_ROADS = None


def clear_of_roads(geom, z0, z1):
    """Subtract surface/raised road lanes whose clearance envelope intersects [z0, z1]."""
    global _ROADS
    if _ROADS is None:
        try:
            from roads import passages
            R = passages.roads()
            _ROADS = (R, shapely.STRtree([r[0] for r in R]))
        except Exception:
            _ROADS = ([], None)
    R, tree = _ROADS
    if tree is None:
        return geom
    cut = [
        shapely.buffer(line, R[k][1] + 1.2, cap_style='flat')
        for k in tree.query(geom.buffer(12), predicate='intersects')
        for line in (R[k][0], R[k][4])
        if not R[k][3] and R[k][2][:, 2].min() + 0.5 < z1 and R[k][2][:, 2].max() + 4.8 > z0
    ]
    return shapely.make_valid(shapely.difference(geom, shapely.union_all(cut))) if cut else geom


def slugify(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def weather(rgb, k=0.22):
    """Slightly mute bright paint hexes to match tropical outdoor concrete/metal under daylight."""
    r, g, b = (rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    f = 1.0 - k * 0.28
    out = [max(0, min(255, int(round((c + (lum - c) * k) * f)))) for c in (r, g, b)]
    return (out[0] << 16) | (out[1] << 8) | out[2]


# ---------------------------------------------------------------------------
# Architectural families for above-ground MRT and LRT stations
# ---------------------------------------------------------------------------
ELEVATED_STYLES = {
    # Eastern EWL ribbed parabolic vaults ("caterpillar" family, 1989)
    'pasir-ris':      dict(family='ribs', roof=0xe5e3dc, accent=0xd8978c, wall=0xd8d3c8),
    'tampines':       dict(family='ribs', roof=0xebe9e2, accent=0x7c3e44, wall=0xdad5ca),
    'simei':          dict(family='ribs', roof=0xe3dfd4, accent=0xc79a3b, wall=0xd8d3c8),
    'bedok':          dict(family='ribs', roof=0xd8d5cc, accent=0xc86442, wall=0xd6d1c6),
    'kembangan':      dict(family='ribs', roof=0xd6d1c6, accent=0x2c8a7c, wall=0xd6d1c6),
    'paya-lebar':     dict(family='ribs', roof=0xe2e1dc, accent=0x5f8fb5, wall=0xd6d3ca),
    'aljunied':       dict(family='ribs', roof=0xc8c5bc, accent=0x347ab4, wall=0xd4d0c6),
    'kallang':        dict(family='ribs', roof=0xc6c4bc, accent=0xd4a228, wall=0xd4d0c6),
    # Tanah Merah: twin barrel vaults + crimson platform beams
    'tanah-merah':    dict(family='twinvault', roof=0xded4bc, accent=0xb42b2d, wall=0xd5cfc2),
    # 1988–90 terracotta clay-tile gable roofs with raised ridge vents
    'bukit-batok':    dict(family='tile', roof=0xc25834, accent=0xe5b228, beam=0x283c66, wall=0xd0c6b2),
    'bukit-gombak':   dict(family='tile', roof=0xc05232, accent=0x2c48b0, beam=0x263560, wall=0xd0c6b2),
    'choa-chu-kang':  dict(family='tile', roof=0xba4e32, accent=0x2e8842, beam=0x263862, wall=0xd6d2c8),
    'yishun':         dict(family='tile', roof=0xb85432, accent=0x247c4a, beam=0x284ca8, wall=0xd6ccb8),
    'khatib':         dict(family='tile', roof=0xb85632, accent=0x2842a4, beam=0x245e46, wall=0xcfbda4),
    'boon-lay':       dict(family='tile', roof=0xbc5a36, accent=0x2c4c9c, beam=0x263b64, wall=0xc9c6bc),
    # Cultural pitched-roof landmarks
    'eunos':          dict(family='malay', roof=0xc06636, accent=0x6e2f2a, beam=0x243e6c, wall=0xe8e2d6, canopy=0x8fa98b),
    'chinese-garden': dict(family='chinese', roof=0xb44236, accent=0x7a2840, beam=0x2a5c46, col=0xd89c2e, wall=0xd8ccb4),
    'lakeside':       dict(family='chinese', roof=0xa63e3a, accent=0x9c2a30, beam=0x2c7048, col=0xd2a862, wall=0xd6cbb4),
    # 1996 Woodlands Extension ("kampung" metal gables with open end trusses)
    'yew-tee':        dict(family='kampung', roof=0x8d99a1, accent=0x445260, wall=0xb66242),
    'kranji':         dict(family='kampung', roof=0x5f8f82, accent=0x265e54, wall=0xb87256),
    'marsiling':      dict(family='kampung', roof=0x8a3844, accent=0x622430, wall=0x965442),
    'admiralty':      dict(family='kampung', roof=0x5e7d92, accent=0x2c487c, wall=0xc0b4a0),
    'sembawang':      dict(family='kampung', roof=0xa23e36, accent=0x246a56, wall=0xa89e90),
    'woodlands':      dict(family='barrel', roof=0xb8bcbc, accent=0x8a9294, wall=0xcfc4ae),
    # 1987 northern concrete slab stations with sloped parapets
    'yio-chu-kang':   dict(family='slab', roof=0xc9c6bc, accent=0x8c6a5b, wall=0x8ea0a0),
    'ang-mo-kio':     dict(family='slab', roof=0xbdbbb2, accent=0xa09a8e, wall=0x8ea0a0),
    # Western EWL flat louvred canopies with roof monitors
    'redhill':        dict(family='monitors', roof=0xc292a2, accent=0xdc9ca8, wall=0xc8a4ac),
    'queenstown':     dict(family='monitors', roof=0x4e86c4, accent=0x60a0de, wall=0xbcc4cc),
    'commonwealth':   dict(family='monitors', roof=0x589268, accent=0xe6cb78, wall=0xd8cda8),
    'buona-vista':    dict(family='monitors', roof=0x5c9e98, accent=0x88beb4, wall=0xb8ccc6),
    'clementi':       dict(family='monitors', roof=0x76a8b8, accent=0x84c0d4, wall=0xc4cac8),
    # Later EWL & NSL bespoke roofs
    'dover':          dict(family='arch', roof=0xc2c6c6, accent=0x9eb8b4, wall=0x8ea4a4),
    'jurong-east':    dict(family='lid', roof=0xa83830, accent=0xe0a82c, wall=0xe2d4bc),
    'pioneer':        dict(family='lattice', roof=0xb8bebe, accent=0x7f90bc, wall=0xc2c0b8),
    'joo-koon':       dict(family='lattice', roof=0xb8bebe, accent=0x8ca8a0, wall=0xc2c0b8),
    # Tuas West Extension (2017) vaulted shells with coloured sawtooth skirts
    'gul-circle':     dict(family='scales', roof=0xc4cacd, accent=0x2a5fa8, wall=0xbdbdb8),
    'tuas-crescent':  dict(family='scales', roof=0xc2c8cb, accent=0xe0b52a, wall=0xbdbdb8),
    'tuas-west-road': dict(family='scales', roof=0xc0c6c8, accent=0x8c302c, wall=0xbdbdb8),
    'tuas-link':      dict(family='scales', roof=0xbec4c7, accent=0x1e8a55, wall=0xbdbdb8),
    # Canberra (2019), Expo (Foster + Partners, 2001), Bishan
    'canberra':       dict(family='ship', roof=0x848886, accent=0xa8864c, wall=0xe0e0da),
    'expo':           dict(family='disc', roof=0xc8cccd, accent=0xb4b8ba, wall=0x9eb2b0),
    'bishan':         dict(family='hip', roof=0xaab4bc, accent=0xd6d2c6, wall=0xd8d2c4),
    # LRT hubs & distinctive LRT stations
    'sengkang':       dict(family='lrt-hub', roof=0xe6eae9, accent=0x78aca0, wall=0xb8c4c0),
    'punggol':        dict(family='lrt-hub', roof=0xdadede, accent=0x86aec0, wall=0xb8c4c4),
    'fernvale':       dict(family='lrt-tree', roof=0xbcc4c6, accent=0x3f6e92, wall=0xb8b5a9),
}

# ---------------------------------------------------------------------------
# Architectural families for underground station street entrances / pavilions
# ---------------------------------------------------------------------------
ENTRANCE_STYLE_BY_STATION = {
    'raffles-place':      ('colonial',    dict(roof=0xdedcd4, wall=0xe6e4dc, accent=0x1f8a4c)),
    'city-hall':          ('truss',       dict(roof=0xb8bebe, wall=0x9a9890, accent=0x1f8a4c)),
    'marina-bay':         ('bubble',      dict(roof=0xc6d8dc, wall=0x8ea6aa, accent=0xd42e12)),
    'dhoby-ghaut':        ('glass-drum',  dict(roof=0xd8dcde, wall=0x8ea8ac, accent=0xd42e12)),
    'orchard':            ('black-fold',  dict(roof=0x3c4044, wall=0x484c50, accent=0x9d5b25)),
    'marina-south-pier':  ('black-fold',  dict(roof=0x585e62, wall=0x4a5054, accent=0xd42e12)),
    'bugis':              ('cream-hip',   dict(roof=0xd6d0c0, wall=0xddd6c4, accent=0x1f8a4c)),
    'lavender':           ('cream-hip',   dict(roof=0xd6d0c0, wall=0xddd6c4, accent=0x1f8a4c)),
    'braddell':           ('brick',       dict(roof=0xe0e0da, wall=0x8c4e3c, accent=0xd42e12)),
    'toa-payoh':          ('wedge',       dict(roof=0xe6e4dc, wall=0xd8c878, accent=0xd42e12)),
    'somerset':           ('white-box',   dict(roof=0xe4e4de, wall=0x34466c, accent=0xd42e12)),
    'boon-keng':          ('arch-glass',  dict(roof=0xa8c8c6, wall=0x8eaab0, accent=0x9900ab)),
    'clarke-quay':        ('wave',        dict(roof=0x2e6456, wall=0xb8b2a6, accent=0xc83e36)),
    'hougang':            ('saucer',      dict(roof=0xc8cecf, wall=0x9aa4a6, accent=0x9900ab)),
    'buangkok':           ('tents',       dict(roof=0xe8e6de, wall=0xc8c6be, accent=0x9900ab)),
    'serangoon':          ('cube',        dict(roof=0xe2e0d8, wall=0xd4d2ca, accent=0x2c68a8)),
    'kovan':              ('arch-glass',  dict(roof=0xc6ccce, wall=0x9aa2a4, accent=0x9900ab)),
    'potong-pasir':       ('white-box',   dict(roof=0xc8ccce, wall=0xe2e0d8, accent=0x9900ab)),
    'chinatown':          ('arch-glass',  dict(roof=0xb8d0ce, wall=0x9eb4b4, accent=0x9900ab)),
    'stadium':            ('horn',        dict(roof=0x6e7276, wall=0x5c6064, accent=0xfa9e0d)),
    'one-north':          ('glass-drum',  dict(roof=0xd4d8da, wall=0x96aeb0, accent=0xfa9e0d)),
    'bayfront':           ('glass-box',   dict(roof=0xc8cece, wall=0x8ea8aa, accent=0xfa9e0d)),
    'bras-basah':         ('glass-box',   dict(roof=0xb4ced2, wall=0x8aa8ac, accent=0xfa9e0d)),
    'promenade':          ('glass-box',   dict(roof=0xc4cace, wall=0x8ea6aa, accent=0xfa9e0d)),
    'esplanade':          ('glass-box',   dict(roof=0xc6ccce, wall=0x8ea6aa, accent=0xfa9e0d)),
    'haw-par-villa':      ('skylight',    dict(roof=0xc2c4c0, wall=0xb4b2ac, accent=0xb8382e)),
    'pasir-panjang':      ('skylight',    dict(roof=0xc2c4c0, wall=0xb4b2ac, accent=0xb8382e)),
    'labrador-park':      ('skylight',    dict(roof=0xc2c4c0, wall=0xb4b2ac, accent=0xb8382e)),
    'telok-blangah':      ('skylight',    dict(roof=0xc2c4c0, wall=0xb4b2ac, accent=0xb8382e)),
    'kent-ridge':         ('skylight',    dict(roof=0xc2c4c0, wall=0xb4b2ac, accent=0xb8382e)),
    'farrer-road':        ('skylight',    dict(roof=0xc2c4c0, wall=0xb4b2ac, accent=0xb8382e)),
    'macpherson':         ('skylight',    dict(roof=0xc2c4c0, wall=0xb4b2ac, accent=0xb8382e)),
    'telok-ayer':         ('glass-drum',  dict(roof=0xc8cece, wall=0x8ea8ac, accent=0x005ec4)),
    'cashew':             ('terracotta',  dict(roof=0x909698, wall=0xb5623c, accent=0x005ec4)),
    'mattar':             ('terracotta',  dict(roof=0x909698, wall=0xb5623c, accent=0x005ec4)),
    'bedok-north':        ('dtl-rake',    dict(roof=0xb8bcbc, wall=0x7a5644, accent=0x005ec4)),
    'gardens-by-the-bay': ('fan',         dict(roof=0x9ea6a8, wall=0xa88a64, accent=0x9d5b25)),
    'woodlands-north':    ('timber',      dict(roof=0x8e9496, wall=0xb48c60, accent=0x9d5b25)),
    'bayshore':           ('timber',      dict(roof=0x565a5e, wall=0xa88258, accent=0x9d5b25)),
    'napier':             ('facet',       dict(roof=0x8ca684, wall=0x6f9864, accent=0x9d5b25)),
    'marine-parade':      ('white-box',   dict(roof=0xdcdad2, wall=0xe2e0d8, accent=0x9d5b25)),
    'siglap':             ('white-box',   dict(roof=0xd8d6ce, wall=0xb8b4aa, accent=0x9d5b25)),
    'great-world':        ('white-box',   dict(roof=0xdcdad2, wall=0xe2e0d8, accent=0x9d5b25)),
    'shenton-way':        ('white-box',   dict(roof=0xdcdad2, wall=0xe2e0d8, accent=0x9d5b25)),
}

LINE_DEFAULT_ENTRANCE = {
    'NS': ('glass-box',  dict(roof=0xc8cece, wall=0x92a8aa, accent=0xd42e12)),
    'EW': ('glass-box',  dict(roof=0xc8cece, wall=0x92a8aa, accent=0x009645)),
    'NE': ('white-box',  dict(roof=0xd6d8d6, wall=0xc4c6c2, accent=0x9900ab)),
    'CC': ('skylight',   dict(roof=0xc2c6c4, wall=0xb0b2ae, accent=0xfa9e0d)),
    'DT': ('dtl-rake',   dict(roof=0xb8beb2, wall=0x6c7a86, accent=0x005ec4)),
    'TE': ('white-box',  dict(roof=0xdad8d0, wall=0xb8b2a6, accent=0x9d5b25)),
}


# ---------------------------------------------------------------------------
# Lightweight 3D mesh accumulator in local (x, y, z) or world coordinates
# ---------------------------------------------------------------------------
class MeshBuilder:
    def __init__(self, origin_x, origin_y):
        self.ox = float(origin_x)
        self.oy = float(origin_y)
        self.buckets = defaultdict(list)  # (qrgb, lod) -> list of (3, 3) tris

    @staticmethod
    def quantize_rgb(rgb):
        return (rgb & 0xf80000) | (rgb & 0x00f800) | (rgb & 0x0000f8)

    def add_tri(self, a, b, c, rgb):
        ab = math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
        bc = math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2])
        ca = math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])
        L = max(ab, bc, ca)
        if L < 0.25:
            return
        lod = 40 if L > 25 else 12 if L > 8 else 4 if L > 2.5 else 1.5
        qrgb = self.quantize_rgb(rgb)
        self.buckets[(qrgb, lod)].append((a, b, c))

    def quad(self, a, b, c, d, rgb, two_sided=False):
        self.add_tri(a, b, c, rgb)
        self.add_tri(a, c, d, rgb)
        if two_sided:
            self.add_tri(a, c, b, rgb)
            self.add_tri(a, d, c, rgb)

    def box(self, cx, cy, z0, z1, along, across, yaw, rgb, top_rgb=None, skip_bottom=True):
        """Axis-oriented box centred at (cx, cy), spanning z0..z1, rotated by yaw."""
        ca, sa = math.cos(yaw), math.sin(yaw)
        lx, ly = -sa, ca
        ha, hb = along * 0.5, across * 0.5

        def pt(u, v, z):
            return (cx + ca * u + lx * v, cy + sa * u + ly * v, z)

        p00, p10, p11, p01 = pt(-ha, -hb, z0), pt(ha, -hb, z0), pt(ha, hb, z0), pt(-ha, hb, z0)
        q00, q10, q11, q01 = pt(-ha, -hb, z1), pt(ha, -hb, z1), pt(ha, hb, z1), pt(-ha, hb, z1)
        self.quad(p00, p10, q10, q00, rgb)
        self.quad(p10, p11, q11, q10, rgb)
        self.quad(p11, p01, q01, q11, rgb)
        self.quad(p01, p00, q00, q01, rgb)
        self.quad(q00, q10, q11, q01, top_rgb if top_rgb is not None else rgb)
        if not skip_bottom:
            self.quad(p00, p01, p11, p10, rgb)

    def cylinder(self, cx, cy, z0, z1, r0, r1, rgb, n=12, cap_top=True, cap_bot=False):
        pts0, pts1 = [], []
        for i in range(n):
            a = 2.0 * math.pi * i / n
            ca, sa = math.cos(a), math.sin(a)
            pts0.append((cx + ca * r0, cy + sa * r0, z0))
            pts1.append((cx + ca * r1, cy + sa * r1, z1))
        for i in range(n):
            j = (i + 1) % n
            self.quad(pts0[i], pts0[j], pts1[j], pts1[i], rgb)
        if cap_top:
            tc = (cx, cy, z1)
            for i in range(n):
                self.add_tri(tc, pts1[i], pts1[(i + 1) % n], rgb)
        if cap_bot:
            bc = (cx, cy, z0)
            for i in range(n):
                self.add_tri(bc, pts0[(i + 1) % n], pts0[i], rgb)

    def extrude_poly(self, poly, z0, z1, wall_rgb, top_rgb=None):
        """Extrude a 2D shapely Polygon from z0 to z1 with outer walls and a flat roof."""
        poly = shapely.geometry.polygon.orient(poly, 1.0)
        coords = list(poly.exterior.coords)
        for i in range(len(coords) - 1):
            a, b = coords[i], coords[i + 1]
            self.quad((a[0], a[1], z0), (b[0], b[1], z0), (b[0], b[1], z1), (a[0], a[1], z1), wall_rgb)
        c = poly.representative_point()
        trgb = top_rgb if top_rgb is not None else wall_rgb
        for i in range(len(coords) - 1):
            a, b = coords[i], coords[i + 1]
            self.add_tri((c.x, c.y, z1), (a[0], a[1], z1), (b[0], b[1], z1), trgb)

    def export(self, first_index):
        parts, arrays = [], []
        at = first_index
        for (rgb, lod) in sorted(self.buckets.keys()):
            tris = np.asarray(self.buckets[(rgb, lod)], dtype=np.float32)
            if not len(tris):
                continue
            tris[:, :, 0] -= self.ox
            tris[:, :, 1] -= self.oy
            arrays.append(tris)
            parts.append(dict(rgb=int(rgb), lod=float(lod), first=int(at), count=int(len(tris))))
            at += len(tris)
        return parts, arrays, at


# ---------------------------------------------------------------------------
# Track geometry extraction from rail.bin
# ---------------------------------------------------------------------------
def sample_route(route, s):
    L = route['len']
    pts = route['pts']
    n = len(pts)
    d = (s % L) if route['loop'] else max(0.0, min(L, s))
    step = L / max(1, n - 1)
    f = d / step
    i = max(0, min(n - 2, int(math.floor(f))))
    t = f - i
    a, b = pts[i], pts[i + 1]
    x = a[0] + (b[0] - a[0]) * t
    y = a[1] + (b[1] - a[1]) * t
    z = a[2] + (b[2] - a[2]) * t
    lo, hi = max(0, i - 1), min(n - 2, i + 1)
    ta, tb = pts[lo], pts[hi + 1]
    yaw = math.atan2(tb[1] - ta[1], tb[0] - ta[0])
    above = (a[3] == 1) if t < 0.5 else (b[3] == 1)
    return x, y, z, yaw, above


def station_track_groups(data, si):
    """Find above-ground track groups passing through station `si`, grouped by height & alignment."""
    stops = []
    for r in data['routes']:
        if r['line'] == 'SE':
            continue
        for d, idx, *_ in r['stops']:
            if idx == si:
                x, y, z, yaw, above = sample_route(r, d)
                if above:
                    stops.append((r, d, x, y, z, yaw))
    if not stops:
        return []
    groups = []
    for r, d, x, y, z, yaw in stops:
        lrt = r['line'] in LRT_LINES
        placed = False
        for g in groups:
            if g['lrt'] == lrt and abs(g['z'] - z) < 2.5 and abs(math.sin(g['yaw'] - yaw)) < 0.25 and math.hypot(g['x'] - x, g['y'] - y) < 55:
                g['stops'].append((r, d, x, y, z, yaw))
                placed = True
                break
        if not placed:
            groups.append(dict(lrt=lrt, line=r['line'], x=x, y=y, z=z, yaw=yaw, stops=[(r, d, x, y, z, yaw)]))
    return groups


# ---------------------------------------------------------------------------
# Elevated station exterior builders
# ---------------------------------------------------------------------------
def build_elevated_group(mb, g, style, T):
    """Build one elevated platform+roof+concourse+pier assembly following its actual curved tracks."""
    lrt = g['lrt']
    fam = style['family']
    roof_c = weather(style['roof'], 0.28 if fam in ('tile', 'malay', 'chinese') else 0.18)
    accent_c = weather(style.get('accent', 0x708088), 0.14)
    beam_c = weather(style.get('beam', accent_c), 0.16)
    wall_c = weather(style.get('wall', 0xd6d1c6), 0.12)
    conc_c = 0xc6c3ba
    pier_c = 0xaeaba2
    plat_c = 0x98938a

    r0, d0, _, _, _, _ = g['stops'][0]
    length = 56.0 if lrt else 142.0
    n_seg = 12 if lrt else (24 if fam == 'ribs' else 18)

    # Sample centreline and lateral extent across all tracks in this group
    frames = []
    for k in range(n_seg + 1):
        u = -0.5 + k / n_seg
        s_pos = d0 + u * length
        x, y, z, yaw, _ = sample_route(r0, s_pos)
        lx, ly = -math.sin(yaw), math.cos(yaw)
        offs = [0.0]
        for r, d, _, _, _, _ in g['stops'][1:]:
            best, best_off = 32.0, None
            for delta in range(-int(length * 0.6), int(length * 0.6) + 1, 4):
                qx, qy, qz, _, _ = sample_route(r, d + delta)
                if abs(qz - z) > 3.0:
                    continue
                dist = math.hypot(qx - x, qy - y)
                if dist < best:
                    best = dist
                    best_off = (qx - x) * lx + (qy - y) * ly
            if best_off is not None and all(abs(best_off - o) > 2.2 for o in offs):
                offs.append(best_off)
        offs.sort()
        margin = 4.2 if lrt else 5.4
        lo = min(offs) - margin
        hi = max(offs) + margin
        mid = 0.5 * (lo + hi)
        half = max(6.8 if lrt else 9.2, 0.5 * (hi - lo))
        frames.append((x + lx * mid, y + ly * mid, z, yaw, lx, ly, half, offs))

    def pt_at(k, v_norm, z_off):
        cx, cy, z, _, lx, ly, half, _ = frames[k]
        return (cx + lx * (v_norm * half), cy + ly * (v_norm * half), z + z_off)

    # 1. Track deck, platform slabs & side parapets
    deck_d = 1.15 if lrt else 1.85
    for k in range(n_seg):
        for side in (-1.0, 1.0):
            # Side fascia / parapet wall
            a0, b0 = pt_at(k, side, -deck_d), pt_at(k + 1, side, -deck_d)
            a1, b1 = pt_at(k, side, 1.35 if not lrt else 1.1), pt_at(k + 1, side, 1.35 if not lrt else 1.1)
            if side > 0:
                mb.quad(a0, b0, b1, a1, conc_c)
            else:
                mb.quad(b0, a0, a1, b1, conc_c)
        # Underside & top deck slab
        mb.quad(pt_at(k, -1.0, -deck_d), pt_at(k, 1.0, -deck_d), pt_at(k + 1, 1.0, -deck_d), pt_at(k + 1, -1.0, -deck_d), conc_c)
        mb.quad(pt_at(k, -0.85, 0.85), pt_at(k + 1, -0.85, 0.85), pt_at(k + 1, 0.85, 0.85), pt_at(k, 0.85, 0.85), plat_c)

    # 2. Concourse hall(s) below the middle of the station, split clear of any road passing underneath, plus viaduct piers
    c0, c1 = int(n_seg * 0.25), int(n_seg * 0.75)
    mid_k = n_seg // 2
    mcx, mcy, mz, myaw, _, _, mhalf, _ = frames[mid_k]
    gz = float(T(mcx, mcy))
    deck_bot = mz - deck_d
    if deck_bot - gz > 3.2:
        c_len = length * (0.48 if not lrt else 0.52)
        c_wid = mhalf * (1.55 if not lrt else 1.35)
        c_z0 = gz - 0.5
        c_z1 = deck_bot
        ca, sa = math.cos(myaw), math.sin(myaw)
        lx, ly = -sa, ca
        hl, hw = c_len * 0.5, c_wid * 0.5
        foot = shapely.Polygon([
            (mcx + ca * u + lx * v, mcy + sa * u + ly * v)
            for u, v in ((-hl, -hw), (hl, -hw), (hl, hw), (-hl, hw))
        ])
        band_c = 0x5c7474 if fam in ('slab', 'arch', 'ship', 'lrt-hub') else 0x545a58
        band_z0 = c_z0 + (c_z1 - c_z0) * 0.62
        for piece in shapely.get_parts(clear_of_roads(foot, c_z0, c_z1)):
            if piece.geom_type != 'Polygon' or piece.area < 25.0:
                continue
            mb.extrude_poly(piece, c_z0, band_z0, wall_c, conc_c)
            mb.extrude_poly(piece, band_z0, c_z1 - 0.25, band_c, conc_c)
            mb.extrude_poly(piece, c_z1 - 0.25, c_z1, wall_c, conc_c)
            if fam == 'malay' and 'canopy' in style:
                for cp in shapely.get_parts(clear_of_roads(piece.buffer(3.0), gz + 3.4, gz + 3.85)):
                    if cp.geom_type == 'Polygon' and cp.area > 5.0:
                        mb.extrude_poly(cp, gz + 3.4, gz + 3.85, style['canopy'])
        # Piers along the viaduct outside the concourse, kept clear of road lanes
        for k in range(1, n_seg, 3):
            if c0 <= k <= c1:
                continue
            px, py, pz, pyaw, plx, ply, phalf, _ = frames[k]
            pgz = float(T(px, py))
            if pz - deck_d - pgz < 1.5:
                continue
            for s_off in ((-0.45, 0.45) if not lrt else (0.0,)):
                qx, qy = px + plx * (s_off * phalf), py + ply * (s_off * phalf)
                if clear_of_roads(shapely.Point(qx, qy).buffer(0.75), pgz - 0.5, pz - deck_d).area < 1.0:
                    continue
                mb.box(qx, qy, pgz - 0.5, pz - deck_d, 1.3, 1.3, pyaw, pier_c)

    # 3. Architectural roof by family
    def sweep_profile(profile_fn, v_steps=10, eave_scale=1.08, end_caps=False, cap_rgb=None):
        """profile_fn(u_norm, v_norm) -> (v_scaled, z_off). u_norm in [0,1], v_norm in [-1,1]."""
        grid = []
        for k in range(n_seg + 1):
            u = k / n_seg
            row = []
            for j in range(v_steps + 1):
                vn = -1.0 + 2.0 * j / v_steps
                vs, zo = profile_fn(u, vn)
                row.append(pt_at(k, vs * eave_scale, zo))
            grid.append(row)
        for k in range(n_seg):
            for j in range(v_steps):
                mb.quad(grid[k][j], grid[k + 1][j], grid[k + 1][j + 1], grid[k][j + 1], roof_c, two_sided=True)
        if end_caps:
            col = cap_rgb if cap_rgb is not None else accent_c
            for k in (0, n_seg):
                cx_e, cy_e, z_e, _, _, _, _, _ = frames[k]
                base_p = (cx_e, cy_e, z_e + 4.4)
                for j in range(v_steps):
                    mb.add_tri(base_p, grid[k][j], grid[k][j + 1], col)
                    mb.add_tri(base_p, grid[k][j + 1], grid[k][j], col)
        return grid

    if fam == 'ribs':
        # Eastern EWL white parabolic vault with repeating proud arch ribs + coloured fascia beams
        grid = sweep_profile(lambda u, v: (v, 4.0 + 5.6 * (1.0 - abs(v) ** 1.85)), v_steps=10, eave_scale=1.08)
        for k in range(0, n_seg + 1):
            # Proud arch rib ring at each bay
            for j in range(10):
                p0, p1 = grid[k][j], grid[k][j + 1]
                q0, q1 = (p0[0], p0[1], p0[2] + 0.45), (p1[0], p1[1], p1[2] + 0.45)
                mb.quad(p0, p1, q1, q0, 0xeeeae0, two_sided=True)
        # Coloured longitudinal fascia beams along platform eaves
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.02, 4.0), pt_at(k + 1, side * 1.02, 4.0)
                mb.quad(a, b, (b[0], b[1], b[2] + 0.65), (a[0], a[1], a[2] + 0.65), accent_c, two_sided=True)

    elif fam == 'twinvault':
        # Tanah Merah: twin vaulted bays + red end blocks & fascia
        for sub_c in (-0.48, 0.48):
            sweep_profile(lambda u, v, sc=sub_c: (sc + v * 0.52, 4.4 + 3.6 * math.cos(v * math.pi * 0.46)), v_steps=8, eave_scale=1.08, end_caps=True, cap_rgb=accent_c)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.02, 4.1), pt_at(k + 1, side * 1.02, 4.1)
                mb.quad(a, b, (b[0], b[1], b[2] + 0.55), (a[0], a[1], a[2] + 0.55), accent_c, two_sided=True)

    elif fam in ('tile', 'malay', 'chinese', 'kampung'):
        pitch_h = 5.4 if fam in ('malay', 'chinese') else 4.8 if fam == 'tile' else 3.6
        horn = 1.5 if fam == 'malay' else 0.9 if fam == 'chinese' else 0.0
        curve = 1.45 if fam == 'chinese' else 1.2 if fam == 'malay' else 1.0

        def gable_prof(u, v):
            end_lift = horn * (max(0.0, 1.0 - min(u, 1.0 - u) / 0.16) ** 2) * (1.0 - abs(v))
            tier_drop = -0.55 if (fam in ('malay', 'chinese') and abs(v) > 0.55) else 0.0
            return (v, 4.2 + pitch_h * ((1.0 - abs(v)) ** curve) + end_lift + tier_drop)

        sweep_profile(gable_prof, v_steps=8, eave_scale=1.14)
        # Raised ridge vents (tile) or ridge beam
        for k in range(n_seg):
            a, b = pt_at(k, 0.0, 4.2 + pitch_h), pt_at(k + 1, 0.0, 4.2 + pitch_h)
            mb.quad(a, b, (b[0], b[1], b[2] + 0.45), (a[0], a[1], a[2] + 0.45), accent_c, two_sided=True)
        if fam == 'tile':
            for k in (int(n_seg * 0.2), int(n_seg * 0.5), int(n_seg * 0.8)):
                vx, vy, vz, vyaw, _, _, vhalf, _ = frames[k]
                mb.box(vx, vy, vz + 4.2 + pitch_h - 0.3, vz + 4.2 + pitch_h + 1.05, length * 0.18, vhalf * 0.45, vyaw, roof_c)
        # Accent eave beams & columns
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.12, 3.8), pt_at(k + 1, side * 1.12, 3.8)
                mb.quad(a, b, (b[0], b[1], b[2] + 0.45), (a[0], a[1], a[2] + 0.45), beam_c, two_sided=True)

    elif fam == 'monitors':
        # West-side flat louvred canopy with coloured sloping eaves + 5 roof monitors
        sweep_profile(lambda u, v: (v, 5.2 if abs(v) < 0.72 else 5.2 - (abs(v) - 0.72) * 4.2), v_steps=6, eave_scale=1.08)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.08, 3.9), pt_at(k + 1, side * 1.08, 3.9)
                mb.quad(a, b, (b[0], b[1], b[2] + 0.45), (a[0], a[1], a[2] + 0.45), accent_c, two_sided=True)
        for frac in (0.14, 0.32, 0.5, 0.68, 0.86):
            mk = int(round(frac * n_seg))
            mx, my, mz_m, myaw_m, _, _, mhalf_m, _ = frames[mk]
            mb.box(mx, my, mz_m + 5.2, mz_m + 6.75, 11.5, min(5.2, mhalf_m * 0.55), myaw_m, roof_c, 0xb5b4ad)

    elif fam == 'slab':
        # 1987 concrete slab roof with chamfered edges and sloped brown acoustic parapets
        sweep_profile(lambda u, v: (v, 5.0 + (0.65 if abs(v) > 0.65 else 0.0)), v_steps=6, eave_scale=1.12)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a0, b0 = pt_at(k, side * 1.04, -1.2), pt_at(k + 1, side * 1.04, -1.2)
                a1, b1 = pt_at(k, side * 1.14, 1.6), pt_at(k + 1, side * 1.14, 1.6)
                mb.quad(a0, b0, b1, a1, accent_c, two_sided=True)

    elif fam == 'arch':
        # Dover: shallow silver longitudinal arch tapering at both ends
        sweep_profile(lambda u, v: (v, 4.4 + 4.8 * (1.0 - (2.0 * u - 1.0) ** 2) - 1.1 * (v ** 2)), v_steps=8, eave_scale=1.14)

    elif fam == 'scales':
        # Tuas West Extension: soaring metallic vault with coloured sawtooth skirts
        sweep_profile(lambda u, v: (v, 4.5 + 5.8 * math.cos(v * math.pi * 0.45)), v_steps=10, eave_scale=1.1)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.1, 3.6), pt_at(k + 1, side * 1.1, 3.6)
                mb.quad(a, b, (b[0], b[1], b[2] + 1.1), (a[0], a[1], a[2] + 1.1), accent_c, two_sided=True)

    elif fam == 'ship':
        # Canberra: swept aerodynamic roof with upturned ends + curved white hull band
        sweep_profile(lambda u, v: (v * (1.0 - 0.25 * max(0.0, abs(2.0 * u - 1.0) - 0.75) ** 2),
                                    5.2 + 2.4 * (abs(2.0 * u - 1.0) ** 2.4) - 0.85 * (abs(v) ** 3)), v_steps=8, eave_scale=1.14)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.04, 0.2), pt_at(k + 1, side * 1.04, 0.2)
                mb.quad(a, b, (b[0], b[1], b[2] + 1.5), (a[0], a[1], a[2] + 1.5), 0xe4e4de, two_sided=True)

    elif fam == 'disc':
        # Expo: tapered titanium blade roof + 40m stainless steel disc over the entrance plaza
        sweep_profile(lambda u, v: (v * math.sqrt(max(0.08, 1.0 - (2.0 * u - 1.0) ** 4)),
                                    4.4 + 4.4 * (1.0 - 0.45 * (2.0 * u - 1.0) ** 2) * ((1.0 - 0.9 * v * v) ** 0.6)), v_steps=10, eave_scale=1.16)
        dx, dy, dz, _, dlx, dly, dhalf, _ = frames[max(1, n_seg // 5)]
        dcx, dcy = dx + dlx * (dhalf * 0.65), dy + dly * (dhalf * 0.65)
        mb.cylinder(dcx, dcy, dz + 8.6, dz + 10.4, 20.0, 11.0, 0xd0d4d6, n=28, cap_top=True, cap_bot=False)
        mb.cylinder(dcx, dcy, dz + 6.8, dz + 8.6, 5.8, 19.6, 0xc2c6c8, n=28, cap_top=False, cap_bot=True)

    elif fam == 'lid':
        # Jurong East: wide red space-frame lid spanning three islands
        sweep_profile(lambda u, v: (v, 7.2), v_steps=4, eave_scale=1.16)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.16, 6.2), pt_at(k + 1, side * 1.16, 6.2)
                mb.quad(a, b, (b[0], b[1], b[2] + 1.05), (a[0], a[1], a[2] + 1.05), roof_c, two_sided=True)

    elif fam == 'hip':
        # Bishan: low hipped metallic roof with raised central lantern
        sweep_profile(lambda u, v: (v, 4.8 + 3.4 * max(0.0, 1.0 - max(abs(v), abs(2.0 * u - 1.0) * 0.9))), v_steps=6, eave_scale=1.18)
        mb.box(mcx, mcy, mz + 7.6, mz + 9.2, length * 0.42, mhalf * 0.65, myaw, 0x828c92, roof_c)

    elif fam == 'lrt-bp':
        # Bukit Panjang LRT: navy segmental arch + cream side boxes
        sweep_profile(lambda u, v: (v, 3.8 + 2.8 * (1.0 - v * v)), v_steps=8, eave_scale=1.14)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.02, 0.0), pt_at(k + 1, side * 1.02, 0.0)
                mb.quad(a, b, (b[0], b[1], b[2] + 2.4), (a[0], a[1], a[2] + 2.4), 0xddd3bd, two_sided=True)
                mb.quad((a[0], a[1], a[2] + 2.4), (b[0], b[1], b[2] + 2.4), (b[0], b[1], b[2] + 3.7), (a[0], a[1], a[2] + 3.7), 0x5c8fa4, two_sided=True)

    elif fam in ('lrt-sk', 'lrt-pg', 'lrt-tree', 'lrt-hub'):
        rise = 4.2 if fam == 'lrt-hub' else 2.2
        sweep_profile(lambda u, v: (v, 3.9 + rise * (1.0 - abs(v) ** 2.0)), v_steps=8, eave_scale=1.14)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 0.9, 3.4), pt_at(k + 1, side * 0.9, 3.4)
                mb.quad(a, b, (b[0], b[1], b[2] + 0.55), (a[0], a[1], a[2] + 0.55), accent_c, two_sided=True)

    else:
        # Default barrel / lattice vault (Woodlands, Pioneer, Joo Koon, fallback)
        sweep_profile(lambda u, v: (v, 4.1 + 4.4 * math.cos(v * math.pi * 0.45)), v_steps=8, eave_scale=1.1)
        for k in range(n_seg):
            for side in (-1.0, 1.0):
                a, b = pt_at(k, side * 1.08, 3.7), pt_at(k + 1, side * 1.08, 3.7)
                mb.quad(a, b, (b[0], b[1], b[2] + 0.5), (a[0], a[1], a[2] + 0.5), accent_c, two_sided=True)

    # 4. Roof support columns along platform edges
    col_c = style.get('col', beam_c if fam in ('tile', 'malay', 'monitors') else 0xdcd8cc)
    step = 3 if not lrt else 4
    for k in range(1, n_seg, step):
        px, py, pz, pyaw, plx, ply, phalf, _ = frames[k]
        for side in (-0.75, 0.75):
            mb.box(px + plx * (side * phalf), py + ply * (side * phalf), pz + 0.8, pz + 4.4, 0.55, 0.55, pyaw, col_c)


# ---------------------------------------------------------------------------
# Underground station entrance pavilion builders (clean-room)
# ---------------------------------------------------------------------------
def build_entrance_pavilion(mb, x, y, gz, yaw, family, palette):
    """Build a detailed street-level MRT entrance pavilion centred around exit (x, y) facing yaw."""
    roof_c = weather(palette['roof'], 0.14)
    wall_c = weather(palette['wall'], 0.12)
    acc_c = palette['accent']
    glass_c = 0x88a8ac
    kerb_c = 0x9c9890
    plinth = 0.65

    ca, sa = math.cos(yaw), math.sin(yaw)
    lx, ly = -sa, ca

    def at(al, ac):
        return x + ca * al + lx * ac, y + sa * al + ly * ac

    # Plinth + entrance steps facing +along (towards street)
    px, py = at(-1.0, 0.0)
    mb.box(px, py, gz - 0.4, gz + plinth, 9.2, 6.2, yaw, kerb_c, 0xb4ada2)
    for step_i in range(3):
        sx, sy = at(3.9 + step_i * 0.45, 0.0)
        mb.box(sx, sy, gz - 0.2, gz + plinth * (1.0 - (step_i + 1) / 3.5), 0.48, 5.8, yaw, 0xa8a196)

    # Rear and side enclosure walls (glazing or solid cladding depending on family)
    wx, wy = at(-5.3, 0.0)
    mb.box(wx, wy, gz + plinth, gz + 3.6, 0.35, 5.8, yaw, wall_c)
    for side in (-1.0, 1.0):
        sx, sy = at(-2.0, side * 2.85)
        mb.box(sx, sy, gz + plinth, gz + 1.4, 6.6, 0.28, yaw, kerb_c)
        mb.box(sx, sy, gz + 1.4, gz + 3.55, 6.4, 0.14, yaw, glass_c if family not in ('brick', 'terracotta', 'horn') else wall_c)
    # Front columns
    for side in (-1.0, 1.0):
        fx, fy = at(3.1, side * 2.75)
        mb.box(fx, fy, gz + plinth, gz + 3.7, 0.28, 0.28, yaw, 0xd8dcd8)

    # Architectural roof by pavilion family
    rx, ry = at(-0.4, 0.0)
    if family == 'colonial':
        # Raffles Place: pitched white gabled pavilion with classical cornice & pediments
        mb.box(rx, ry, gz + 3.6, gz + 4.35, 11.4, 7.6, yaw, wall_c)
        for s_i in range(4):
            w_s = 7.4 * (1.0 - s_i / 4.2)
            mb.box(rx, ry, gz + 4.35 + s_i * 0.55, gz + 4.9 + s_i * 0.55, 11.0, w_s, yaw, roof_c)
    elif family == 'bubble':
        # Marina Bay: translucent ETFE dome cushions on branching steel frame
        mb.cylinder(rx, ry, gz + 3.6, gz + 5.8, 5.2, 2.2, roof_c, n=16)
        mb.cylinder(rx, ry, gz + 5.8, gz + 6.4, 2.2, 0.3, roof_c, n=16)
    elif family == 'glass-drum':
        # Dhoby Ghaut / Telok Ayer / one-north: circular glazed drum + cantilevered rim
        mb.cylinder(rx, ry, gz + plinth, gz + 3.9, 4.4, 4.4, glass_c, n=18, cap_top=False)
        mb.cylinder(rx, ry, gz + 3.85, gz + 4.35, 5.2, 5.2, roof_c, n=18)
    elif family == 'saucer':
        # Hougang: flying-saucer circular disc roof
        mb.cylinder(rx, ry, gz + 3.7, gz + 4.5, 6.4, 4.8, roof_c, n=20)
        mb.cylinder(rx, ry, gz + 4.5, gz + 5.0, 4.8, 0.6, roof_c, n=20)
    elif family == 'horn':
        # Stadium: flared dark-metal horn canopy rising toward the mouth
        for i in range(5):
            u = i / 4.0
            hx, hy = at(-5.0 + u * 10.5, 0.0)
            mb.box(hx, hy, gz + 3.6 + u * 2.2, gz + 4.15 + u * 2.2, 2.7, 7.2 + u * 2.4, yaw, roof_c)
    elif family == 'black-fold':
        # Orchard / Marina South Pier: steep dark folded roof planes
        mb.box(rx, ry, gz + 3.5, gz + 4.1, 11.4, 7.6, yaw, roof_c)
        mb.box(*at(-1.8, 0.0), gz + 4.1, gz + 5.5, 6.4, 6.8, yaw, wall_c)
    elif family == 'cream-hip':
        # Bugis / Lavender: cream pavilion with low hipped roof
        mb.box(rx, ry, gz + 3.5, gz + 4.0, 11.2, 7.4, yaw, wall_c)
        mb.box(rx, ry, gz + 4.0, gz + 4.85, 8.4, 5.0, yaw, roof_c)
        mb.box(rx, ry, gz + 4.85, gz + 5.35, 5.4, 2.4, yaw, roof_c)
    elif family == 'arch-glass':
        # Boon Keng / Chinatown: curved vaulted glass canopy
        for s_i in (-2, -1, 0, 1, 2):
            off = s_i * 1.45
            z_arch = gz + 3.75 + 1.45 * (1.0 - (s_i / 2.4) ** 2)
            ax, ay = at(-0.4, off)
            mb.box(ax, ay, z_arch, z_arch + 0.25, 11.4, 1.5, yaw, roof_c)
    elif family == 'tents':
        # Buangkok: twin sculptural fabric peaks
        for u_off in (-2.5, 2.2):
            tx, ty = at(u_off, 0.0)
            mb.cylinder(tx, ty, gz + 3.7, gz + 5.7, 3.6, 0.4, roof_c, n=12)
    elif family == 'cube':
        # Serangoon: bold open coloured portal cube around a white wedge
        mb.box(rx, ry, gz + 3.6, gz + 4.2, 11.0, 7.4, yaw, roof_c)
        mb.box(*at(3.6, 0.0), gz + 4.2, gz + 4.75, 0.55, 7.8, yaw, acc_c)
        for side in (-1.0, 1.0):
            mb.box(*at(3.6, side * 3.6), gz, gz + 4.75, 0.55, 0.55, yaw, acc_c)
    elif family in ('fan', 'timber', 'dtl-rake', 'wedge', 'wave'):
        # Raking / rising architectural roof tilting upward toward the street entrance
        for i in range(4):
            u = i / 3.0
            tx, ty = at(-4.6 + u * 9.0, 0.0)
            z_r = gz + 3.3 + u * 1.35
            mb.box(tx, ty, z_r, z_r + 0.38, 3.2, 7.6 + (0.8 * u if family == 'fan' else 0.0), yaw, roof_c)
            if family in ('timber', 'fan'):
                mb.box(tx, ty, z_r - 0.14, z_r, 3.0, 7.2, yaw, wall_c)
    elif family == 'skylight':
        # CCL standard: flat roof with recessed central skylight & red/accent inner frame
        mb.box(rx, ry, gz + 3.6, gz + 4.15, 11.4, 7.6, yaw, roof_c)
        mb.box(rx, ry, gz + 4.15, gz + 4.55, 6.2, 3.4, yaw, 0xcad8dc)
        mb.box(*at(5.1, 0.0), gz + 3.55, gz + 4.15, 0.25, 7.6, yaw, acc_c)
    elif family == 'facet':
        # Napier: green faceted canopy with perforated screens
        mb.box(rx, ry, gz + 3.7, gz + 4.35, 11.2, 7.6, yaw, roof_c)
        mb.box(*at(1.2, 0.0), gz + 4.35, gz + 4.9, 5.4, 6.2, yaw, wall_c)
    else:
        # Clean modern glass-box / white-box / brick / terracotta / truss pavilion
        mb.box(rx, ry, gz + 3.6, gz + 4.15, 11.2, 7.4, yaw, roof_c)
        mb.box(*at(5.0, 0.0), gz + 3.35, gz + 3.85, 0.28, 7.4, yaw, acc_c)

    # Return ground mouth polygon [x, y] so trees/lamps/OSM boxes clear the entrance
    return [[round(p[0], 2), round(p[1], 2)] for p in (at(5.6, -3.5), at(5.6, 3.5), at(-6.0, 3.5), at(-6.0, -3.5))]


STADIUM = (32681.61, 31690.26, -0.43448)    # middle of the platform in SVY21, and the way the platform runs, as sg-mrt has it


def build_stadium_station(mb, far, st, T):
    """Stadium (CC6, WOHA Architects), drawn from the architect's photos and the mapped outline: a 230 m hall of taupe boards with one straight flank and one
    long hollow curve, thick walls that lean inwards, louvres and a strip of slanted windows along the middle, and a mouth at each end under one tilted ceiling.
    The same shell is seen from afar and from the gates. What `far` holds fills the mouths from a distance and gives way to the real hall on coming near."""
    ox, oy, yaw = STADIUM
    c, n = math.cos(yaw), math.sin(yaw)
    gz = float(T(ox, oy))

    def xy(s, t): return ox + c * s - n * t, oy - n * s - c * t
    def P(s, t, h): return (*xy(s, t), gz + h)
    def G(s, t): return float(T(*xy(s, t))) - gz

    board = (0x807870, 0x807870, 0x787068, 0x807870)
    dark = weather(0x3a3735, 0.1)
    roof_c, edge_c = weather(0x8f908c, 0.14), weather(0xdcdcd6, 0.08)
    soffit = (0x686860, 0x606058)
    glass_c, pane_c, sky_c, steel_c = weather(0x3c4a50, 0.1), weather(0x56707a, 0.14), weather(0x9fb4b8, 0.14), weather(0xa8acae, 0.1)
    floor_c, band_c, paving = weather(0xb8b3a8, 0.14), weather(0x6f6b66, 0.12), (0x888888, 0x808080)

    A, B = -119.5, 113.0                                                       # the west mouth (Exit A) and the east mouth (Exit B)
    ease = lambda u: (lambda q: q * q * (3 - 2 * q))(min(1.0, max(0.0, u)))
    mouth = lambda s: ease((abs(s) - 52.0) / 58.0)                             # 0 along the hall, 1 at the mouths
    top = lambda s: 9.35 + 1.9 * ease((abs(s) - 58.0) / 60.0) + (0.5 if s > 0 else 0.0) * mouth(s)
    foot = lambda s, side: 11.5 + 1.2 * max(0.0, s) / 113.0 if side > 0 else -11.0 - (6.0 if s < 0 else 4.4) * (abs(s) / 116.0) ** 2
    lean = lambda s: 0.45 + 2.1 * mouth(s)                                     # how far the outside leans in at the top
    thick = lambda s: 0.5 + 1.9 * mouth(s)                                     # at the foot; the top is thinner
    def outer(s, side, h): return foot(s, side) - side * lean(s) * max(0.0, h) / top(s)
    def inner(s, side, h): return foot(s, side) - side * (thick(s) + (lean(s) + 0.9 * mouth(s)) * max(0.0, h) / top(s))

    cuts = lambda a, b, step: [a + (b - a) * i / max(1, round((b - a) / step)) for i in range(max(1, round((b - a) / step)) + 1)]
    S = sorted({*cuts(A, -76, 7.3), *cuts(-76, 72, 7.4), *cuts(72, B, 6.9)})
    windows = lambda s: -76 <= s <= 72

    def skin(line, side, s0, s1, h0, h1, rgb, out, m=mb):
        """A strip of wall between two heights, seen from the outside (out = 1) or from the mouth."""
        a, b, d, e = (P(s0, line(s0, side, h0), h0), P(s1, line(s1, side, h0), h0), P(s1, line(s1, side, h1), h1), P(s0, line(s0, side, h1), h1))
        m.quad(*((b, a, e, d) if (side < 0) == (out > 0) else (a, b, d, e)), rgb)

    k = 0
    for side in (-1, 1):
        for s0, s1 in zip(S[:-1], S[1:]):
            m = (s0 + s1) / 2
            H = lambda s, j, N=15: -1.2 + (top(s) + 0.25 + 1.2) * j / N
            for j in range(15):
                lo, hi = H(m, j), H(m, j + 1)
                open_ = (lo + hi) / 2 > 2.4 and (lo + hi) / 2 < top(m) - 0.5 and -76 - lo * 0.9 < m < 72 + lo * 0.9
                k += 1
                tone = board[(j * 7 + (3 if side > 0 else 0)) % 4]
                def face(line, rgb, out):
                    a, b, d, e = (P(s, line(s, side, h), h) for s, h in ((s0, H(s0, j)), (s1, H(s1, j)), (s1, H(s1, j + 1)), (s0, H(s0, j + 1))))
                    mb.quad(*((b, a, e, d) if (side < 0) == (out > 0) else (a, b, d, e)), rgb)
                face(outer, dark if open_ else tone, 1)
                if abs(m) > 52: face(inner, board[(j * 5 + 1) % 4], -1)
            for h in cuts(2.45, top(m) - 0.55, 0.62):                          # blades of the louvres, standing a little proud of the dark behind them; their run widens upwards
                if -76 - h * 0.9 < m < 72 + h * 0.9:
                    a = lambda s, v, o: P(s, outer(s, side, v) + side * o, v)
                    q = (a(s0, h, 0.05), a(s1, h, 0.05), a(s1, h + 0.34, 0.2), a(s0, h + 0.34, 0.2))
                    mb.quad(*(q if side > 0 else (q[1], q[0], q[3], q[2])), board[2], two_sided=True)
            if windows(m):                                                     # tall narrow windows along the foot, between dark posts, leaning out to the ground
                w = lambda s, h, o: P(s, outer(s, side, h) + side * o, h)
                turn = lambda v: v if side > 0 else (v[1], v[0], v[3], v[2])
                g0, g1 = G(s0, outer(s0, side, 0) + side * 1.2), G(s1, outer(s1, side, 0) + side * 1.2)
                mb.quad(*turn((w(s0, g0 - 0.2, 0.95), w(s1, g1 - 0.2, 0.95), w(s1, 2.3, 0.1), w(s0, 2.3, 0.1))), pane_c)
                for i in range(6):
                    p, g = s0 + (s1 - s0) * (i + 0.5) / 6, g0 + (g1 - g0) * (i + 0.5) / 6
                    mb.quad(*turn((w(p - 0.13, g - 0.2, 1.05), w(p + 0.13, g - 0.2, 1.05), w(p + 0.13, 2.35, 0.2), w(p - 0.13, 2.35, 0.2))), dark)
            # coping
            v = [P(s, line(s, side, top(s) + 0.25), top(s) + 0.25) for s, line in ((s0, outer), (s1, outer), (s1, inner), (s0, inner))]
            mb.quad(*(v if side < 0 else v[::-1]), roof_c, two_sided=True)
        for s in (A, B):                                                       # the ends of the walls
            d = 1 if s > 0 else -1
            for j in range(15):
                h0, h1 = -1.2 + (top(s) + 1.45) * j / 15, -1.2 + (top(s) + 1.45) * (j + 1) / 15
                v = (P(s, outer(s, side, h0), h0), P(s, inner(s, side, h0), h0), P(s, inner(s, side, h1), h1), P(s, outer(s, side, h1), h1))
                mb.quad(*(v if side * d > 0 else v[::-1]), board[(j * 7 + 2) % 4])

    # the roof, with a strip of daylight over the platform
    gap = 0.35
    for s0, s1 in zip(S[:-1], S[1:]):
        L, R = (lambda s: inner(s, -1, top(s)) + (gap if abs(s) > 52 else -0.3)), (lambda s: inner(s, 1, top(s)) - (gap if abs(s) > 52 else -0.3))
        q = lambda a, b, h: (P(s0, a(s0), top(s0) + h), P(s1, a(s1), top(s1) + h), P(s1, b(s1), top(s1) + h), P(s0, b(s0), top(s0) + h))
        v = q(L, R, 0.3); mb.quad(*v[::-1], roof_c)
        if abs((s0 + s1) / 2) < 46:
            v = q(lambda s: -1.3, lambda s: 1.5, 0.75); mb.quad(*v[::-1], sky_c)
            for a, e in ((lambda s: -1.3, 1), (lambda s: 1.5, -1)):
                v = (P(s0, a(s0), top(s0) + 0.3), P(s1, a(s1), top(s1) + 0.3), P(s1, a(s1), top(s1) + 0.75), P(s0, a(s0), top(s0) + 0.75)); mb.quad(*v, edge_c, two_sided=True)
    for s, end in ((A, -52.4), (B, 52.65)):
        d = 1 if s > 0 else -1
        # one flat ceiling of long planks, from the lip down to the glass screen over the gates
        low = 5.3
        lip = s + d * 0.9
        under = lambda q, d=d, s=s, end=end: low + (top(s) - 0.15 - low) * ((q - end) / (s - end)) ** 0.9 if (q - end) * d > 0 else low
        N, across = cuts(0, 1, 1 / 9), 14
        for i in range(9):
            a, b = end + (lip - end) * N[i], end + (lip - end) * N[i + 1]
            for j in range(across):
                f = lambda q, j: (lambda L, R: L + (R - L) * j / across)(inner(max(A, min(B, q)), -1, under(q)) + gap, inner(max(A, min(B, q)), 1, under(q)) - gap)
                v = (P(a, f(a, j), under(a)), P(b, f(b, j), under(b)), P(b, f(b, j + 1), under(b)), P(a, f(a, j + 1), under(a)))
                mb.quad(*(v if d > 0 else v[::-1]), soffit[j % 2])
        L, R = inner(s, -1, top(s)) + gap, inner(s, 1, top(s)) - gap
        v = (P(lip, R, under(lip)), P(lip, L, under(lip)), P(lip, L, top(s) + 0.42), P(lip, R, top(s) + 0.42)); mb.quad(*(v if d > 0 else v[::-1]), edge_c)     # its white leading edge
        v = (P(s - d * 1.2, R, top(s) + 0.3), P(s - d * 1.2, L, top(s) + 0.3), P(lip, L, top(s) + 0.42), P(lip, R, top(s) + 0.42)); mb.quad(*(v if d < 0 else v[::-1]), edge_c)
        for t in (L, R): mb.quad(P(lip, t, under(lip)), P(s - d * 3, t, under(s - d * 3)), P(s - d * 3, t, top(s) + 0.3), P(lip, t, top(s) + 0.42), edge_c, two_sided=True)
        # dark glass above the gates
        L, R = inner(end, -1, 3), inner(end, 1, 3)
        v = (P(end, R, 3.35), P(end, L, 3.35), P(end, L, low + 0.1), P(end, R, low + 0.1)); mb.quad(*(v if d > 0 else v[::-1]), glass_c)
        for i in range(9):
            t = L + (R - L) * (i + 0.5) / 9; mb.box(*xy(end + d * 0.05, t), gz + 3.35, gz + low, 0.08, 0.08, -yaw, steel_c)
        mb.box(*xy(end, (L + R) / 2), gz + 3.2, gz + 3.45, 0.25, R - L, -yaw, steel_c)
        # granite floor with dark slanting bands, laid on the ground
        for i in range(12):
            a, b = end + (s - end) * i / 12, end + (s - end) * (i + 1) / 12
            for j in range(6):
                f = lambda q, j: (lambda L, R: L + (R - L) * j / 6)(inner(q, -1, 0) - 0.3, inner(q, 1, 0) + 0.3)
                v = [P(q, t, G(q, t) + 0.22) for q, t in ((a, f(a, j)), (b, f(b, j)), (b, f(b, j + 1)), (a, f(a, j + 1)))]
                mb.quad(*(v if d < 0 else v[::-1]), floor_c)
        for i in range(8):
            a = end + (s - end) * (i + 0.4) / 8
            for j in range(4):
                lo, hi = inner(a, -1, 0) + 0.4, inner(a, 1, 0) - 0.4
                t0, t1 = lo + (hi - lo) * j / 4, lo + (hi - lo) * (j + 1) / 4
                g = lambda t, a=a, lo=lo, hi=hi: a + d * 3.2 * ((t - lo) / (hi - lo) - 0.5)
                v = [P(q, t, G(q, t) + 0.245) for q, t in ((g(t0) - 0.3, t0), (g(t0) + 0.3, t0), (g(t1) + 0.3, t1), (g(t1) - 0.3, t1))]
                mb.quad(*v[::-1], band_c)
        for i in range(7):                                                     # the paved square before it, where no road runs
            a, b = s + d * i * 4.5, s + d * (i + 1) * 4.5
            for j in range(9):
                t0, t1 = (foot(s, -1) - i * 0.8) + (foot(s, 1) - foot(s, -1) + i * 1.6) * j / 9, (foot(s, -1) - i * 0.8) + (foot(s, 1) - foot(s, -1) + i * 1.6) * (j + 1) / 9
                spot = shapely.Polygon([xy(a, t0), xy(b, t0), xy(b, t1), xy(a, t1)])
                if clear_of_roads(spot, gz, gz + 1).area < spot.area * 0.98: continue
                v = [P(q, t, G(q, t) + 0.21) for q, t in ((a, t0), (b, t0), (b, t1), (a, t1))]
                mb.quad(*(v if d < 0 else v[::-1]), paving[(i * 5 + j * 3) % 3 > 1])
        for i in range(13):                                                    # a row of steel bollards across the mouth
            lo, hi = inner(s, -1, 0) + 0.8, inner(s, 1, 0) - 0.8
            t = lo + (hi - lo) * i / 12; x, y = xy(s - d * 1.5, t); z = gz + G(s - d * 1.5, t) + 0.2
            mb.cylinder(x, y, z, z + 1.0, 0.11, 0.11, steel_c, n=8)
        # from afar: the hall in shadow behind the gates
        v = (P(end - d * 9, 10.2, 0), P(end - d * 9, -10.2, 0), P(end - d * 9, -10.2, 8.8), P(end - d * 9, 10.2, 8.8)); far.quad(*(v if d > 0 else v[::-1]), weather(0x6e6a62, 0.1))
        v = [P(q, t, 0.3) for q, t in ((end, -10.3), (end, 10.3), (end - d * 9, 10.3), (end - d * 9, -10.3))]; far.quad(*(v if d < 0 else v[::-1]), floor_c, two_sided=True)
        for i in range(9): far.box(*xy(end - d * 4.5, -6.5 + i * 1.5), gz + 0.3, gz + 1.25, 1.6, 0.25, -yaw, steel_c)

    exits_out = []
    for ex in st.get('exits', []):
        code, ex_x, ex_y, ex_z = ex[0], float(ex[1]), float(ex[2]), float(ex[3])
        if len(ex) > 4 and bool(ex[4]):
            exits_out.append([code, 'door', ex_x, ex_y, ex_z, None]); continue
        west = (ex_x - ox) * c - (ex_y - oy) * n < 0
        s, d = (A, -1) if west else (B, 1)
        ring = [(s + d * 3, foot(s, -1)), (s + d * 3, foot(s, 1)), (s - d * 60, foot(s - d * 60, 1)), (s - d * 60, foot(s - d * 60, -1))]
        exits_out.append([code, 'underground', ex_x, ex_y, float(T(ex_x, ex_y)), [[round(v, 2) for v in xy(*q)] for q in ring]])
    return exits_out


def surveyed(st, T, up):
    """The ways in of a station that has no plan yet, as mouths.ts would list them, from LTA's exit points."""
    out = []
    for code, x, y, z, *indoors in st.get('exits', []):
        if indoors and indoors[0]:
            out.append([code, 'door', x, y, z, 0., None]); continue
        yaw = math.atan2(y - st['y'], x - st['x']); ca, sa = math.cos(yaw), math.sin(yaw)
        ring = [[round(x + ca * u - sa * v, 2), round(y + sa * u + ca * v, 2)] for u, v in ((2.5, -3.5), (2.5, 3.5), (-8.5, 3.5), (-8.5, -3.5))]
        out.append([code, 'street' if up else 'underground', x, y, float(T(x, y)), yaw, ring])
    return out


def build_all():
    MOUTHS = json.load(open(f'{WORK}/mouths.json')) if os.path.exists(f'{WORK}/mouths.json') else {}
    if not os.path.exists(RAIL_BIN):
        print('No rail.bin yet: skipping clean-room station exteriors.')
        return
    raw = open(RAIL_BIN, 'rb').read()
    data = json.loads((gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw).decode('utf-8'))
    T = Terrain()

    out, tris_all = [], []
    at = 0
    up_count = dn_count = 0

    for si, st in enumerate(data['stations']):
        lines = [l for l in st.get('lines', []) if l != 'SE']
        if not lines:
            continue
        name = st['name']
        slug = slugify(name)
        ox, oy = float(st['x']), float(st['y'])
        gz = float(T(ox, oy))
        mb, whole = MeshBuilder(ox, oy), None                                  # whole: a shell that stays when the station itself is drawn in its place

        # 1. Above-ground elevated roofs, platforms, concourses, and piers
        groups = station_track_groups(data, si)
        pads = []
        for g in groups:
            if g['lrt']:
                default_fam = 'lrt-bp' if g['line'] == 'BP' else 'lrt-sk' if g['line'] == 'SK' else 'lrt-pg'
                default_style = {
                    'lrt-bp': dict(family='lrt-bp', roof=0x2e3866, accent=0x2e3866, wall=0xddd3bd),
                    'lrt-sk': dict(family='lrt-sk', roof=0xbac2c4, accent=0x3f6e92, wall=0xb8b5a9),
                    'lrt-pg': dict(family='lrt-pg', roof=0x688c80, accent=0x7e3a30, wall=0xb8b5a9),
                }[default_fam]
            else:
                default_style = dict(family='barrel', roof=0xc4c6c4, accent=0x708088, wall=0xd4cfc4)
            style = ELEVATED_STYLES.get(slug, default_style)
            build_elevated_group(mb, g, style, T)
            pads.append([56.0 if g['lrt'] else 142.0, 14.0 if g['lrt'] else 19.0, round(g['x'], 1), round(g['y'], 1), round(g['z'], 2), 1])

        # 2. Ways in from the street, where the station's own plan opens them (mouths.ts); LTA's points until there is a plan
        exits_out = []
        if slug == 'stadium' and not groups:
            whole = MeshBuilder(ox, oy)
            exits_out = build_stadium_station(whole, mb, st, T)
        else:
            lead_line = lines[0]
            ent_fam, ent_pal = ENTRANCE_STYLE_BY_STATION.get(slug, LINE_DEFAULT_ENTRANCE.get(lead_line, LINE_DEFAULT_ENTRANCE['EW']))
            for code, style, x, y, z, yaw, ring in MOUTHS.get(slug) or surveyed(st, T, bool(groups)):
                if style == 'underground':                                     # the shelter stands over the opening, its front where the steps reach the street
                    build_entrance_pavilion(mb, x - 2.5 * math.cos(yaw), y - 2.5 * math.sin(yaw), float(T(x, y)), yaw, ent_fam, ent_pal)
                exits_out.append([code, style, x, y, z, ring])

        if whole:
            parts, arrays, at = whole.export(at)
            tris_all.extend(arrays)
            out.append(dict(slug=f'{slug}-shell', name=name, at=[ox, oy], ground=gz, parts=parts, pads=[], exits=[]))
        parts, arrays, at = mb.export(at)
        tris_all.extend(arrays)
        if groups:
            up_count += 1
        elif parts:
            dn_count += 1
        out.append(dict(slug=slug, name=name, at=[ox, oy], ground=gz, parts=parts, pads=pads, exits=exits_out))

    json.dump(out, open(f'{WORK}/shells.json', 'w'), separators=(',', ':'))
    if tris_all:
        np.concatenate(tris_all, axis=0).astype('<f4').tofile(f'{WORK}/shells.bin')
    else:
        open(f'{WORK}/shells.bin', 'wb').close()
    shelled = [s for s in out if s['parts']]
    total_tris = sum(p['count'] for s in shelled for p in s['parts'])
    max_parts = max((len(s['parts']) for s in shelled), default=0)
    print(f'{len(out)} stations ({up_count} elevated, {dn_count} underground pavilions); {total_tris} triangles; max parts {max_parts}')


if __name__ == '__main__':
    build_all()
