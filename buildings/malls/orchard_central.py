"""Orchard Central."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _cap

GREEN = 0x7fa25a


@mall('w41889999', 15., 47.5, floors=0, year=2009)
def orchard_central(s, p):
    """Overlapping sheets of pale grey glass panels with dark gaps between, a glass escalator tube climbing across the front, and a garden on the roof."""
    g = clean(shapely.union_all([p['w1344794475'], shapely.buffer(p['w1344794476'], .3)]), .4); road = lambda m, n: n[1] > -.35 or m[0] > s.at(.35, 0)[0]; greys = (0x8f989d, 0x9aa3a7, 0x868f95, 0xa6aeb1)
    s.lit(grow(g, -2.4), 0, 6, 0x6d7478, 11, 0x8b8e8d); s.cols(g, 0, 6, 9., .5, 0xb9bec0, 1.4); s.lit(grow(g, -.8), 6, 44, 0x767f84, 11, 0xa7a9a5)
    for h0, h1, out, lo, hi in ((6, 15, .4, -2, 2), (16.2, 24.5, 1.5, -2, 2), (25.8, 33.5, .7, -2, 2), (34.6, 45.2, 2.3, -.25, 2)):
        k = grow(g, out); keep = lambda m, n, lo=lo, hi=hi: road(m, n) and lo < (m - s.c) @ np.array([1., 0]) / s.A < hi; s.panels(k, h0, h1, 2.6, 3.5, greys, 0., .84, .14, keep); s.slab(k, h0 + .3, 0x565d61, .5) if out < 2 else None
    s.box(grow(g, -9), 44, 47.5, 0x7d878c, 0x9ea19d); s.add(GREEN, _cap(shapely.difference(grow(g, -1.6), grow(g, -5)), s.z + 44.1)); s.rail(g, 44.)
    path = [(a + b) / 2 + n * 3. for a, b, n in s.run(shapely.convex_hull(grow(g, 1.)), 4., lambda m, n: n[1] > .2 and m[0] > s.c[0] - 5)]; path = sorted(path, key=lambda q: q[0])
    for i, (a, b) in enumerate(zip(path[:-1], path[1:])):
        k = len(path) - 1; h = lambda j: s.z + 9 + 19 * (1 - j / k); s.add(0x9db3b5, _beam((*a, h(i) + 1.6), (*b, h(i + 1) + 1.6), 3.)); s.add(0xd5d9d9, _beam((*a, h(i) - .3), (*b, h(i + 1) - .3), 3.4) + _beam((*a, h(i) + 3.3), (*b, h(i + 1) + 3.3), 3.2))
