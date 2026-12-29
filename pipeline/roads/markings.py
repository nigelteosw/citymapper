"""Road markings as LTA surveys them: lane lines, stop lines, hatching, yellow boxes, bus lanes. Drawn close up only, on roads at ground level.

Each stretch becomes a quad a little wider than its paint; the shader draws the line inside it, so that it stays smooth (style 7, see paint() in src/engine/shaders.ts)."""
import geopandas as gpd
import numpy as np
import shapely
from common import *

LINE, SPARE = 7, .12             # style, and metres of bare road either side of the paint
# code: paint width in cm, pattern, yellow, double. Patterns are (painted, cycle) in metres and must repeat within 12 m, see DASH in the shader.
SOLID, D2_6, D2_12, D4_6, D1_2, DOT, HALF, D3_6, D1_4 = range(9)
KIND = dict(F=(15, SOLID, 0, 0), J=(30, SOLID, 0, 0), M=(20, SOLID, 0, 0), K=(10, SOLID, 0, 0), H=(10, SOLID, 0, 1), R=(30, SOLID, 0, 0), T=(15, SOLID, 0, 0), U=(12, SOLID, 0, 0), X=(12, SOLID, 0, 0), Y=(15, SOLID, 0, 0), Z=(12, SOLID, 0, 0),
            B=(12, D2_6, 0, 0), B1=(12, D2_12, 0, 0), B2=(25, D2_6, 0, 0), C=(12, D4_6, 0, 0), C1=(20, D4_6, 0, 0), A=(10, D1_2, 0, 0), A2=(20, D1_2, 0, 0), A4=(20, DOT, 0, 0), A8=(40, HALF, 0, 0), A5=(10, D1_4, 0, 0), D=(10, D1_2, 0, 1), D1=(10, HALF, 0, 1), E=(15, D3_6, 0, 0),
            G=(15, SOLID, 1, 0), I=(10, SOLID, 1, 1), L=(30, SOLID, 1, 0), N=(20, SOLID, 1, 0), S=(15, SOLID, 1, 0), O=(10, SOLID, 1, 0), P=(10, SOLID, 1, 1), V=(60, SOLID, 1, 0), A1=(10, D1_2, 1, 0), A3=(30, D1_2, 1, 0), A6=(25, D1_2, 1, 0), A7=(30, D1_2, 1, 0), Q=(30, SOLID, 1, 0), Q1=(15, SOLID, 1, 0), Q2=(15, D1_2, 1, 0))
LANES = ('A', 'B', 'B1', 'B2', 'C', 'E', 'F', 'H', 'I', 'J', 'M', 'R', 'D')


def fetch():
    g = gpd.read_file(f'{RAW}/lta_marking.geojson').to_crs(CRS); g = g[g.TYP_CD.isin(list(KIND))]; p, k = shapely.get_parts(shapely.force_2d(g.geometry.values), return_index=True); return p, g.TYP_CD.values[k]


def quads(lines, code):
    """Quads (right a, right b, left b, left a) and what the shader needs for each: phase, pattern, width, style, colour."""
    lines = shapely.simplify(lines, .06); c, i = shapely.get_coordinates(lines, return_index=True); j = np.nonzero(i[1:] == i[:-1])[0]; a, b, i = c[j], c[j + 1], i[j]; d = b - a; l = np.hypot(*d.T); k = l > .12; a, b, i, d, l = a[k], b[k], i[k], d[k], l[k]
    m = np.maximum(np.ceil(l / 30).astype(int), 1); r = np.repeat(np.arange(len(l)), m); f = np.arange(m.sum()) - np.repeat(np.cumsum(m) - m, m); s0, s1 = (f / m[r])[:, None], ((f + 1) / m[r])[:, None]
    a, b, i, d, l = a[r] + d[r] * s0, a[r] + d[r] * s1, i[r], d[r] / l[r][:, None], l[r] / m[r]
    first = np.r_[True, i[1:] != i[:-1]]; run = np.cumsum(l) - l; run -= np.maximum.accumulate(np.where(first, run, 0)); spec = np.array([KIND[c] for c in code])[i]; w, pat, yellow, double = spec.T; half = np.where(double, w * 3, w) / 200 + SPARE
    a = a - d * np.where(pat == SOLID, w / 400, 0)[:, None]; b = b + d * np.where(pat == SOLID, w / 400, 0)[:, None]; side = np.c_[-d[:, 1], d[:, 0]] * half[:, None]
    q = np.stack([a - side, b - side, b + side, a + side], 1); info = (run % 12 / 12 * 256).astype('u4') & 255 | pat.astype('u4') << 8 | np.round(half * 16).astype('u4') << 12 | np.uint32(LINE << 20) | yellow.astype('u4') << 24 | double.astype('u4') << 25 | w.astype('u4') // 5 << 28
    return q, info, i


def place(NET, prints, holes, roads, kind_of):
    """All markings on the ground, with the class of road each lies on, and the ways they make up for guessed lines."""
    p, code = fetch(); mid = shapely.line_interpolate_point(p, .5, normalized=True)
    if len(prints):                                                      # what lies on a bridge, or beside a cutting's wall, is painted by the road itself
        up = shapely.STRtree(shapely.buffer(np.array([shapely.force_2d(g) for g, *_ in prints], dtype=object), np.array([w for _, w, _ in prints]) + .3, cap_style='flat')); bad = np.zeros(len(p), bool); bad[up.query(mid, predicate='intersects')[0]] = True
        p, code = p[~bad], code[~bad]
    if len(holes):                                                       # cut at the edge of every cutting
        a, b = shapely.STRtree(holes).query(p, predicate='intersects')
        for k in np.unique(a): p[k] = shapely.difference(p[k], shapely.union_all(np.array(holes, dtype=object)[b[a == k]]))
        p, k = shapely.get_parts(p, return_index=True); code = code[k]; k = (shapely.get_type_id(p) == 1) & (shapely.length(p) > .3); p, code = p[k], code[k]
    mid = shapely.line_interpolate_point(p, .5, normalized=True); on = np.zeros(len(p), bool); on[shapely.STRtree(roads).query(mid, predicate='dwithin', distance=1.)[0]] = True; p, code, mid = p[on], code[on], mid[on]      # the rest is down in a tunnel
    ids = [i for i in NET.K.ids if i not in NET.up and i not in NET.under]; tree = shapely.STRtree(NET.geo[ids]); near = tree.query_nearest(mid, max_distance=16, all_matches=False); cls = np.full(len(p), -1); cls[near[0]] = [kind_of[NET.cls[ids[k]]] for k in near[1]]; k = cls >= 0; p, code, cls = p[k], code[k], cls[k]
    # a way is covered when lane lines run beside most of it
    lane = np.isin(code, LANES) & (shapely.length(p) > 3); T_ = shapely.STRtree(p[lane]); done = set()
    for i in ids:
        if NET.long[i][-1] < 6: continue
        u = np.arange(3, NET.long[i][-1], 6.); q, _ = NET.K.line(i, u); hit = np.unique(T_.query(shapely.points(q), predicate='dwithin', distance=NET.half[i] + 1)[0])
        if len(hit) >= .5 * len(u): done.add(i)
    q, info, i = quads(p, code); print('markings', len(p), 'quads', len(q), 'ways covered', len(done), 'of', len(ids)); return q, info, cls[i], done, p[code == 'A4']
