"""Tampines Mall."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _lathe, _quad


@mall('w166194030', 120., 38., floors=0, year=1995)
def tampines_mall(s, p):
    """A curved glass front in five bands between folded grey metal ledges, thin upright fins along the sides, and white boxes for the cinema and car park."""
    g = clean(s.geom, .3); metal = (0xa6abae, 0x8e9497, 0xbcc0c2, 0x767c80); front = lambda m, n: m[0] > 40418 and m[1] < 37215; s.lit(grow(g, -1.4), 0, 27, 0x3f8088, 5, 0xb9bcba); s.cols(g, 0, 5, 7., .6, 0x9ba0a2, .4, front)
    for h in (4.6, 9.8, 15, 20.2, 25.4):                                                  # each ledge is a row of folded plates
        H = 3.4 if h > 25 else 1.7; s.band(g, h, h + H, -.3, 0x9ba0a3, 26.)
        for a, b, n in s.run(g, 2.8, front): u, v = s.rng.uniform(.15, 1.1, 2); s.add(int(s.rng.choice(metal)), _quad((*(a + n * .2), s.z + h), (*(b + n * .2), s.z + h), (*(b + n * v), s.z + h + H), (*(a + n * u), s.z + h + H)), 18.)
    s.box(grow(g, -.9), 27, 28.8, 0x9ba0a3, 0xb9bcba); side = lambda m, n: not front(m, n)
    for a, b, n in s.run(g, 2.4, side): o = s.rng.uniform(.5, 1.3); c = (a + b) / 2 + n * o; s.add(int(s.rng.choice((0xb0b5b8, 0xa5aaad, 0xbdc2c4))), _quad((*a, s.z + 4.8), (*c, s.z + 4.8), (*c, s.z + 28.6), (*a, s.z + 28.6)) + _quad((*c, s.z + 4.8), (*b, s.z + 4.8), (*b, s.z + 28.6), (*c, s.z + 28.6)), 20.)
    for k, h in (('w320763916', 38), ('w320763917', 34)): q = clean(p[k], .2); s.box(q, 28, h, 0xe6e7e4, 0xc9cbc8); s.panels(q, 28.4, h - .4, 5., 2.6, (0xe6e7e4, 0xdcddda, 0xefefec), .08, 1., .1); s.band(q, h - .2, h + .7, .2, 0xd4d6d3)
    a, b, n = max((r for r in s.run(g, 200., lambda m, n: n[0] > .5 and m[1] > 37200)), key=lambda r: np.hypot(*(r[1] - r[0]))); t = (b - a) / np.hypot(*(b - a)); L = np.hypot(*(b - a)); f = lambda u, v, h: (*(a + t * u + n * v), s.z + h)
    s.add(0x9fc4c4, _quad(f(2, .5, 11), f(L - 2, .5, 11), f(L - 2, 8, 13), f(2, 8, 13)) + _quad(f(2, 8, 12.9), f(L - 2, 8, 12.9), f(L - 2, .5, 10.9), f(2, .5, 10.9)), 16.)               # the canopy and its lattice
    k = max(2, round(L / 7)); W = (L - 4) / k; [s.add(0x5b6063, _beam(f(2 + W * i, .5, 11.1), f(2 + W * (i + 1), 8, 13.1), .5) + _beam(f(2 + W * (i + 1), .5, 11.1), f(2 + W * i, 8, 13.1), .5), 12.) for i in range(k)]; [s.add(0x9ba0a2, _lathe(*f(2 + W * i, 7, 0)[:2], [(.5, 0), (.5, 12.8)], s.z, 8), 12.) for i in range(0, k + 1, 2)]
