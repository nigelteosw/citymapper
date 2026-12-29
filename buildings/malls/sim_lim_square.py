"""Sim Lim Square."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _edges, _quad


@mall('w30527021', 222., 30., floors=0, year=0)
def sim_lim_square(s, p):
    """Four floors of dark blue glass that step out as they rise, held between pale concrete corner towers with red signs."""
    g = clean(s.geom, .3); conc, blue = 0xcdc6b8, 0x2f4a68; s.lit(grow(g, -5), 0, 9, 0x6b6861, 7, 0xaaa69c); s.cols(g, 0, 9, 9., .8, conc, 4.)
    for i, h in enumerate((8, 13, 18, 23)): k = grow(g, -3.6 + i * 1.1); s.lit(k, h, h + 5, blue, 7, 0xaaa69c); s.panels(k, h + .9, h + 4.9, 2.6, 4., (0x35557a, 0x2c4766, 0x3f6188, 0x27405d), .08, 1., .1); s.band(k, h, h + .9, .25, 0x8e9396)
    s.box(grow(g, -.1), 28, 30, conc, 0xaaa69c)
    for c in shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]:
        m = np.array(g.centroid.coords[0]); d = (c - m) / np.hypot(*(c - m)); t = np.array([-d[1], d[0]]); q = lambda u, v: c + t * u + d * v; k = shapely.geometry.polygon.orient(shapely.Polygon([q(0, .4), q(8, -7.6), q(4.6, -11), q(-4.6, -11), q(-8, -7.6)])); s.box(k, 0, 34, conc, 0xb9b3a7)
        for u, v, e in ((3.4, -2.9, 1), (-3.4, -2.9, -1)): n = (d + t * e) / 2 ** .5; f = (t - d * e) / 2 ** .5; b = q(u, v) + n * .25; s.add(0xb8332c, _quad(*[(*(b + f * x * 1.1 * e), s.z + h) for x, h in ((-1, 13), (1, 13), (1, 27), (-1, 27))]) if e < 0 else _quad(*[(*(b + f * x * 1.1), s.z + h) for x, h in ((1, 13), (-1, 13), (-1, 27), (1, 27))])); s.add(0xb8332c, _quad(*[(*(b + f * x * 1.1 * e), s.z + h) for x, h in ((1, 13), (-1, 13), (-1, 27), (1, 27))]))
    r = max(_edges(g), key=lambda q: ((q[0] + q[1]) / 2 - s.c) @ s.f); a, b = r; t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2
    for i in range(-6, 7): s.add(0xc23a30, _beam((*(m + t * i * 1.9), s.z + 30), (*(m + t * i * 1.9), s.z + 32.2), .9))
