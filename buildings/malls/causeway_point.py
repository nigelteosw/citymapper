"""Causeway Point."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow, oriented, word
from ..kit.shapes import _beam, _quad


@mall('w1395633020', 200., 36., floors=0, year=0)
def causeway_point(s, p):
    """White stone walls with rounded corners and dark slots for the car park, a drum of blue glass under a steel ring at the road corner, and tall blue glass panels between dark louvres towards the station."""
    g = clean(s.geom, .3); white = (0xe9e9e5, 0xdfdfdb, 0xf1f1ee); s.lit(grow(g, -1.6), 0, 5.4, 0x545f64, 5, 0xc3c4c0); s.box(grow(g, -.2), 5, 30, 0xe1e1dd, 0xc3c4c0); s.panels(g, 5, 30, 5., 1.7, white, .06, 1., .06, fine=14.); s.slab(grow(g, 2.6), 5.2, 0xb9bfc1, .5); s.band(g, 29.6, 30.8, .2, 0xe9e9e5)
    corner = lambda m, n: shapely.distance(shapely.Point(m), shapely.Point(22676, 46368)) < 26; station = lambda m, n: n[1] > .75 and m[0] < 22740
    for h in (22.4, 26.4): s.panels(g, h, h + 1.5, 4.2, 1.5, (0x3a3f42,), .16, 1., .9, lambda m, n: not corner(m, n) and not station(m, n), fine=12.)
    for a, b, n in s.run(g, 2.4, corner): s.add(int(s.rng.choice((0x6da8ba, 0x7db6c6, 0x5f98ab))), _quad((*(a + n * .5), s.z + 5.4), (*(b + n * .5), s.z + 5.4), (*(b + n * .5), s.z + 27), (*(a + n * .5), s.z + 27)), 20.); s.add(0xdfe3e4, _beam((*(a + n * .7), s.z + 5.4), (*(a + n * .7), s.z + 31.6), .3), 14.); s.add(0xdfe3e4, _beam((*(a + n * .7), s.z + 31.6), (*(b + n * .7), s.z + 31.6), .45) + _beam((*(a + n * .7), s.z + 27.2), (*(b + n * .7), s.z + 31.6), .22), 14.)
    for a, b, n in s.run(g, 4.2, station):                                                 # the blue panels lean a little in their frames
        m = a + (b - a) * .58
        for i, h in enumerate((6, 11.4, 16.8, 22.2)):
            k = (b - a) * .1 * (-1) ** i; f = lambda q, y: (*(q + n * .5), s.z + y); s.add(0x74b2c6 if s.rng.random() < .7 else 0x8cc3d2, _quad(f(a + k, h), f(m + k, h), f(m - k, h + 5), f(a - k, h + 5)), 14.); s.add(0x343a40, _quad(f(m + k, h), f(b + k, h), f(b - k, h + 5), f(m - k, h + 5)), 14.)
    for h in (5.8, 11.2, 16.6, 22, 27.4):
        for a, b, n in s.run(g, 12., station): s.add(0x8f979b, _beam((*(a + n * .6), s.z + h), (*(b + n * .6), s.z + h), .45), 14.)
    s.box(oriented((22690, 46400), (22728, 46414), (22720, 46436), (22682, 46422)), 30, 36, 0xdfdfdb, 0xc3c4c0); shades = (0x57a04a,) * 8 + (0xe0a63c,) * 6
    for keep, h in ((station, 28.4), (lambda m, n: n[0] < -.85, 17.)):
        a, b, n = max(s.run(g, 200., keep), key=lambda r: np.hypot(*(r[1] - r[0]))); word(s, 'Causeway Point', (a + b) / 2, n, h, 3.4, shades, 1.)
