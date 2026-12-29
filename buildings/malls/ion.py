"""ION Orchard."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _cap, _lathe

GREEN = 0x7fa25a


@mall('w231917869', 28., 30., floors=0, year=2009)
def ion(s, p):
    """A bulging skin of silver and dark green glass triangles, and in front of it a waving steel lattice held up by branching columns."""
    pod = clean(p['w539668179'], .3); s.lit(grow(clean(p['w539668178'], .3), -.8), 0, 7, 0xa3a69f, 4); body = grow(pod, -1.2); s.lit(body, 6.6, 22., 0x59666a, 4, 0x8c9294)
    bulge = lambda v: 1.2 + 2.2 * math.sin(math.pi * min(max(v, 0), 1)) ** .8; s.slab(pod, 7.4, 0x8a8f8f, .9)
    s.panels(body, 7.4, 21., 3.2, 2.7, (0x4d5f60, 0x5f7072, 0x7d8b8d, 0x9aa5a7, 0xb4bcbd, 0x3f5152), fill=.86, tri=True, bulge=bulge)
    s.band(body, 20.8, 22.6, 1.6, 0x9ba1a3); g = grow(body, -5); s.add(GREEN, _cap(g, s.z + 22.5))
    can = clean(p['w539668177'], .2); a, b = np.array(can.bounds[:2]), np.array(can.bounds[2:]); x0, x1 = a[0] - 3, b[0] + 3; back = grow(pod, .2)          # the canopy
    def top(x, y): u = min(max((x - x0) / (x1 - x0), 0), 1); d = min(shapely.distance(shapely.Point(x, y), back) / 13, 1.4); return s.z + 21.8 + d * (1.5 + 7.5 * math.sin(math.pi * min(u * 1.25, 1)) ** 1.5) - 2.2 * d * (u > .8) * (u - .8) * 5
    front = shapely.intersection(shapely.buffer(can, 4.5), shapely.box(x0, a[1] - 1, x1, b[1] + 6)); front = clean(shapely.union(front, can), .2); G = 3.; pt = lambda i, j: (x0 + G * i + G / 2 * (j % 2), a[1] - 2 + G * .87 * j)
    N, M = int((x1 - x0) / G) + 1, int((b[1] + 8 - a[1]) / (G * .87)) + 2; shapely.prepare(front); inside = lambda q: shapely.contains_xy(front, *q); P3 = lambda q: (*q, top(*q)); seen = set()
    for j in range(M):
        for i in range(N):
            A, B, C, D = pt(i, j), pt(i + 1, j), pt(i + j % 2, j + 1), pt(i + 1 + j % 2, j + 1)
            for tri in ((A, B, C), (B, D, C)):
                if sum(map(inside, tri)) < 2: continue
                s.add(0xbfc7c9 if s.rng.random() < .7 else 0xa8b2b5, [tuple(P3(q) for q in tri)])
                for e in ((tri[0], tri[1]), (tri[1], tri[2]), (tri[2], tri[0])):
                    k = tuple(sorted((round(q[0], 1), round(q[1], 1)) for q in e))
                    if k not in seen: seen.add(k); s.add(0x7f8689, _beam(P3(e[0]), P3(e[1]), .22), 7.)
    rim = [q for q in shapely.get_coordinates(shapely.segmentize(front.exterior, 3.))]
    for q, r in zip(rim[:-1], rim[1:]): s.add(0xd5d9da, _beam(P3(q), P3(r), .8), 14.)
    for u in (.24, .46, .68, .87):                                                         # branching columns
        x = x0 + (x1 - x0) * u; ys = [y for y in np.arange(a[1], b[1] + 5, .5) if inside((x, y))]
        if not ys: continue
        y = ys[int(len(ys) * .62)]; f = (x, y); s.add(0xdde0e1, _lathe(x, y, [(.85, 0), (.8, 13)], s.z, 10))
        for dx, dy in ((-7, 3), (7, 3), (-5, -4), (5, -4)):
            q = (x + dx, y + dy); r = q if inside(q) else (x + dx * .5, y + dy * .4); s.add(0xdde0e1, _beam((x, y, s.z + 12.5), (*r, top(*r) - .2), .7))
