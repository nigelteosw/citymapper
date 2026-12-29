"""313@Somerset."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _quad


@mall('w52236347', 18., 48., floors=0, year=2009)
def somerset_313(s, p):
    """Pale patterned glass panels over a dark frame, a dark metal side wall, and a front that rises to a point at the corner."""
    g = clean(p['w1344795078'], .2); road = lambda m, n: n @ s.f > .55; s.lit(grow(g, -.6), 0, 40, 0x6f7c84, 9, 0xa9acad); s.panels(g, 8, 40, 3., 3.6, (0xc3cbcf, 0xd0d7da, 0xb2bcc1, 0xdde2e3), .1, .86, .22, road); s.panels(g, 6, 40, 5., 4., (0x62676b, 0x6a6f73, 0x5b6064), .1, 1., .1, lambda m, n: not road(m, n)); s.cols(g, 0, 8, 8., .55, 0xd5d8d9, .3, road)
    r = [(a, b, n) for a, b, n in s.run(g, 4., road)]; L = sum(np.hypot(*(b - a)) for a, b, _ in r); u = 0.; x = lambda q: ((q - s.c) @ s.r + s.A) / (2 * s.A); rise = lambda q: 40 + 8 * max(0., 1 - x(q) * 1.5) ** 1.3
    for a, b, n in r: s.add(0xb9c2c6, _quad((*a, s.z + 39.8), (*b, s.z + 39.8), (*b, s.z + rise(b)), (*a, s.z + rise(a)))); s.add(0x62676b, _quad((*(b - n * .5), s.z + 39.8), (*(a - n * .5), s.z + 39.8), (*(a - n * .5), s.z + rise(a)), (*(b - n * .5), s.z + rise(b))))
    for o in ('w256974411', 'w1344795079'): h = {'w256974411': 8, 'w1344795079': 20}[o]; s.lit(clean(p[o]), 0, h, 0x7e888d, 9)
