"""Checks every road, junction and turn of the built map, the way a driver would meet them. Run from pipeline/ as `python -m roads.audit walls.bin`,
with the walls from test/tools/walls.ts. Writes data/work/audit.pkl and prints how many of each fault there are.

The graph is the one traffic drives on: roads between junctions, with one-way streets and OSM's turn restrictions. Each road is followed along the
lane a car keeps to, and each turn along the easiest of several curves, so that a fault is one no careful driver could avoid."""
import json
import math
import pickle
import sys
from collections import Counter, defaultdict
import numpy as np
import osmium
import shapely
from common import *
from roads import bores
from roads.network import SURFACE
import traffic

T = Terrain(); STEP, CAR = 1., .85                       # metres between checks, and half the width of a car
ROAD = ('service', 'minor', 'major', 'express'); FLAT = .75       # a face this level can be driven on
NAME = 'minor', 'major', 'express'
unit = lambda v: v / np.maximum(np.hypot(v[..., 0], v[..., 1]), 1e-6)[..., None]


class City:
    """What is really there: road on the ground, decks and tunnels, walls, pillars and trunks."""
    def __init__(s, walls):
        G = pickle.load(open(f'{WORK}/ground.pkl', 'rb')); s.road = shapely.STRtree(np.concatenate([np.asarray(G['polys'][k], dtype=object) for k in ROAD])); s.holes = shapely.STRtree(np.asarray(G['holes'], dtype=object))
        tri = np.array([d[1] for d in G['decks']]); mat = np.array([d[0] for d in G['decks']]); n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
        k = (n[:, 2] > FLAT) & ~np.isin(mat, (20, 45, 46, 47, 49, 50, 37)); s.tri = tri[k]; s.deck = shapely.STRtree(shapely.polygons(s.tri[:, :, :2]))
        k = np.abs(n[:, 2]) < .3; q = tri[k]; e = q[:, :, :2]; pair = np.array([(0, 1), (1, 2), (2, 0)]); far = np.hypot(*(e[:, pair[:, 0]] - e[:, pair[:, 1]]).transpose(2, 0, 1)).argmax(1); r = np.arange(len(q))
        side = np.c_[e[r, pair[far, 0]], q[:, :, 2].min(1), e[r, pair[far, 1]], q[:, :, 2].max(1)]; what = np.where(mat[k] == 45, 1, 2)          # 1 parapet, 2 other concrete and tunnel walls
        W = np.fromfile(walls, 'f4').reshape(-1, 6).astype(float); s.wall = np.r_[side, W]; s.what = np.r_[what, np.zeros(len(W), int)]; s.walls = shapely.STRtree(shapely.linestrings(s.wall[:, [0, 1, 3, 4]].reshape(-1, 2, 2)))
        t = np.asarray(G['trees'])[:, :2]; s.trunks = shapely.STRtree(shapely.points(t)); q, info, m = G['marks']; k = (m == 25) & ((info >> 20 & 15) < 3); q = q[k]; s.lines = shapely.STRtree(shapely.polygons(q)); s.dir = unit(q[:, 1] - q[:, 0])

    def surface(s, p, z):
        """Height of the road nearest to z under each point, NaN where there is none."""
        best = np.full(len(p), np.nan); pt = shapely.points(p); g = T(p[:, 0], p[:, 1]) + SURFACE; on = np.zeros(len(p), bool); near = np.abs(g - z) < 1.6
        i = np.nonzero(near)[0]; on[i[np.unique(s.road.query(pt[i], predicate='intersects')[0])]] = True; i = np.nonzero(on)[0]; on[i[np.unique(s.holes.query(pt[i], predicate='within')[0])]] = False; best[on] = g[on]
        a, b = s.deck.query(pt, predicate='intersects'); t = s.tri[b]; u, v, w = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0], p[a] - t[:, 0, :2]; det = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]; det = np.where(np.abs(det) < 1e-9, 1e-9, det)
        f, h = (w[:, 0] * v[:, 1] - w[:, 1] * v[:, 0]) / det, (u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]) / det; y = t[:, 0, 2] + f * u[:, 2] + h * v[:, 2]; d = np.abs(y - z[a]); k = d < 1.6; a, y, d = a[k], y[k], d[k]
        o = np.lexsort((d, a)); a, y, d = a[o], y[o], d[o]; k = np.r_[True, a[1:] != a[:-1]] if len(a) else np.zeros(0, bool); a, y, d = a[k], y[k], d[k]; k = ~(d > np.abs(best[a] - z[a])); best[a[k]] = y[k]; return best

    def struck(s, p, q, z):
        """Which kind of thing stands across each short piece p-q at the height of a car: -1 none, 0 building, 1 parapet, 2 other wall or pillar, 3 tree."""
        out = np.full(len(p), -1); l = shapely.linestrings(np.stack([p, q], 1)); a, b = s.walls.query(l, predicate='intersects'); k = (s.wall[b, 2] < z[a] + 1.3) & (s.wall[b, 5] > z[a] + .45); out[a[k]] = s.what[b[k]]
        up = z - T(p[:, 0], p[:, 1]); a = np.unique(s.trunks.query(l, predicate='dwithin', distance=.5)[0]); a = a[np.abs(up[a]) < 1.5]; out[a[out[a] < 0]] = 3; return out


def restrictions(E):
    """Turns that OSM forbids, as (node, road in, road out)."""
    L, _, nodes, _ = bores.load(WORK); at = defaultdict(list); bad = set()
    for j, (a, b, p, _) in enumerate(E): at[a].append((j, 0, unit(p[min(2, len(p) - 1), :2] - p[0, :2]))); at[b].append((j, 1, unit(p[-min(3, len(p)), :2] - p[-1, :2])))
    col = 'osm' if 'osm' in L else 'id'; row = {str(v).lstrip('w'): i for i, v in enumerate(L[col])} if col in L else {}
    def out(way, n):
        i = row.get(str(way)); r = []
        if i is None or n not in nodes[i]: return r
        p = shapely.get_coordinates(L.geometry.iloc[i]); k = nodes[i].index(n)
        if len(p) != len(nodes[i]): return r
        for d in ([p[k + 1] - p[k]] if k + 1 < len(p) else []) + ([p[k - 1] - p[k]] if k else []): r += [(j, e) for j, e, v in at[n] if v @ unit(d) > .9]
        return r
    seen = 0
    for o in osmium.FileProcessor(f'{RAW}/osm.pbf', osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter('restriction')):
        kind = o.tags['restriction']; m = defaultdict(list)
        for x in o.members: m[x.role, x.type].append(x.ref)
        via = m['via', 'n']
        if kind == 'no_u_turn' or not via or via[0] not in at: continue
        f, t = [[q for w in m[r, 'w'] for q in out(w, via[0])] for r in ('from', 'to')]; seen += bool(f and t)
        for a in f:
            for b in at[via[0]] if kind.startswith('only') else t:
                if kind.startswith('only') and (b[0], b[1]) in t: continue
                bad.add((via[0], (a[0], a[1]), (b[0], b[1])))
    print('turn restrictions used', seen); return bad


def follow(p, a, b, side):
    """Points every STEP metres from a to b along a road, side metres left of its middle, with height."""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; u = np.linspace(a, b, max(2, int(abs(b - a) / STEP) + 1)); at = lambda v: np.stack([np.interp(v, s, p[:, c]) for c in range(3)], 1)
    q = at(u); sg = 1 if b >= a else -1; t = unit(at(np.clip(u + .5, 0, s[-1]))[:, :2] - at(np.clip(u - .5, 0, s[-1]))[:, :2]) * sg; q[:, :2] += np.c_[-t[:, 1], t[:, 0]] * (side[0] + (side[1] - side[0]) * np.linspace(0, 1, len(u)) if np.ndim(side) else side); return q


def runs(bad, own):
    """Longest unbroken run of True within each path."""
    c = np.cumsum(bad); c = c - np.maximum.accumulate(np.where(bad, 0, c)); start = np.r_[True, own[1:] != own[:-1]]; c0 = np.cumsum(bad) - bad; base = np.maximum.accumulate(np.where(start, c0, 0)); c = np.minimum(c, np.cumsum(bad) - base); out = np.zeros(own.max() + 1, int); np.maximum.at(out, own, c); return out


def judge(C, paths):
    """For every path, what is wrong with it: {fault: size or None}, and where."""
    own = np.repeat(np.arange(len(paths)), [len(p) for p in paths]); P = np.concatenate(paths); xy, z = P[:, :2], P[:, 2]; last = np.r_[own[1:] != own[:-1], True]; nxt = np.minimum(np.arange(len(P)) + 1, len(P) - 1); nxt[last] = np.nonzero(last)[0]
    t = unit(np.where(last[:, None], xy - xy[np.maximum(np.arange(len(P)) - 1, 0)], xy[nxt] - xy)); side = np.c_[-t[:, 1], t[:, 0]]
    h = C.surface(xy, z); l, r = [C.surface(xy + side * (CAR * g), z) for g in (1, -1)]; gap = np.isnan(h); edge = (np.isnan(l) | np.isnan(r)) & ~gap; out = [{} for _ in paths]
    first = lambda k, name, size: [out[a].setdefault(name, (float(v), *xy[i].round(1).tolist(), float(z[i]))) for a, i, v in zip(own[k], k, size)]
    for name, bad, least in (('gap', gap, 2), ('edge', edge | gap, 3)):
        n = runs(bad, own); k = np.nonzero(bad & (n[own] >= least))[0]; first(k, name, n[own[k]])
    d = np.where(last, 0, h[nxt] - h); k = np.nonzero(np.abs(d) > .22)[0]; first(k[np.argsort(-np.abs(d[k]))], 'step', np.abs(d)[k][np.argsort(-np.abs(d[k]))])
    w = 6; i = np.arange(len(P)); j, m = np.minimum(i + w, len(P) - 1), np.minimum(i + 2 * w, len(P) - 1); same = lambda q, n: (own[q] == own) & (q == i + n); ln = lambda a, b: np.maximum(np.hypot(*(xy[b] - xy[a]).T), .5)
    g1, g2 = (h[j] - h) / ln(i, j), (h[m] - h[j]) / ln(j, m); k = np.nonzero(same(j, w) & (np.abs(g1) > .16))[0]; first(k[np.argsort(-np.abs(g1[k]))], 'steep', np.sort(-np.abs(g1[k])) * -1); b = np.abs(g2 - g1); k = np.nonzero(same(m, 2 * w) & (b > .13))[0]; first(j[k[np.argsort(-b[k])]], 'bump', -np.sort(-b[k]))
    hit = np.full(len(P), -1); go = ~last
    for g in (0, CAR, -CAR): q = xy + side * g; v = C.struck(q[go], q[nxt[go]], np.where(gap, z, h)[go]); f = np.nonzero(go)[0]; hit[f] = np.where(hit[f] < 0, v, hit[f])
    for c, name in enumerate(('building', 'parapet', 'wall', 'tree')): k = np.nonzero(hit == c)[0]; first(k, name, np.ones(len(k)))
    a, b = C.lines.query(shapely.points(xy), predicate='intersects'); k = np.abs((C.dir[b] * t[a]).sum(1)) < .82; n = np.zeros(len(P), bool); n[a[k]] = True; m = np.zeros(len(P), bool); m[a[~k]] = True; n = n & m; q = runs(n, own); k = np.nonzero(n & (q[own] >= 3))[0]; first(k, 'lines', q[own[k]])
    return out


def curve(E, a, b, reach):
    """From road a into road b (road, which end is at the junction), starting and ending reach metres away, from the lane on the side of the turn."""
    ps = []; (i, e), (j, f) = a, b; turn = None; v = []
    for (r, end), sg in ((a, 1), (b, -1)):
        p = E[r][2]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; m = s[-1]; k = min(reach, m * .5); at = lambda u: np.array([np.interp(u, s, p[:, c]) for c in range(3)]); x = at(m - k if end else k); y = at(max(m - k - 1, 0) if end else min(k + 1, m)); d = unit((x - y)[:2][None])[0] * sg; v.append((x, d, E[r][3][4] / 8, E[r][3][3], k))
    ang = math.atan2(v[0][1][0] * v[1][1][1] - v[0][1][1] * v[1][1][0], v[0][1] @ v[1][1])
    for x, d, half, one, _ in v:
        side = half / 2 if not one else 0. if half < 3 or abs(ang) < .4 else (half - 1.8) * (1 if ang > 0 else -1); x = x.copy(); x[:2] += np.array([-d[1], d[0]]) * side; ps.append(x)
    p, q = ps; d, c = v[0][1], v[1][1]; det = d[0] * c[1] - d[1] * c[0]; w = q[:2] - p[:2]; l = np.hypot(*w); u = (w[0] * c[1] - w[1] * c[0]) / det if abs(det) > .1 else l / 2; o = (w[0] * d[1] - w[1] * d[0]) / det if abs(det) > .1 else -l / 2
    n = max(4, int(l / STEP) + 2); t = np.linspace(0, 1, n)[:, None]
    if abs(det) > .1 and 0 < u < 2.5 * l and -2.5 * l < o < 0: m = p[:2] + d * u; g = (1 - t) ** 2 * p[:2] + 2 * t * (1 - t) * m + t * t * q[:2]
    else: g = (1 - t) ** 3 * p[:2] + 3 * t * (1 - t) ** 2 * (p[:2] + d * l / 3) + 3 * t * t * (1 - t) * (q[:2] - c * l / 3) + t ** 3 * q[:2]
    zm = E[i][2][-1 if e else 0][2]; z = np.interp(t[:, 0], [0, .5, 1], [p[2], zm, q[2]]); return np.c_[g, z], ang


def main(walls):
    E = traffic.build(); print('roads', len(E)); C = City(walls); bad = restrictions(E); ends = defaultdict(list)
    for j, (a, b, p, _) in enumerate(E): ends[a].append((j, 0)); ends[b].append((j, 1))
    length = np.array([np.hypot(*np.diff(e[2][:, :2], axis=0).T).sum() for e in E]); links = []
    for j, (_, _, p, a) in enumerate(E):
        half = a[4] / 8; links.append((j, 0, follow(p, 0, length[j], 0 if a[3] else half / 2)))
        if not a[3]: links.append((j, 1, follow(p, length[j], 0, half / 2)))
    turns = []
    for n, es in ends.items():
        for a in es:
            if E[a[0]][3][3] and a[1] == 0: continue                      # one way, and leaving
            for b in es:
                if b[0] == a[0] or E[b[0]][3][3] and b[1] == 1 or (n, a, b) in bad: continue
                if len(es) == 2 and isinstance(n, tuple): continue
                turns.append((n, a, b))
    best = [None] * len(turns); todo = list(range(len(turns))); PAIN = dict(gap=9, building=9, wall=8, parapet=7, tree=5, step=6, edge=3, bump=2, steep=1, lines=.1); keep = []
    for reach in (10, 15, 7, 21, 4.5):
        got = [curve(E, turns[k][1], turns[k][2], reach) for k in todo]
        if reach == 10: go = [abs(a) < 2.6 for _, a in got]; keep = [k for k, g in zip(todo, go) if g]; got = [g for g, f in zip(got, go) if f]; todo = keep
        res = judge(C, [p for p, _ in got])
        for k, (p, ang), f in zip(todo, got, res):
            c = sum(PAIN[x] for x in f)
            if best[k] is None or c < best[k][0]: best[k] = (c, f, ang, p)
        todo = [k for k in todo if best[k][0] >= 1]; print('turns still faulty at reach', reach, len(todo))
    road = judge(C, [p for *_, p in links])
    kind = lambda n: max(E[j][3][0] for j, _ in ends[n]); real = [n for n, es in ends.items() if len(es) > 2]
    pickle.dump(dict(E=E, ends=dict(ends), links=[(j, d, f) for (j, d, _), f in zip(links, road)], turns=[(*turns[k], best[k][2], best[k][1], best[k][3]) for k in keep], length=length), open(f'{WORK}/audit.pkl', 'wb'))
    T_ = [(turns[k], best[k]) for k in keep]; print('nodes', len(ends), 'junctions', len(real), 'turns', len(keep), 'directed roads', len(links), 'km', round(length.sum() / 1000))
    for title, items in (('TURNS', [(kind(t[0]), b[1]) for t, b in T_]), ('ROADS', [(E[j][3][0], f) for (j, *_), f in zip(links, road)])):
        print(title); names = Counter(x for _, f in items for x in f)
        for c in range(3): m = [f for k, f in items if k == c]; print('  ', NAME[c], len(m), 'faulty', sum(any(x != 'lines' for x in f) for f in m), dict(Counter(x for f in m for x in f)))
        print('   all', dict(names.most_common()))
    b = {t[0] for t, q in T_ if any(x != 'lines' for x in q[1])}; print('junctions with a faulty turn', len(b & set(real)), 'of', len(real))


if __name__ == '__main__': main(sys.argv[1])
