"""Parkway Parade."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import clean, grow, oriented, word
from ..kit.shapes import _beam, _cap, _edges, _quad, _solid


@mall('w44121572', 325., 86., floors=0, year=0)
def parkway_parade(s, p):
    """A pale stone office tower with cut corners and dark ribbon windows, a tall wall of green glass over the entrance, and a blind stone box beside it."""
    g = clean(p['w561552045'], .3); stone = (0xcfc8c0, 0xc6bfb7, 0xd8d2ca); s.lit(grow(g, -1.2), 0, 6, 0x5a6064, 6, 0xbdbab4); s.box(grow(g, -.2), 5.4, 26, 0xcac3bb, 0xbdbab4); s.panels(g, 5.4, 26, 4.4, 1.9, stone, .06, 1., .08, fine=14.); s.band(g, 25.6, 27, .3, 0xd8d2ca); s.slab(grow(g, 2.2), 5.4, 0xb4b1ac, .5)
    for h in (12, 17, 22): s.panels(g, h, h + 1.3, 5., 1.3, (0x4a4f52,), .14, 1., .8, lambda m, n: n @ s.f < .3, fine=12.)
    t = clean(p['w561552049'], 1.); s.lit(t, 0, 84, 0x43494d, 6, 0xbdbab4)
    for h in np.arange(5, 84, 4.): s.band(t, h, h + 1.9, .35, 0xd2cac2, 34.)
    s.band(t, 81, 86, .4, 0xd2cac2, 40.)
    for a, b in _edges(t):                                                                  # solid corners
        L = np.hypot(*(b - a)); d = (b - a) / L; n = np.array([d[1], -d[0]]); w = min(2.4, L / 4)
        for q, r in ((a, a + d * w), (b - d * w, b)): s.add(0xd2cac2, _quad((*(q + n * .4), s.z + 5), (*(r + n * .4), s.z + 5), (*(r + n * .4), s.z + 86), (*(q + n * .4), s.z + 86)), 40.)
    a, b = np.array([35969., 31611.]), np.array([35905., 31567.]); d = (b - a) / np.hypot(*(b - a)); n = np.array([d[1], -d[0]]); a, b = a + d * 1., a + d * 42; f = lambda q, v, h: (*(q + n * v), s.z + h); s.add(0x2f8a76, _quad(f(a, 1.2, 7), f(b, 1.2, 7), f(b, 1.2, 25.4), f(a, 1.2, 25.4)), 30.)
    for i in range(15): q = a + (b - a) * i / 14; s.add(0x8fbfb2, _beam(f(q, 1.3, 7), f(q, 1.3, 25.4), .22), 9.)
    for h in np.linspace(7, 25.4, 8): s.add(0x8fbfb2, _beam(f(a, 1.3, h), f(b, 1.3, h), .22), 9.)
    s.add(0x9da3a5, _solid(oriented(a + n * .2, b + n * .2, b + n * 7, a + n * 7), s.z + 5.6, s.z + 6.6) + _cap(oriented(a + n * .2, b + n * .2, b + n * 7, a + n * 7), s.z + 5.6), 20.); word(s, 'Parkway Parade', a + d * 57, n, 18, 1.9, 0x37618f, .6)
    a, b, n = max(s.run(t, 200., lambda m, n: n[1] > .5), key=lambda r: np.hypot(*(r[1] - r[0]))); word(s, 'PP', (a + b) / 2, n, 81.6, 3.8, (0x57a04a, 0x3b6fb0), .8)
    south = max(s.run(g, 200., lambda m, n: n[1] < -.8), key=lambda r: np.hypot(*(r[1] - r[0]))); word(s, 'PARKWAY PARADE', (south[0] + south[1]) / 2, south[2], 20, 3.4, 0x4468b4, .7)
