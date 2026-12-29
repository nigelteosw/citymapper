"""JEM."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import bush, clean, grow
from ..kit.shapes import _beam, _solid


@mall('r13156866', 45., 77., floors=0, year=2013)
def jem(s, p):
    """A brown box in thin stone courses with a rounded corner and a red sign, white framed terraces full of plants, and an office block with white balconies hung with green."""
    g = clean(s.geom, .2); brown = (0x8d8071, 0x9a8c7c, 0x7f7365, 0xa39686); white, leaf = 0xe4e4e0, 0x5f8a45; inner = lambda m: m[0] < 17962 or m[1] < 34995; s.lit(grow(g, -.8), 0, 8, 0x5b6468, 7, 0x86a05f); s.box(grow(g, -.1), 7, 28, 0x857868, 0x86a05f)
    s.panels(g, 7, 28.6, 4.5, .9, brown, .1, 1., .06, lambda m, n: not inner(m), fine=12.); s.band(g, 28., 29.4, .2, 0x8d8071)
    for i, (a, b, n) in enumerate(q for q in s.run(g, 13., lambda m, n: inner(m)) if np.hypot(*(q[1] - q[0])) > 8):       # terraces and glazed boxes on the plaza side
        t = b - a; x, y = a + t * .04, b - t * .04; o, h = ((4., 14), (2.6, 21), (5., 11), (2., 26))[i % 4]; bx = shapely.geometry.polygon.orient(shapely.Polygon([x, y, y + n * o, x + n * o])); s.lit(bx, 0 if i % 2 else 6, h, 0x7c9298, 6, leaf); s.band(bx, h - 1.2, h, .4, white); s.band(bx, 6, 7, .4, white)
        for _ in range(5): c = x + (y - x) * s.rng.uniform(.1, .9) + n * s.rng.uniform(.5, o - .4); s.add(leaf, bush(*c, s.z + h, s.rng.uniform(.8, 1.5), 1.8, 6), 10.)
    e = grow(g, -5); x0, y0, x1, y1 = e.bounds; shapely.prepare(e); A, B = np.array([17979., 34984.]), np.array([18026., 35082.]); d = (B - A) / np.hypot(*(B - A)); n = np.array([d[1], -d[0]]); L = np.hypot(*(B - A)); blk = lambda i, w, o=0.: shapely.geometry.polygon.orient(shapely.Polygon([A + d * i + n * (o - w), B - d * i + n * (o - w), B - d * i + n * (o + w), A + d * i + n * (o + w)])); body = blk(4, 11, -4)
    for _ in range(90):                                                                  # the roof garden
        q = (s.rng.uniform(x0, x1), s.rng.uniform(y0, y1))
        if shapely.contains_xy(e, *q) and not body.buffer(4).contains(shapely.Point(q)): s.add(leaf if s.rng.random() < .7 else 0x74994f, bush(*q, s.z + 28, s.rng.uniform(1.1, 2.4), s.rng.uniform(1.6, 3.4), 6), 14.)
    s.lit(body, 27, 74, 0x4d5a62, 11, 0x86a05f)
    for h in np.arange(32, 75, 4.3):                                                    # balconies and hanging plants on the long side that looks over the roofs
        s.slab(blk(3, 12.6, -5.2), h, white, .7)
        for u in np.arange(8, L - 8, 9.): c = A + d * (u + (h * 1.7) % 6) - n * 17.2; s.add(leaf, _solid(shapely.geometry.polygon.orient(shapely.Polygon([c - d * 1.3 - n * .3, c + d * 1.3 - n * .3, c + d * 1.3 + n * .5, c - d * 1.3 + n * .5])), s.z + h, s.z + h + 3.4), 18.)
    s.box(blk(-1, 4.5, 8.5), 27, 78, 0x54585c); s.slab(blk(2, 12.6, -5), 77, white, .8)
    v = min(shapely.get_coordinates(shapely.segmentize(g.exterior, 1.)), key=lambda q: np.hypot(q[0] - 18060, q[1] - 35092)); o = (v - s.c) / np.hypot(*(v - s.c)); t = np.array([o[1], -o[0]]); f = lambda u, h: (*(v + o * 1.3 + t * u), s.z + h); red = 0xd2322d
    s.add(red, _beam(f(4.4, 26), f(4.4, 21), .9) + _beam(f(4.4, 21), f(5.8, 20.4), .8) + _beam(f(.8, 23.4), f(2.6, 23.4), .7) + _beam(f(2.6, 24.6), f(2.6, 21.6), .7) + _beam(f(2.6, 24.6), f(.8, 24.6), .7) + _beam(f(2.6, 21.6), f(.6, 21.6), .7) + [x for u in (-1, -2.8, -4.6) for x in _beam(f(u, 21.4), f(u, 24.6), .7)] + _beam(f(-1, 24.6), f(-4.6, 24.6), .7))
