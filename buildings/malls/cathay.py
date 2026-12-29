"""The Cathay."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, cut, grow
from ..kit.shapes import _beam, _quad


@mall('w46503590', 195., 58., floors=0, year=2006)
def cathay(s, p):
    """The curved 1939 cinema front in beige stone, kept at the corner, with a high curve of clear glass behind it and flats in a silver frame above."""
    g = clean(s.geom, .3); stone, pale = 0xcbc0b0, 0xd8cfc1; street = lambda m, n: n @ s.f > .1; s.lit(grow(g, -1.), 0, 34, 0x86a7b0, 9, 0xb4b8b8)
    s.panels(g, 5, 33, 3.4, 3.5, (0x9dbac2, 0x8eadb7, 0xaac4ca, 0x86a6b0), -.5, .9, .14, street); s.panels(g, 0, 33, 6., 5.5, (0xb9bfc1, 0xc6cbcc), -.6, 1., .08, lambda m, n: not street(m, n)); s.cols(g, 0, 6, 8., .6, 0xcfd3d4, .8, street); s.slab(g, 34.4, 0xc3c8ca, .9)
    f = cut(g, 29594, 31270, 29650, 31306); s.box(grow(f, 1.6), 0, 17, stone, pale)             # the old front: rounded balconies and a tall centre with fins
    for h, k in ((5.6, 2.6), (10.4, 2.6), (15.2, 2.4)): s.band(grow(f, 1.6), h, h + 2.1, k - 1.4, pale, 20.)
    s.windows(grow(f, 1.7), 8.1, 10., 1.6, 2.2, 0x55636a, 'square'); s.windows(grow(f, 1.7), 13., 14.8, 1.6, 2.2, 0x55636a, 'square')
    c = np.array([29629., 31281.]); d = np.array([.42, -.91]); t = np.array([.91, .42]); q = lambda u, v: c + t * u + d * v; pyl = lambda w, a, b: shapely.Polygon([q(-w, a), q(-w, b), q(w, b), q(w, a)])
    for w, h, b in ((8.5, 19.5, 3.4), (6., 22., 4.), (3.6, 24.5, 4.6)): s.box(shapely.geometry.polygon.orient(pyl(w, -5, b)), 0, h, stone, pale)
    for u in (-5, -2.6, 2.6, 5): s.add(0x59676c, _quad((*q(u - .7, 4.7 if abs(u) < 3.6 else 4.1), s.z + 8), (*q(u + .7, 4.7 if abs(u) < 3.6 else 4.1), s.z + 8), (*q(u + .7, 4.7 if abs(u) < 3.6 else 4.1), s.z + 18.5), (*q(u - .7, 4.7 if abs(u) < 3.6 else 4.1), s.z + 18.5)))
    s.box(shapely.geometry.polygon.orient(pyl(.9, 4.4, 5.8)), 10, 26.5, 0xeef0f0); s.slab(shapely.geometry.polygon.orient(pyl(8.5, 2, 8)), 6, pale, 1.1)
    w = clean(p['w429681826'], .3); s.lit(w, 33, 57, 0x6f8b9a, 8, 0xb7bbbc); s.slab(grow(w, 1.2), 58.5, 0xd6dadb, 1.5)
    for h in range(37, 57, 3): s.band(w, h - .5, h, .5, 0xc9cfd1, 26.)
    for a, b, n in s.run(w, 60., lambda m, n: abs(n @ s.r) > .8): s.add(0xd6dadb, _beam((*(a + n * .5), s.z + 34), (*(a + n * .5), s.z + 58), 1.3))
