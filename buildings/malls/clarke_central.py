"""Clarke Quay Central."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import clean, grow


@mall('w1075237479', 45., 85.8, floors=25, year=2007)
def clarke_central(s, p):
    """A glass podium that ends in a round drum by the river, with a white lattice round its top and tall white columns, under towers of blue glass."""
    for o, h in (('w325903782', 85), ('w325903783', 85), ('w325903784', 40), ('w325903781', 24)): t = clean(p[o], .15); s.lit(t, 20, h, 0x5f8db5, h // 4, 0xb4b8ba); s.panels(t, 20.5, h - .3, 3., 4., (0x6796be, 0x5b88b0, 0x77a4c8, 0x527da4), .1, .75, .14); s.band(t, h - .6, h + .8, .1, 0xaebfca)
    g = clean(s.geom, .3); s.lit(grow(g, -1.6), 0, 20, 0x5f8684, 10, 0xcfd3c4); lat = lambda m, n: (m - s.c) @ np.array([.7, .7]) > 5; s.slab(g, 6.2, 0xe2e4e2, .7); s.slab(grow(g, .6), 21., 0xe2e4e2, .9, 0xd3d7c8); s.band(g, 11.6, 12.4, .1, 0xe2e4e2)
    s.panels(g, 12.6, 19.8, 1.7, 1.45, (0xe9ebe8, 0xdfe2df), .05, .72, .5, lat); s.panels(g, 6.6, 19.6, 2.8, 3.1, (0x7fa0a8, 0x8daeb5, 0x7294a0), -.6, .85, .14, lambda m, n: not lat(m, n)); s.cols(g, 0, 20, 9., .6, 0xeceeec, -.5, lat)
