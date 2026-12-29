"""One George Street, 153 m, 2004: a grey-green glass slab ruled with close sunshades, a shallower glass box on top, and great square
holes cut in it where gardens stand between tall round columns."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import bush, clean
from ..kit.tower import CURTAIN, GREY, LEDGE


@tower('w47300930', 121., 153., floors=23, year=2004)
def one_george_street(s, p):
    metal, frame, leaf = 0x929a99, 0xc2c5c2, (0x55703f, 0x47602f)
    o = np.array(p['w325793736'].centroid.coords[0])
    R = lambda u0, u1, v0, v1: shapely.Polygon([o + s.r * u + s.f * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    low = clean(p['w699176990']); s.clad(low, -1, 26.8, metal, 6, LEDGE, GREY); s.band(low, 26.2, 27.4, .3, frame)
    body = clean(p['w325793736']); holes = ((R(17, 33, -20, -3.5), 80, 97), (R(-41, -22, -17, 17), 26.8, 49))      # a face hole and an end hole
    for h0, h1 in ((26.8, 49), (49, 80), (80, 97), (97, 121)):
        q = body
        for hole, a, b in holes:
            if a <= h0 and h1 <= b: q = shapely.difference(q, hole)
        for part in shapely.get_parts(q):
            if part.area > 20: s.clad(clean(part), h0, h1, metal, round(h1 / 4.6), LEDGE, GREY)
    for u, v, a, b in ((21, -18.5, 80, 97), (28, -18.5, 80, 97), (-37, -13, 26.8, 49), (-37, 0, 26.8, 49), (-37, 13, 26.8, 49)):
        c = o + s.r * u + s.f * v; s.lathe(c, [(.9, 0), (.9, b - a)], a, frame, 8)
    for u, v, h in ((20, -16, 80), (25, -15, 80), (30, -16, 80), (-33, -8, 26.8), (-31, 6, 26.8), (-28, -2, 26.8)):
        c = o + s.r * u + s.f * v; s.add(leaf[int(s.rng.integers(2))], bush(c[0], c[1], s.z + h, 2.6, 6., 7))
    top = clean(p['w406896271']); s.clad(top, 121, 149, 0x747d7e, 33, CURTAIN, GREY); s.screen(top, 149, 153, frame, 5., .4, 1)
    for u in (-30, -6, 24):
        c = o + s.r * u + s.f * -21; s.add(leaf[0], bush(c[0], c[1], s.z + 121, 1.8, 4., 6), 12.)
