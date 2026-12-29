"""IMM."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import bush, clean, cut, grow
from ..kit.shapes import _beam, _wall


@mall('w33543880', 240., 33., floors=0, year=0)
def imm(s, p):
    """White car park with rounded corners and grey mesh bands, a blue rooftop sign, and low shops in front under boxes of pink, red and maroon glass with a garden on top."""
    g = clean(s.geom, .3); white, mesh = 0xe6e6e2, 0x9a9c9c; red = (0xa3264a, 0xd3493f, 0xe39bc6, 0x8a1f3f, 0xe8b3d6, 0xc23a45); low = cut(g, 18200, 35150, 18322, 35281); car = cut(g, 18200, 35281, 18345, 35400); rest = clean(shapely.difference(g, shapely.union(low, car).buffer(.05)), .3)
    s.lit(grow(rest, -.3), 0, 26, 0xd4d5d1, 6, 0xc6c7c4); s.panels(rest, 6, 25.6, 6., 3.2, (0xe2e3df, 0xd9dad6, 0xeaeae7), .1, 1., .08, fine=14.); s.band(rest, 25.4, 27., .3, white)
    s.lit(grow(car, -2.6), 0, 6, 0x4a4d4f, 6, 0xc6c7c4); s.box(grow(car, -.8), 5, 32, mesh, 0xc6c7c4); s.cols(car, 0, 5.4, 9., .7, white, 1.)
    for h0, h1 in ((5, 9.4), (11.6, 15), (17.2, 20.6), (22.8, 26.2), (28.4, 33.6)): s.band(car, h0, h1, .1, white, 26.); s.add(white, _wall(car, s.z + h0, s.z + h1))
    v = min(shapely.get_coordinates(car), key=lambda q: np.hypot(q[0] - 18268, q[1] - 35292)); o = np.array([-.85, -.52]); t = np.array([o[1], -o[0]]); f = lambda u, h: (*(v - o * 3 + t * u), s.z + h); blue = 0x2c8fae
    s.add(0x4a4350, _beam(f(9, 34), f(9, 40), 1.2)); [s.add(blue, _beam(f(k, 34), f(k, 40), 1.1) + _beam(f(k, 40), f(k - 2.8, 36), 1.) + _beam(f(k - 2.8, 36), f(k - 5.6, 40), 1.) + _beam(f(k - 5.6, 40), f(k - 5.6, 34), 1.1)) for k in (6.4, -1.)]
    s.lit(grow(low, -.6), 0, 10, 0x3b4246, 5, 0x86a05f); s.slab(low, 10.6, 0x55595a, .8, 0x86a05f); w = min(shapely.get_coordinates(low), key=lambda q: q[0])
    for c, r in ((w + (12, 0), 13.), (np.array([18285., 35205.]), 8.), (np.array([18285., 35268.]), 7.)):         # the coloured boxes
        q = shapely.intersection(shapely.Point(c).buffer(r * 1.45, quad_segs=1), grow(low, .8)); q = clean(q, .2); s.box(q, 3.6, 14.6, 0x7a2740, 0x86a05f); s.panels(q, 3.8, 14.4, 2.6, 1.7, red, .12, 1., .16); s.band(q, 14.2, 15., .15, 0x3f3b3e)
    e = grow(low, -4); x0, y0, x1, y1 = e.bounds
    for _ in range(70):
        q = (s.rng.uniform(x0, x1), s.rng.uniform(y0, y1))
        if e.contains(shapely.Point(q)): s.add(0x5f8a45, bush(*q, s.z + 10.6, s.rng.uniform(1.4, 3.), s.rng.uniform(2, 5), 6), 16.)
