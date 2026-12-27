"""Shapes no footprint extrusion can express, modelled from reference photos on their surveyed positions.

Singapore Flyer: 165 m, 150 m wheel, 28 capsules, two support columns each side of the hub.
ArtScience Museum: ten petals rising from a narrow base, tallest (60 m) to the north-west.
Supertrees: 25-50 m, slender planted trunk opening into a flared canopy.
"""
import math
import numpy as np
import shapely

FLYER = 'w230082125'
ARTSCI = 'w261191086'
OWNED = {FLYER, ARTSCI}
TREES = {}


def _lathe(cx, cy, prof, z0, n=20):
    a = np.arange(n + 1) * 2 * math.pi / n; out = []
    for (r0, h0), (r1, h1) in zip(prof[:-1], prof[1:]):
        for i in range(n):
            p = lambda r, h, k: (cx + r * math.cos(a[k]), cy + r * math.sin(a[k]), z0 + h)
            A, B, C, D = p(r0, h0, i), p(r0, h0, i + 1), p(r1, h1, i + 1), p(r1, h1, i)
            if r0 > 0: out.append((A, B, C))
            if r1 > 0: out.append((A, C, D))
    return out


def _beam(p, q, w):
    """Square-section bar from p to q."""
    p, q = np.array(p, float), np.array(q, float); d = q - p; d /= np.linalg.norm(d)
    u = np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u)
    c = [(u + v) * w / 2, (v - u) * w / 2, (-u - v) * w / 2, (u - v) * w / 2]; out = []
    for i in range(4):
        a, b = c[i], c[(i + 1) % 4]; out += [(p + a, p + b, q + b), (p + a, q + b, q + a)]
    return out


def flyer(geom, z):
    box = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]
    e = max((box[1] - box[0], box[2] - box[1]), key=lambda v: np.hypot(*v)); e = e / np.hypot(*e); s = np.array([-e[1], e[0]])
    c = box.mean(0); R, hub = 75., 90.
    P = lambda r, t, o=0.: np.r_[c + e * r * math.cos(t) + s * o, z + hub + r * math.sin(t)]
    rim, cap, N = [], [], 56
    for i in range(N):
        a, b = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N
        for o in (-1.6, 1.6): rim += _beam(P(R - 2, a, o), P(R - 2, b, o), .9)
        rim += _beam(P(R - 2, a, -1.6), P(R - 2, a, 1.6), .5)
        if i % 2 == 0:
            rim += _beam(P(1.5, a), P(R - 2, a), .22)
            q = P(R + 1.5, a); cap += _beam(q - np.r_[s * 3.5, 0], q + np.r_[s * 3.5, 0], 4.)
    rim += _beam(P(0, 0, -9), P(0, 0, 9), 4.)
    for o in (-1, 1):
        for k in (-1, 1): rim += _beam(P(0, 0, 8. * o), np.r_[c + e * 11 * k + s * 15 * o, z], 2.6)
    return [(0xe9ebec, np.array(rim)), (0x5b6a75, np.array(cap))]


def lotus(geom, z):
    c = np.array(geom.centroid.coords[0]); out, K, N = [], 8, 10
    for i in range(N):
        az = 2 * math.pi * (i + .5) / N; d = np.array([math.sin(az), math.cos(az)]); s = np.array([d[1], -d[0]])
        k = .5 + .5 * math.cos(az - math.radians(315)); H, R = 27 + 33 * k ** 1.3, 40 - 5 * k
        ring = []
        for j in range(K + 1):
            t = j / K; r = 5 + (R - 5) * math.sin(t * math.pi / 2); hh = 6 + (H - 6) * (1 - math.cos(t * math.pi / 2)) ** .9
            w = min(2 * math.pi * r / N * .97, 15 - 3 * t) / 2; th = 1.5 + 7 * t * (1 - .35 * t)
            o = c + d * r; n = c + d * max(r - th, 1.)
            ring.append([np.r_[o - s * w, z + hh], np.r_[o + s * w, z + hh], np.r_[n + s * w * .8, z + hh + 1.2 * t], np.r_[n - s * w * .8, z + hh + 1.2 * t]])
        for a, b in zip(ring[:-1], ring[1:]):
            for q in range(4): e = (q + 1) % 4; out += [(a[q], a[e], b[e]), (a[q], b[e], b[q])]
        t = ring[-1]; out += [(t[0], t[1], t[2]), (t[0], t[2], t[3])]
    stem = _lathe(c[0], c[1], [(9, 0), (7, 4), (9, 10), (0, 11)], z)
    return [(0xe8e5df, np.array(out)), (0x6f7f88, np.array(stem))]


def supertree(cx, cy, R, H, z):
    t = max(1.3, H * .055)
    trunk = _lathe(cx, cy, [(t * 1.5, 0), (t, H * .12), (t * .9, H * .55), (t * 1.4, H * .72)], z)
    crown = _lathe(cx, cy, [(t * 1.4, H * .72), (R * .4, H * .85), (R * .72, H * .94), (R, H), (R * .7, H * .965), (0, H * .93)], z)
    return [(0x6d6a4c, np.array(trunk)), (0x9a6f80, np.array(crown))]


def claim(B, T, keep, base, h):
    """Take over the pieces OSM uses to approximate these, and remember where they stand."""
    import json, os
    from common import WORK
    G = B.geometry.values; ids = B.osm.values
    f = np.nonzero(ids == FLYER)[0]
    if len(f):
        f = f[0]; h[f] = 165; keep[f] = True; base[f] = 0
        for i in np.nonzero((B.src == 'part').values & shapely.intersects(shapely.buffer(G[f], 2), shapely.centroid(G)))[0]: keep[i] = False
    f = np.nonzero(ids == ARTSCI)[0]
    if len(f):
        f = f[0]; h[f] = 60; keep[f] = True; base[f] = 0
        near = (B.src == 'part').values & (shapely.distance(shapely.centroid(G), shapely.centroid(G[f])) < 46)
        for i in np.nonzero(near)[0]:
            if i != f and h[i] > 6.5: keep[i] = False     # keep the glass entrance canopy
    # grove pieces: tagged with grass walls; group concentric rings
    g = [i for i, t in enumerate(T) if t.get('building:material') == 'grass' and t.get('building:colour') == '#76c82e']
    c = shapely.get_coordinates(shapely.centroid(G[g])); left = set(range(len(g))); trees = {}
    while left:
        k = left.pop(); m = [k] + [q for q in left if np.hypot(*(c[q] - c[k])) < 2.5]; left -= set(m)
        idx = [g[q] for q in m]; H = max(h[i] for i in idx)
        for i in idx: keep[i] = False
        if H < 12: continue
        R = math.sqrt(max(G[i].area for i in idx) / math.pi); lead = idx[0]
        keep[lead] = True; h[lead] = H; base[lead] = 0; trees[ids[lead]] = [float(c[k][0]), float(c[k][1]), max(R * 1.25, H * .31), float(H)]
    json.dump(trees, open(f'{WORK}/supertrees.json', 'w'))
    print('supertrees', len(trees), [round(t[3]) for t in trees.values()])


def load():
    import json
    from common import WORK
    TREES.update(json.load(open(f'{WORK}/supertrees.json'))); OWNED.update(TREES)


def build(osm, geom, h, z):
    if osm == FLYER: return flyer(geom, z)
    if osm == ARTSCI: return lotus(geom, z)
    x, y, R, H = TREES[osm]; return supertree(x, y, R, H, z)
