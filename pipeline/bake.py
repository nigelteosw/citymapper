"""Mesh everything into 1 km tiles of clustered, quantised primitives. See src/engine/format.ts for the layout."""
import colorsys
import gzip
import json
import math
import pickle
import re
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
import geopandas as gpd
import mapbox_earcut as earcut
import lights
import sites
import skins
from roads import passages
import exits
import stations
import viaducts
from split import BAKED, pack
import numpy as np
import shapely
import warnings
import zlib
from common import *

warnings.filterwarnings('ignore', 'invalid value encountered in oriented_envelope')
KIND = ['residential', 'hdb', 'landed', 'commercial', 'industrial', 'civic', 'religious', 'transport', 'carpark', 'roof', 'tank', 'construction', 'other', 'infra']
CSS = dict(white=0xf2f0ea, grey=0x9a9a98, gray=0x9a9a98, black=0x2c2c2e, red=0xa8453a, brown=0x7d5a44, blue=0x5d7fa8, green=0x6f8f6a, yellow=0xd9c06a, orange=0xc9824a,
           beige=0xd9cdb4, silver=0xb9bcc0, lightgrey=0xc6c6c4, lightgray=0xc6c6c4, darkgrey=0x66686a, darkgray=0x66686a, tan=0xc9b48f, cream=0xeee5cd, maroon=0x6e2f2c, pink=0xd9a9a4, gold=0xc6a24f, purple=0x7f6a94)
NEXT = f'{WORK}/city-next'          # tiles are written here, then moved into place together, so a running app never sees them missing
Q, ZQ, Z0 = 32.0, 100.0, 60.0       # xy: 1/32 m from tile corner - 512 m; z: 1 cm from -60 m
CL = 64
WALL, ROOF, GROUND, TREE = 0, 1, 2, 3
LAYER_LOD = {15: 2, 16: 4, 17: 6.5, 18: 10, 19: 12, 12: 5, 20: 5, 21: 9, 25: 1.6, 26: 1.2, 27: .15, 28: .15, 29: .15, 30: .15}
CROWN = np.array([2.7, 2.05, 2.5, 5.2, 2.6, 4.6])        # tallest a tree of each species grows, in crown radii (see tree() in src/engine/shaders/shapes.ts)


def colour(v):
    c = parse_colour(v)
    if c is None: return None
    h, s, v = colorsys.rgb_to_hsv(*[(c >> k & 255) / 255 for k in (16, 8, 0)])
    r = colorsys.hsv_to_rgb(h, min(s, .3 + s * .3), max(min(v, .93) - max(s - .5, 0) * .85, .08))   # tags are often pure screen colours; mute to paint
    return sum(int(round(x * 255)) << k for x, k in zip(r, (16, 8, 0)))


def parse_colour(v):
    if not v: return None
    v = v.strip().lower().replace(' ', '').replace('_', '')
    if re.fullmatch(r'#[0-9a-f]{6}', v): return int(v[1:], 16)
    if re.fullmatch(r'#[0-9a-f]{3}', v): return int(''.join(c * 2 for c in v[1:]), 16)
    return CSS.get(v)


def tri2d(poly):
    rings = [shapely.get_coordinates(r)[:-1] for r in (poly.exterior, *poly.interiors)]
    v = np.concatenate(rings)
    f = earcut.triangulate_float64(v, np.cumsum([len(r) for r in rings]).astype('u4')).reshape(-1, 3)
    p = v[f]
    u, w = p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]; a = u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]
    f = f[abs(a) > 1e-3]; a = a[abs(a) > 1e-3]
    f[a < 0] = f[a < 0][:, ::-1]
    return v, f


def rings(poly):
    poly = shapely.geometry.polygon.orient(poly)
    return [shapely.get_coordinates(r) for r in (poly.exterior, *poly.interiors)]


def roof(poly, shape, z, rh, direction):
    """Triangles (n,3,3) for a roof starting at eaves z and rising rh. Falls back to flat."""
    v, f = tri2d(poly)
    flat = np.dstack([v[f], np.full(f.shape, z)])
    if shape == 'flat' or rh < .3 or poly.interiors: return flat
    e = rings(poly)[0][:-1]; n = len(e); c = np.array(poly.centroid.coords[0])
    if not poly.contains(poly.centroid): return flat
    zc = lambda p, h: np.r_[p, h]
    if shape in ('pyramidal', 'cone', 'conical'):
        return np.array([[zc(e[i], z), zc(e[(i + 1) % n], z), zc(c, z + rh)] for i in range(n)])
    if shape in ('dome', 'onion', 'round') and (shape != 'round' or n > 8):
        out, K = [], 5
        r = [(math.cos(k / K * math.pi / 2), math.sin(k / K * math.pi / 2)) for k in range(K + 1)]
        for (r0, h0), (r1, h1) in zip(r[:-1], r[1:]):
            for i in range(n):
                a, b = e[i] - c, e[(i + 1) % n] - c
                A, B, C, D = zc(c + a * r0, z + rh * h0), zc(c + b * r0, z + rh * h0), zc(c + b * r1, z + rh * h1), zc(c + a * r1, z + rh * h1)
                out.append([A, B, C])
                if r1 > 1e-6: out.append([A, C, D])
        return np.array(out)
    if shape in ('skillion', 'lean_to'):
        if direction is not None:
            dv = np.array([math.sin(math.radians(direction)), math.cos(math.radians(direction))])
        else: q = rings(shapely.minimum_rotated_rectangle(poly))[0]; dv = min((q[1] - q[0], q[2] - q[1]), key=lambda w: np.hypot(*w)); dv = dv / max(np.hypot(*dv), .1)
        s = e @ dv; k = lambda p: z + rh * (s.max() - p @ dv) / max(np.ptp(s), .1)
        t = np.array([[zc(v[i], k(v[i])) for i in tri] for tri in f])
        hi = [[zc(e[i], z), zc(e[(i + 1) % n], z), zc(e[(i + 1) % n], k(e[(i + 1) % n]))] for i in range(n)]
        hi += [[zc(e[i], z), zc(e[(i + 1) % n], k(e[(i + 1) % n])), zc(e[i], k(e[i]))] for i in range(n)]
        return np.concatenate([t, np.array(hi)])
    # rectangle-based shapes
    box = shapely.minimum_rotated_rectangle(poly)
    if box.geom_type != 'Polygon' or poly.area / max(box.area, 1) < .82: return flat
    q = rings(box)[0][:4]
    if np.hypot(*(q[1] - q[0])) < np.hypot(*(q[2] - q[1])): q = np.roll(q, -1, axis=0)
    a, b, c_, d = q                                    # a-b long side, d-c_ opposite
    if shape == 'house':                               # terraces ridge along the street, detached houses are hipped
        lng, sh = np.hypot(*(b - a)), np.hypot(*(d - a))
        if lng > 1.7 * sh: a, b, c_, d = q = np.roll(q, -1, axis=0); shape = 'gabled'
        else: shape = 'hipped'
    if shape in ('gabled', 'hipped', 'half-hipped', 'gambrel', 'mansard', 'round', 'saltbox'):
        m0, m1 = (a + d) / 2, (b + c_) / 2
        ins = np.hypot(*(d - a)) / 2 / max(np.hypot(*(b - a)), .1) if 'hip' in shape or shape == 'mansard' else 0
        ins = min(ins, .49); r0, r1 = m0 + (m1 - m0) * ins, m1 - (m1 - m0) * ins
        P = [zc(p, z) for p in q]; R0, R1 = zc(r0, z + rh), zc(r1, z + rh)
        return np.array([[P[0], P[1], R1], [P[0], R1, R0], [P[2], P[3], R0], [P[2], R0, R1], [P[3], P[0], R0], [P[1], P[2], R1]])
    return flat


class Tile:
    def __init__(s, i, j):
        s.i, s.j, s.x, s.y = i, j, X0 + i * TILE, Y0 + j * TILE
        s.data = {k: [] for k in range(4)}; s.count = Counter(); s.cl = []

    def qxy(s, p): return np.clip(np.round((p - [s.x - 512, s.y - 512]) * Q), 0, 65535).astype('u4')
    def qz(s, z): return np.clip(np.round((np.asarray(z) + Z0) * ZQ), 0, 65535).astype('u4')

    def add(s, kind, rec, lo, hi, lod):
        for a in range(0, len(rec), CL):
            r = slice(a, a + CL)
            s.cl.append((kind, s.count[kind] + a, len(rec[r]), lo[r].min(0), hi[r].max(0), float(lod[r].max())))
        s.data[kind].append(rec); s.count[kind] += len(rec)

    def walls(s, w, z0, z1, bid, lod):
        a, b = s.qxy(w[:, :2]), s.qxy(w[:, 2:])
        k = (a != b).any(1); w, z0, z1, bid, lod, a, b = w[k], z0[k], z1[k], bid[k], lod[k], a[k], b[k]
        rec = np.c_[a[:, 0] | a[:, 1] << 16, b[:, 0] | b[:, 1] << 16, s.qz(z0) | s.qz(z1) << 16, bid].astype('u4')
        s.add(WALL, rec, np.c_[np.minimum(w[:, :2], w[:, 2:]), z0], np.c_[np.maximum(w[:, :2], w[:, 2:]), z1], lod)

    def tris(s, kind, t, mat, bid, lod):
        q = s.qxy(t[:, :, :2].reshape(-1, 2)).reshape(-1, 3, 2); z = s.qz(t[:, :, 2])
        f = np.dstack([q, z]); k = (f[:, 1] != f[:, 0]).any(1) & (f[:, 2] != f[:, 0]).any(1) & (f[:, 2] != f[:, 1]).any(1)   # vertical faces share x, y
        t, q, z, mat, bid, lod = t[k], q[k], z[k], mat[k], bid[k], lod[k]
        rec = np.c_[q[:, :, 0] | q[:, :, 1] << 16, z[:, 0] | z[:, 1] << 16, z[:, 2] | mat.astype('u4') << 16, bid].astype('u4')
        s.add(kind, rec, t.min(1), t.max(1), lod)


def morton(x, y):
    x, y = np.asarray(x).astype(int), np.asarray(y).astype(int); m = np.zeros(len(x), int)
    for b in range(10): m |= ((x >> b & 1) << 2 * b) | ((y >> b & 1) << (2 * b + 1))
    return m


def drape(tile, geoms, mat, coarse):
    """Cut polygons along the terrain triangles so they lie exactly on the ground."""
    step = 250. if coarse else CELL
    n = int(TILE / step); o = np.arange(n) * step
    cx, cy = [a.ravel() for a in np.meshgrid(tile.x + o, tile.y + o)]
    p = lambda u, v: np.c_[cx + u * step, cy + v * step]
    tri = np.concatenate([np.stack([p(0, 0), p(1, 0), p(1, 1)], 1), np.stack([p(0, 0), p(1, 1), p(0, 1)], 1)])
    if coarse:                                                      # its outer cells are cut finely along the tile's edge, so that it meets its neighbours without a crack
        rim = lambda u, v, w: np.linspace(u, v, int(step / CELL) + 1)[:-1] if w else u[None]; out = []
        for a, b in zip(cx - tile.x, cy - tile.y):
            q = np.array([(a, b), (a + step, b), (a + step, b + step), (a, b + step)]); edge = b == 0, a + step == TILE, b + step == TILE, a == 0
            if not any(edge): out += [q[[0, 1, 2]], q[[0, 2, 3]]]; continue
            r = np.concatenate([rim(q[c], q[(c + 1) % 4], edge[c]) for c in range(4)]); m = q.mean(0); out += [np.array([m, r[c], r[(c + 1) % len(r)]]) for c in range(len(r))]
        tri = np.array(out) + [tile.x, tile.y]
    T3 = shapely.polygons(np.concatenate([tri, tri[:, :1]], 1))
    g = np.array([x for x in shapely.get_parts(geoms) if x.geom_type == 'Polygon'], dtype=object)
    if not len(g): return
    shapely.prepare(g)
    gi, ti = shapely.STRtree(T3).query(g, predicate='intersects')
    full = shapely.contains(g[gi], T3[ti])
    out = [tri[ti[full]]]
    for h in shapely.get_parts(shapely.intersection(g[gi[~full]], T3[ti[~full]])):
        if h.geom_type == 'Polygon' and h.area > .02:
            v, f = tri2d(h); out.append(v[f])
    t = np.concatenate(out)
    if not len(t): return
    z = TERR(t[:, :, 0], t[:, :, 1])
    t = np.dstack([t, z]); c = t.mean(1)
    t = t[np.argsort(morton((c[:, 0] - tile.x) / 62.5 + 8, (c[:, 1] - tile.y) / 62.5 + 8), kind='stable')]
    m = np.full(len(t), mat); tile.tris(GROUND, t, m, np.zeros(len(t), 'u4'), np.full(len(t), LAYER_LOD.get(mat, 1000.)))


def poke(q):
    """How far the terrain's creases rise through each flat painted quad (n, 4, 3): lift the paint by that much, or the road shows through it."""
    out = np.zeros(len(q))
    for u in np.linspace(0, 1, 7):
        for v in np.linspace(0, 1, 5):                  # u along, v across; the quad is drawn as corners 0 1 2 and 0 2 3
            w = (1 - u, u - v, v, 0) if u >= v else (1 - v, 0, u, v - u); p = np.tensordot(q, w, (1, 0)); out = np.maximum(out, TERR(p[:, 0], p[:, 1]) - p[:, 2])
    return out


def ll(g):
    c = g.centroid; lon, lat = to_wgs.transform(c.x, c.y); return round(lat, 5), round(lon, 5)


def init():
    global TERR, B, BT, G, PT, DT, DM, PI, TR, TM
    TERR = Terrain(); sites.load()
    B = gpd.read_parquet(f'{WORK}/buildings.parquet').reset_index(drop=True)
    G = pickle.load(open(f'{WORK}/ground.pkl', 'rb'))
    c = shapely.get_coordinates(shapely.centroid(B.geometry.values)); BT = np.floor((c - [X0, Y0]) / TILE).astype(int)
    PT = {k: shapely.STRtree(v) for k, v in G['polys'].items() if len(v)}
    global HOUSE, PARENTS; PARENTS = set(B.parent[B.keep].tolist()); SX = pickle.load(open(f'{WORK}/street.pkl', 'rb')); HOUSE = SX['house']; global COOL; COOL = np.load(f'{WORK}/lights.npy')
    global MRT; MRT = stations.Stations(B, protected=sites.OWNED)
    # Drop auto-generated walkway/footbridge/stair/railing geometry where detailed station exteriors & access bridges already stand
    sx_tris, sx_mat, sx_far = SX['tris'], SX['mat'], SX['far']
    wk_mask = np.isin(sx_mat, (35, 37, 38, 39, 42, 43)) & ~sx_far
    keep_sx = np.ones(len(sx_tris), bool)
    if wk_mask.any(): keep_sx[wk_mask] = MRT.clear_walkways(sx_tris[wk_mask].mean(1)[:, :2])
    sx_tris, sx_mat, sx_far = sx_tris[keep_sx], sx_mat[keep_sx], sx_far[keep_sx]
    DM = np.r_[[d[0] for d in G['decks']], sx_mat]; global DI, MT, SP; DI = np.r_[np.array([d[2] for d in G['decks']], 'u4'), np.zeros(len(sx_mat), 'u4')]; global FAR; FAR = np.r_[np.zeros(len(G['decks']), bool), sx_far]
    MT = np.floor((G['marks'][0].mean(1) - [X0, Y0]) / TILE).astype(int); SP = list(sites.bridges(SX['named'], TERR)); D = np.concatenate([np.array([d[1] for d in G['decks']]), sx_tris]); G['D'] = D
    DT = np.floor((D.mean(1)[:, :2] - [X0, Y0]) / TILE).astype(int)
    PO = SX['posts']; PO = PO[MRT.clear_walkways(PO[:, :2])]; PI = np.concatenate([np.array(G['piers']), PO]); TR = G['trees']; TR = TR[away_from_exits(TR[:, :2])]; TR = TR[MRT.clear(TR[:, :2])]; TM = np.floor((TR[:, :2] - [X0, Y0]) / TILE).astype(int)
    shapely.prepare(G['SG'])
    global ROOT_, TOP; ROOT_ = np.where(B.parent.values >= 0, B.parent.values, np.arange(len(B))); TOP = np.zeros(len(B)); np.maximum.at(TOP, ROOT_, np.where(B.keep.values, B.h.values, 0))      # the building each part belongs to, and how high that is
    global HO; HO = shapely.STRtree(G['holes'])
    global SHOPS; SHOPS = skins.shophouses(B, gpd.read_file(f'{WORK}/masterplan.gpkg')); print('shophouses', int(SHOPS.sum()))
    global PASS; PASS = pickle.load(open(f'{WORK}/passages.pkl', 'rb'))
    global SCHOOL, SCHOOLS; SCHOOLS = gpd.read_file(f'{WORK}/schools.gpkg'); SCHOOLS = SCHOOLS.iloc[np.argsort(SCHOOLS.area)].reset_index(drop=True); SCHOOL = shapely.STRtree(SCHOOLS.geometry.values)   # smallest grounds first


def solid(material, c):
    """Whether a tall building has small windows in a wall of its mapped colour, not a glass front. With no material mapped, only a warm colour is taken for stone. Pale metal is cladding."""
    return material in ('stone', 'concrete', 'brick', 'granite', 'marble', 'plaster', 'tiles') or material in (None, 'metal') and (c >> 16) - (c & 255) >= 12 or material == 'metal' and min(c >> 16, c >> 8 & 255) > 185 and (c & 255) - (c >> 16) < 15


EXITS = None


def away_from_exits(xy, clear=4.5):
    """Which of these places are clear of every station exit, where a canopy and the stairs down stand."""
    global EXITS
    if EXITS is None: EXITS = shapely.STRtree(exits.placed().geometry.values)
    tree = EXITS
    ok = np.ones(len(xy), bool); ok[tree.query(shapely.points(xy), predicate='dwithin', distance=clear)[0]] = False
    return ok


def bake(ij):
    i, j = ij; s = Tile(i, j); box = shapely.box(s.x, s.y, s.x + TILE, s.y + TILE)
    sg = G['SG'].intersects(box); M = G['M']
    cut = HO.query(box, predicate='intersects'); cut_all = shapely.union_all(G['holes'][cut]) if len(cut) else None       # open cuttings
    roads = [k for k in ('service', 'minor', 'major', 'express') if k in PT and len(PT[k].query(box, predicate='intersects'))]; coarse = not sg and not roads      # roads need the ground as fine as they are
    for name, mat in M.items():
        if name not in PT: continue
        idx = PT[name].query(box, predicate='intersects')
        if not len(idx): continue
        road = name in ('service', 'minor', 'major', 'express')          # roads go on over the border
        if not sg and name != 'abroad' and not road: continue
        clip = shapely.box(s.x - 8, s.y - 8, s.x + TILE + 8, s.y + TILE + 8)       # rounding and simplifying move the cut edge, so cut wide here; drape() then trims to the tile exactly
        u = shapely.union_all(shapely.intersection(shapely.make_valid(G['polys'][name][idx]), clip), grid_size=.03)
        if mat > 2 and name not in ('water', 'pave') and not road: u = shapely.intersection(u, G['SG'])
        if mat > 2: u = shapely.make_valid(shapely.simplify(u, .2))       # thinning can push a hole through the outer edge
        if len(cut): u = shapely.make_valid(shapely.difference(u, cut_all))
        drape(s, u, mat, coarse)
    k = (MT[:, 0] == i) & (MT[:, 1] == j)
    if k.any():
        q, inf, mt = [a[k] for a in G['marks']]; o = np.argsort(mt * 4096 + morton((q[:, 0, 0] - s.x) / 32, (q[:, 0, 1] - s.y) / 32), kind='stable'); q, inf, mt = q[o], inf[o], mt[o]
        q = np.dstack([q, TERR(q[:, :, 0], q[:, :, 1])]); q[:, :, 2] += poke(q)[:, None]; t = np.stack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]], 1).reshape(-1, 3, 3); mt = np.repeat(mt, 2)
        for v in (25, 26, 27, 28, 29, 30): w = mt == v; s.tris(GROUND, t[w], mt[w], np.stack([inf, inf | 1 << 26], 1).ravel()[w], np.full(w.sum(), LAYER_LOD[v]))
    bl, meta = [], []
    rows = np.nonzero((BT[:, 0] == i) & (BT[:, 1] == j) & B.keep.values)[0]
    cen = shapely.get_coordinates(shapely.centroid(B.geometry.values[rows])) if len(rows) else np.zeros((0, 2))
    rows = rows[np.argsort(morton((cen[:, 0] - s.x) / 16, (cen[:, 1] - s.y) / 16))] if len(rows) else rows
    W, WZ0, WZ1, WB, WL, RT, RB, RL = [[] for _ in range(8)]; halls = []
    bl.append((0x8f8d88 | KIND.index('infra') << 24, 0x8f8d88 | 4 << 24, 0, 0)); meta.append(0)
    own_, rest = MRT.rows((i, j), rows)                               # each station first, with the small buildings over its entrances straight after it
    for r in [x for k, rs in own_ for x in (('open', k), *rs, ('shut', k))] + list(rest):
        if isinstance(r, tuple):
            k = r[1]
            if r[0] == 'shut': meta[since:] = [list(MRT.where[k])] * (len(meta) - since); continue
            since = len(meta); lead = MRT.list[k]; when = int(round(lead['ground'] * 10 + 600)) << 16
            hi = max(0, int(round((MRT.top(k) - lead['ground']) * 10))) if MRT.parts[k] else 0
            for rgb, tr, lod in MRT.parts[k]:
                RT.append(tr); RB += [len(bl)] * len(tr); RL += [lod] * len(tr)
                bl.append((rgb | KIND.index('transport') << 24 | 3 << 30, rgb | 3 << 24 | 1 << 30, hi | 1 << 16, when)); meta.append(None)
            continue
        b = B.iloc[r]; t = json.loads(b.t)
        own = sites.key(b.osm, b.geometry, b.blk, b.postal)
        if own in sites.OWNED:
            gz = float(TERR(b.geometry.centroid.x, b.geometry.centroid.y))
            core = sites.core(own, b.geometry); floors, year = sites.FACTS.get(own, (0, 0))
            for p in shapely.get_parts(core) if core is not None else ():
                for q in rings(p): n = len(q) - 1; W.append(np.c_[q[:-1], q[1:]]); low = float(TERR(q[:, 0], q[:, 1]).min()); WZ0 += [(low if sites.sloping(own) else gz) - 1] * n; WZ1 += [gz + 4.6] * n; WB += [0] * n; WL += [1.] * n
            for piece in sites.build(own, b.geometry, gz):
                name = [sites.name(own, t), t.get('addr:street', ''), '', b.osm, *ll(b.geometry)]
                if isinstance(piece, sites.Walls):          # the renderer draws windows on these
                    n = len(piece.seg); W.append(piece.seg); WZ0 += list(piece.z0); WZ1 += list(piece.z1); WB += [len(bl)] * n; WL += list(piece.z1 - piece.z0)
                    bl.append((piece.rgb | KIND.index(b.kind) << 24 | 1 << 30 | int(COOL[r]) << 28, sites.source(own, b.s) << 24, int(round(b.h * 10)) | piece.floors << 16 | piece.facade << 24 | piece.glass << 28, (int(b.year) or year) | int(round(gz * 10 + 600)) << 16)); meta.append(name); continue
                rgb, tr, *lod = piece
                RT.append(tr); RB += [len(bl)] * len(tr); RL += (lod or [30.]) * len(tr)
                bl.append((rgb | KIND.index('other') << 24 | 3 << 30, rgb | sites.source(own, b.s) << 24 | 1 << 30, int(round(b.h * 10)) | floors << 16, (int(b.year) or year) | int(round(gz * 10 + 600)) << 16))
                meta.append(name)
            continue
        geom = shapely.simplify(b.geometry, .12)
        parts = [p for p in shapely.get_parts(geom) if p.geom_type == 'Polygon' and p.area > 2]
        if not parts: continue
        ref = B.geometry.iloc[b.parent] if b.parent >= 0 else b.geometry
        v = shapely.get_coordinates(ref); gz = TERR(v[:, 0], v[:, 1]); g0, gmin = float(np.median(gz)), float(gz.min())
        top = g0 + b.h; bot = g0 + b.base if b.base > 0 else gmin - .5
        hall = viaducts.build(b.geometry, g0, gmin, b.h, tri2d, rings) if b.kind == 'transport' and b.base <= 0 else None
        if hall:                                                          # an above-ground station is open, not a solid block
            halls.append(hall[2])
            nm = [t.get('name:en') or t.get('name') or '', b.street or t.get('addr:street') or '', '', b.osm or '', *ll(b.geometry)]
            when = int(b.year) | int(round(gz.mean() * 10 + 600)) << 16
            for q, z0, z1 in hall[0]:
                n = len(q) - 1; W.append(np.c_[q[:-1], q[1:]]); WZ0 += [z0] * n; WZ1 += [z1] * n; WB += [len(bl)] * n; WL += [z1 - z0] * n
            bl.append((hall[3] | KIND.index('transport') << 24 | 1 << 30 | int(COOL[r]) << 28, int(b.s) << 24, int(round(b.h * 10)) | 1 << 16, when)); meta.append(nm)
            for rgb, tr, lod in hall[1]:
                RT.append(tr); RB += [len(bl)] * len(tr); RL += [lod] * len(tr)
                bl.append((rgb | KIND.index('transport') << 24 | 3 << 30, rgb | int(b.s) << 24 | 1 << 30, int(round(b.h * 10)) | 1 << 16, when)); meta.append(nm)
            continue
        up, tall, blocks = PASS.get(r, (0, top, None)); top = tall; bot += up      # a main road runs through
        if blocks == []: continue
        if blocks: parts = [p for p in shapely.get_parts(shapely.union_all([p for p, _, z in blocks if z > top - .01], grid_size=.01)) if p.geom_type == 'Polygon' and p.area > 2]
        if b.kind == 'roof' and b.base <= 0: bot = top - .5      # open-sided canopy
        shape = t.get('roof:shape', 'flat'); pitched = 'roof:shape' not in t and HOUSE[r] and b.base <= 0
        if pitched: shape = 'house'
        try: rh = float(re.sub('[^0-9.]', '', t.get('roof:height', '')) or t.get('roof:levels') and 3 * float(t['roof:levels']) or 0)
        except ValueError: rh = 0
        try: rd = float(t.get('roof:direction', ''))
        except ValueError: rd = None
        wid = math.sqrt(sum(p.area for p in parts))
        if shape != 'flat' and rh == 0: rh = min(wid * .28 if shape not in ('dome', 'onion') else wid * .5, b.h * .45)
        rh = min(rh, b.h - b.base) if shape != 'flat' else 0
        bid = len(bl); any_flat = True
        for p in parts:
            tr = roof(p, shape, top - rh, rh, rd)
            fl = np.ptp(tr[:, :, 2]) < 1e-6
            # flat roofs sit behind a parapet, and tall blocks carry a plant room
            up = 0 if not fl or r in MRT.of or b.kind in ('roof', 'tank', 'construction') or p.area < 160 or b.h - b.base < 9 or 'man_made' in t or t.get('building') == 'stadium' else 1.
            if fl: tr[:, :, 2] = top - up
            if up:
                for q in rings(shapely.simplify(p, .4)):
                    q = q[::-1]; n = len(q) - 1; W.append(np.c_[q[:-1], q[1:]]); WZ0 += [top - up] * n; WZ1 += [top] * n; WB += [0] * n; WL += [1.] * n
                if b.base <= 0 and b.h > 18 and p.area > 260 and 'building:part' not in t and r not in PARENTS and b.src != 'part':
                    q = rings(shapely.minimum_rotated_rectangle(p))[0]; c = np.array(p.representative_point().coords[0]); u, v = q[1] - q[0], q[2] - q[1]
                    c = np.array(p.centroid.coords[0]) if p.contains(p.centroid) else c
                    u, v = [w / np.hypot(*w) * min(np.hypot(*w) * .32, 14 if np.hypot(*w) > 20 else 7) / 2 for w in (u, v)]
                    k = np.array([c - u - v, c + u - v, c + u + v, c - u + v]); g = shapely.Polygon(k)
                    if p.buffer(-1.5).contains(g):
                        k = rings(g)[0]; n = 4; W.append(np.c_[k[:-1], k[1:]]); WZ0 += [top - up] * n; WZ1 += [top + 2.6] * n; WB += [bid] * n; WL += [3.] * n
                        vv, ff = tri2d(g); RT.append(np.dstack([vv[ff], np.full(ff.shape, top + 2.6)])); RB += [bid] * len(ff); RL += [6.] * len(ff)
            RT.append(tr); RB += [bid] * len(tr); RL += [wid] * len(tr)
            if blocks: continue
            for q in rings(p):
                n = len(q) - 1; W.append(np.c_[q[:-1], q[1:]])
                WZ0 += [bot] * n; WZ1 += [top if fl else top - rh] * n; WB += [bid] * n; WL += [b.h - b.base] * n
        for p, z0, z1 in blocks or ():
            for q in rings(p): n = len(q) - 1; W.append(np.c_[q[:-1], q[1:]]); WZ0 += [z0] * n; WZ1 += [z1] * n; WB += [bid] * n; WL += [b.h - b.base] * n
            v, f = tri2d(p)
            for z, face in ((z0, f[:, ::-1]), (z1, f)):      # the underside over the road, and the floor under a raised road
                if (z > bot + .1) if face is not f else (z < top - .1): RT.append(np.dstack([v[face], np.full(face.shape, z)])); RB += [0] * len(face); RL += [wid] * len(face)
        wc, rc = colour(t.get('building:colour')), colour(t.get('roof:colour'))
        flag = (1 << 30 if wc is not None else 0) | int(COOL[r]) << 28
        high = b.kind == 'other' and t.get('building:material') in ('metal', 'steel') and b.h - b.base > 45 and b.geometry.area > 200 and 'man_made' not in t and t.get('building') != 'stadium'      # part of a metal tower, its use not mapped
        if t.get('building:material') in ('grass', 'metal', 'steel') and b.kind == 'other' and not high or t.get('building') == 'stadium' or 'man_made' in t or 'artwork_type' in t or (b.h - b.base) < 2.2 or b.geometry.area < 9: flag |= 1 << 31   # no windows
        if wc is not None and solid(t.get('building:material'), wc): flag |= 1 << 29
        pt = json.loads(B.t.iloc[b.parent]) if b.parent >= 0 else {}
        whole = B.iloc[ROOT_[r]]; mid = whole.geometry.centroid; facade, paint, glass = skins.skin((b.osm, whole.osm), b.kind if b.kind != 'other' or whole.kind in ('other', 'construction') else whole.kind, TOP[ROOT_[r]], t.get('building:material') or pt.get('building:material'), wc, int(b.year or whole.year), mid.x, mid.y) if not flag >> 31 or whole.osm in skins.CLADDING or b.osm in skins.CLADDING else (0, None, 0)
        if SHOPS[r] and not facade and b.osm not in skins.CLADDING: facade = skins.SHOPHOUSE; rc = rc if rc is not None else skins.TILES[int(skins.chance(mid.x, mid.y, 5) * len(skins.TILES))]
        if paint is not None: wc = paint; flag |= 1 << 30
        if facade: flag &= ~(1 << 31 | 1 << 29)
        if pt.get('leisure') == 'stadium' or pt.get('building') == 'stadium': flag |= 1 << 31                      # stepped rings of a dome, not storeys
        bl.append(((wc or 0) | KIND.index('commercial' if high else b.kind) << 24 | flag, (rc or 0) | int(b.s) << 24 | (1 << 30 if rc is not None else 0),
                   int(round(b.h * 10)) | int(b.nlev) << 16 | facade << 24 | glass << 28, int(b.year) | int(np.clip(round((g0 + b.base) * 10 + 600), 0, 65535)) << 16))
        nm = t.get('name:en') or t.get('name') or pt.get('name:en') or pt.get('name') or ''
        no = b.blk or t.get('addr:housenumber') or pt.get('addr:housenumber') or ''
        st = b.street or t.get('addr:street') or pt.get('addr:street') or ''
        pc = b.postal or t.get('addr:postcode') or pt.get('addr:postcode') or ''
        at = SCHOOL.query(b.geometry.representative_point(), predicate='intersects') if b.src not in ('hdb', 'hdbuc') else []
        if len(at):                                  # the name is on the grounds, not the building
            q = SCHOOLS.iloc[min(at)]; pc = q.postal or pc; adr = q.address or f'{no} {st}'.strip()
            meta.append([nm or q['name'], f"{q['name']}, {adr}".strip(', ') if nm and nm.lower() != q['name'].lower() else adr, pc if pc not in ('nan', 'None') else '', b.osm or '', *ll(b.geometry)]); continue
        meta.append([nm, f'{no} {st}'.strip(), pc if pc not in ('nan', 'None') else '', b.osm or '', *ll(b.geometry)])
    for name, year, where, x, y, parts in SP:
        if (math.floor((x - X0) / TILE), math.floor((y - Y0) / TILE)) != (i, j): continue
        gz = float(TERR(x, y)); hi = max(t[:, :, 2].max() for _, t, _ in parts) - gz
        for rgb, tr, lod in parts:
            RT.append(tr); RB += [len(bl)] * len(tr); RL += [lod] * len(tr)
            bl.append((rgb | KIND.index('infra') << 24 | 3 << 30, rgb | 2 << 24 | 1 << 30, int(round(hi * 10)) | 1 << 16, year | int(round(gz * 10 + 600)) << 16)); meta.append([name, where, '', '', *ll(shapely.Point(x, y))])
    if W: s.walls(np.concatenate(W), np.array(WZ0), np.array(WZ1), np.array(WB), np.array(WL))
    if RT:
        s.tris(ROOF, np.concatenate(RT), np.zeros(len(RB), int), np.array(RB), np.array(RL))
    if halls and sum(map(len, halls)): t = np.concatenate(halls); s.tris(ROOF, t, np.full(len(t), 35), np.zeros(len(t), int), np.full(len(t), 12.))      # the concourse floors, footbridge material so that they can be walked
    k = np.nonzero((DT[:, 0] == i) & (DT[:, 1] == j))[0]
    if len(k):
        lod = np.array([{3: 6, 16: 5, 32: 12, 33: 10, 34: 5, 35: 2.4, 36: 6, 37: 3, 38: 2.2, 39: .4, 40: .8, 41: 1.2, 42: .25, 43: .8, 44: .7, 45: 1.6, 46: 4, 47: 3, 48: 4, 49: 1, 50: 1.5}[m] for m in DM[k]], float); lod[DI[k] >> 27 & 1 > 0] = 4; lod[FAR[k]] = 10
        s.tris(ROOF, G['D'][k], DM[k], DI[k], lod)
    pk = np.floor((PI[:, :2] - [X0, Y0]) / TILE).astype(int); k = PI[(pk[:, 0] == i) & (pk[:, 1] == j)]
    if len(k):
        w = []
        for x, y, h, z0, z1 in k:
            c = np.array([[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]]) + [x, y]; w.append(np.c_[c[:-1], c[1:]])
        n = len(k); s.walls(np.concatenate(w), np.repeat(k[:, 3], 4), np.repeat(k[:, 4], 4), np.zeros(4 * n, 'u4'), np.repeat(np.where(k[:, 2] < .2, k[:, 2] * 7, 4.), 4))
    k = TR[(TM[:, 0] == i) & (TM[:, 1] == j)]
    if len(k):
        k = k[np.argsort(morton((k[:, 0] - s.x) / 8, (k[:, 1] - s.y) / 8))]; z = TERR(k[:, 0], k[:, 1]); r = np.minimum(k[:, 2], 15.9); sp = k[:, 3].astype(int)
        q = s.qxy(k[:, :2]); rec = np.c_[q[:, 0] | q[:, 1] << 16, s.qz(z) | (np.round(r * 16).astype('u4') | sp.astype('u4') << 8 | (k[:, 4] * 31).astype('u4') << 11) << 16].astype('u4')
        s.add(TREE, rec, np.c_[k[:, :2] - r[:, None], z], np.c_[k[:, :2] + r[:, None], z + CROWN[sp] * r], np.where(sp == 3, r * 1.6, r))
    if not s.cl: return None
    cl = np.zeros(len(s.cl), dtype=[('first', 'u4'), ('cnt', 'u4'), ('lod', 'f4'), ('bbase', 'u4'), ('lo', 'f4', 3), ('ox', 'f4'), ('hi', 'f4', 3), ('oy', 'f4')])
    for n, (kd, first, cnt, lo, hi, lod) in enumerate(s.cl): cl[n] = (first, cnt | kd << 16, lod, 0, lo, s.x, hi, s.y)
    bl = np.array(bl, 'u4')
    dat = [np.concatenate(s.data[k]).astype('u4') if s.data[k] else np.zeros(0, 'u4') for k in range(4)]
    head = np.array([0x31474753, len(bl), s.count[0], s.count[1], s.count[2], s.count[3], len(cl), 0], 'u4')
    raw = b''.join([head.tobytes(), pack(bl, 4), *[pack(d, w) for d, w in zip(dat, (4, 6, 6, 2))], pack(cl.view('u4'), 12)])
    name_ = f'{i}_{j}'
    gz = gzip.compress(raw, 9, mtime=0); mj = json.dumps(meta, separators=(',', ':'), ensure_ascii=False).encode()
    open(f'{NEXT}/{name_}.bin', 'wb').write(gz)
    if len(meta) > 1: open(f'{NEXT}/{name_}.meta', 'wb').write(gzip.compress(mj, 9, mtime=0))
    mx = max(c[4][2] for c in s.cl)
    return dict(id=name_, n=[len(bl), *[s.count[k] for k in range(4)], len(cl)], sg=bool(sg), top=round(float(mx), 1), bytes=len(raw), gz=len(gz), v=f'{zlib.crc32(mj, zlib.crc32(raw)):08x}')


if __name__ == '__main__':
    import gc, os, sys, glob, shutil
    shutil.rmtree(NEXT, ignore_errors=True); os.makedirs(NEXT)
    todo = [(i, j) for i in range(NX) for j in range(NY)]
    if len(sys.argv) > 1: todo = [tuple(map(int, a.split('_'))) for a in sys.argv[1:]]
    A = gpd.read_parquet(f'{WORK}/buildings.parquet').reset_index(drop=True)
    if len(sys.argv) == 1 or not (os.path.exists(f'{WORK}/passages.pkl') and os.path.exists(f'{WORK}/lights.npy')):
        pickle.dump(passages.find(A, np.nonzero(A.keep.values)[0], Terrain()), open(f'{WORK}/passages.pkl', 'wb'))
        np.save(f'{WORK}/lights.npy', lights.cool(A, [json.loads(t) for t in A.t], pickle.load(open(f'{WORK}/street.pkl', 'rb'))['house']))
    if sys.platform == 'linux':      # loaded once and shared, since each copy is 3 GB; elsewhere a forked process may not survive
        init(); gc.collect(); gc.freeze(); pool = ProcessPoolExecutor(min(14, os.cpu_count()), mp_context=get_context('fork'))
    else: pool = ProcessPoolExecutor(min(14, os.cpu_count()), initializer=init)
    with pool as ex: res = [r for r in ex.map(bake, todo) if r]
    new = set(os.listdir(NEXT))
    os.makedirs(BAKED, exist_ok=True)
    for f in new: os.replace(f'{NEXT}/{f}', f'{BAKED}/{f}')
    if len(sys.argv) == 1:
        for f in glob.glob(f'{BAKED}/*_*.*'):
            if os.path.basename(f) not in new: os.remove(f)
    tot = np.array([r['n'] for r in res]).sum(0); gz = sum(r['gz'] for r in res)
    print(len(res), 'tiles; buildings, walls, roof tris, ground tris, trees, clusters =', tot.tolist(), f"| {sum(r['bytes'] for r in res)/1e6:.0f} MB raw, {gz/1e6:.0f} MB gz")
    if len(sys.argv) == 1: json.dump(dict(tile=TILE, x0=X0, y0=Y0, tiles=res), open(f'{WORK}/tiles.json', 'w'))
    else:                               # a partial bake refreshes its own rows of the list
        J = json.load(open(f'{WORK}/tiles.json')); new = {r['id']: r for r in res}
        J['tiles'] = [new.pop(r['id'], r) for r in J['tiles']] + list(new.values()); json.dump(J, open(f'{WORK}/tiles.json', 'w'))
