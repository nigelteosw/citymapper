"""Clifford Pier, 1933: a long shed over the water under a red tiled pitched roof, entered through a stepped grey Art Deco front.
At night warm light shows through the arched openings along the sides."""
import numpy as np
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.tower import DARK


@tower('w99348745', 270., 13., floors=2, year=1933)
def clifford_pier(s, p):
    white, stone, tile, pier = 0xd5d3c9, 0xa7a49a, 0xa9503f, 0x6c655b
    g = clean(s.geom); s.box(g, -1, 1., pier); s.rail(g, 1., white, 1., .4)
    hall = clean(p['w407926383']); s.box(hall, 1, 7, white); s.windows(hall, 1.2, 6., 3.2, 1.6, 0x39444c, 'arch')
    # the roof runs along the pier, from the front on the street to the gable over the bay
    x0, y0, x1, y1 = hall.bounds; m = (y0 + y1) / 2; W = (y1 - y0) / 2 + 1.2; q = np.array(hall.minimum_rotated_rectangle.exterior.coords)[:4]
    e = max((q[1] - q[0], q[2] - q[1]), key=lambda v: np.hypot(*v)); e = e / np.hypot(*e); e = e if e[0] > 0 else -e; n = np.array([-e[1], e[0]]); c = np.array(hall.centroid.coords[0])
    L = max((q - c) @ e) + .8; W = max((q - c) @ n) + 1.2; P = lambda a, b, h: (*(c + e * a + n * b), s.z + h)
    for v in (-1, 1): s.add(tile, [(P(-L, v * W, 6.8), P(L, v * W, 6.8), P(L, 0, 11.6)), (P(-L, v * W, 6.8), P(L, 0, 11.6), P(-L, 0, 11.6))])
    s.add(white, [(P(a, -W, 6.8), P(a, W, 6.8), P(a, 0, 11.6)) for a in (-L + .5, L - .5)])
    for half, h in ((11., 8.), (8., 10.5), (4.5, 13.)):                                  # the stepped front, at the street end
        front = [c + e * (-L + a) + n * b for a, b in ((-1.6, -half), (.6, -half), (.6, half), (-1.6, half))]
        s.box(s.geom.__class__(front), -1, h, stone, fine=30.)
    s.add(DARK, s._opening(lambda u, h: P(-L - 1.75, u, h), 5., 1., 8., 'arch'), 8.)
