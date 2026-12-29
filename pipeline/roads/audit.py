"""Checks every road, junction and turn of the built map, the way a driver would meet them. Run from pipeline/ as
`python -m roads.audit walls.bin paths.bin`, with the files that test/tools/walls.ts and test/tools/paths.ts write.
Writes data/work/audit.pkl and prints how many of each fault there are.

Each road is followed along the lane a car keeps to, and each way through a junction along the curve that traffic drives."""
import json
import math
import os
import pickle
import sys
from collections import Counter, defaultdict
import numpy as np
import shapely
from common import *
from roads.network import SURFACE
import traffic

T = Terrain(); STEP, CAR = 1., .85                       # metres between checks, and half the width of a car
ROAD = ('service', 'minor', 'major', 'express'); FLAT = .75       # a face this level can be driven on
NAME = 'minor', 'major', 'express'
unit = lambda v: v / np.maximum(np.hypot(v[..., 0], v[..., 1]), 1e-6)[..., None]


class City:
    """What is really there: road on the ground, decks and tunnels, walls, pillars and trunks."""
    def __init__(s, walls):
        G = pickle.load(open(os.environ.get('GROUND', f'{WORK}/ground.pkl'), 'rb')); s.road = shapely.STRtree(np.concatenate([np.asarray(G['polys'][k], dtype=object) for k in ROAD])); s.holes = shapely.STRtree(np.asarray(G['holes'], dtype=object))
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


def ways(file):
    """What test/tools/paths.ts wrote: (road in, road out, junction, class, angle, points)."""
    a = np.fromfile(file, np.float32).astype(float); i = 0; out = []
    while i < len(a): n = int(a[i + 5]); out.append((*a[i:i + 4].astype(int).tolist(), a[i + 4], a[i + 6:i + 6 + 3 * n].reshape(-1, 3))); i += 6 + 3 * n
    return out


def main(walls, paths):
    E = traffic.build(); print('roads', len(E)); C = City(walls); ends = defaultdict(list)
    for j, (a, b, p, _) in enumerate(E): ends[a].append((j, 0)); ends[b].append((j, 1))
    length = np.array([np.hypot(*np.diff(e[2][:, :2], axis=0).T).sum() for e in E]); links = []
    for j, (_, _, p, a) in enumerate(E):
        half = a[4] / 8; links.append((j, 0, follow(p, 0, length[j], 0 if a[3] else half / 2)))
        if not a[3]: links.append((j, 1, follow(p, length[j], 0, half / 2)))
    turns = ways(paths); got = judge(C, [t[-1] for t in turns])
    road = judge(C, [p for *_, p in links])
    pickle.dump(dict(E=E, ends=dict(ends), links=[(j, d, f) for (j, d, _), f in zip(links, road)], turns=[(*t[:-1], f, t[-1]) for t, f in zip(turns, got)], length=length), open(f'{WORK}/audit.pkl', 'wb'))
    real = {t[2] for t in turns}; print('junctions and joins', len(real), 'ways through', len(turns), 'directed roads', len(links), 'km', round(length.sum() / 1000))
    for title, items, km in (('WAYS THROUGH JUNCTIONS', [(t[3], f, len(t[-1])) for t, f in zip(turns, got)], 0), ('ROADS', [(E[j][3][0], f, length[j]) for (j, *_), f in zip(links, road)], 1)):
        print(title); names = Counter(x for _, f, _ in items for x in f)
        for c in range(3): m = [f for k, f, _ in items if k == c]; far = sum(l for k, _, l in items if k == c) / 1000; bad = sum(any(x != 'lines' for x in f) for f in m); print('  ', NAME[c], len(m), 'faulty', bad, f'{bad / far:.2f} a km' if km else f'{bad / max(len(m), 1):.1%}', dict(Counter(x for f in m for x in f)))
        print('   all', dict(names.most_common()))
    b = {t[2] for t, f in zip(turns, got) if any(x != 'lines' for x in f)}; print('junctions and joins with a fault', len(b), 'of', len(real))


if __name__ == '__main__': main(*sys.argv[1:3])
