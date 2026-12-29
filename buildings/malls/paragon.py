"""Paragon."""
import math
import numpy as np
import shapely
import shapely.affinity
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _cap, _quad


@mall('w172518496', 208., 31., floors=0, year=1998)
def paragon(s, p):
    """Dark faceted metal behind glass shop boxes that stand out in different colours, and a round glass entrance under a broad curved canopy on leaning columns."""
    g = clean(s.geom, .3); road = lambda m, n: n @ s.f > .6; q = shapely.get_coordinates(shapely.shortest_line(shapely.Point(28232., 31725.), g))[1]; hall = shapely.Point(q - s.f * 6).buffer(17, quad_segs=8)
    s.lit(grow(g, -.2), 0, 24, 0x6b7178, 8, 0xb6b4ac); s.panels(g, 6, 24, 3., 3., (0x5d6269, 0x72777e, 0x656a72, 0x7d8289), .16, 1., .1, tri=True); s.slab(grow(g, 1.4), 5.8, 0xa58f74, .8); s.lit(clean(shapely.difference(grow(g, -7), hall.buffer(9))), 24, 31, 0x5f7f9b, 8, 0xb9b8b2)
    away = lambda m: not hall.buffer(5).contains(shapely.Point(m)); runs = [r for r in s.run(g, 13., lambda m, n: road(m, n) and away(m)) if np.hypot(*(r[1] - r[0])) > 8]
    for i, (a, b, n) in enumerate(runs):                                               # the shop boxes
        t = (b - a) / np.hypot(*(b - a)); c, d = a + t * .9, b - t * .9; k = 2.2 + 1.2 * (i % 2); hi = (21.5, 19, 22.8, 20.2)[i % 4]; col = (0xe6d8b4, 0xb98f5e, 0x35506e, 0xd9dcdc, 0x7a5a3c, 0x3b3d42)[i % 6]; box = clean(shapely.Polygon([d, c, c + n * k, d + n * k]), .01)
        s.box(box, 6, hi, col); s.panels(box, 6.3, hi - .3, 2.6, 3.4, [col, *(int(sum(min(255, max(0, (col >> v & 255) + e)) << v for v in (0, 8, 16))) for e in (-14, 16))], .1, .85, .14); m = (c + d) / 2 + n * (k + .16); w = 3.; s.add(0x51636f, _quad(*[(*(m + t * u), s.z + h) for u, h in ((-w, 8), (w, 8), (w, 13), (-w, 13))]))
    drum = clean(shapely.intersection(hall, shapely.buffer(g, 9)), .05); s.lit(drum, 0, 21, 0x86a0a8, 8); roof = shapely.affinity.rotate(shapely.affinity.scale(shapely.Point(q - s.f * 1.5).buffer(1, quad_segs=9), 25, 15), math.degrees(math.atan2(s.r[1], s.r[0])))
    s.panels(drum, 6, 20.6, 2.4, 2.9, (0x93adb5, 0x86a1aa, 0xa3bbc2), .1, .8); s.slab(roof, 23.4, 0xd9cfbe, .7, 0xc9c8c2); s.add(0xe3d9c6, _cap(shapely.affinity.scale(roof, .8, .8), s.z + 22.2) + [x for a, b, c, d in zip(*(lambda A, B: (A[:-1], A[1:], B[1:], B[:-1]))(shapely.get_coordinates(shapely.affinity.scale(roof, .8, .8)), shapely.get_coordinates(roof))) for x in _quad((*a, s.z + 22.2), (*b, s.z + 22.2), (*c, s.z + 22.8), (*d, s.z + 22.8))])
    for u in (-17, -9, 9, 17): b = q + s.r * u + s.f * (9.5 - abs(u) * .12); s.add(0xb9bcbd, _beam((*b, s.z), (*(b - s.f * 1.5 - s.r * u * .12), s.z + 22.4), .7))
