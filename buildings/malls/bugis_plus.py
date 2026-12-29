"""Bugis Plus."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _lathe

GREEN = 0x7fa25a
WHITE = 0xecebe7

def smooth(g, r): return clean(shapely.buffer(shapely.buffer(shapely.buffer(g, -r), 2 * r), -r), .12)


@mall('w48031573', 132., 38., floors=0, year=2009)
def bugis_plus(s, p):
    """Two halves: a box striped in reds behind, and in front a stack of curving tiers studded all over with white crystal hexagons, with planted terraces."""
    rear = shapely.intersection(s.geom, s.rect(-.35, 1.2, -1.2, -.12)); rear = clean(rear); s.box(grow(rear, -.3), 0, 38, 0x6d332d, 0xa9a69f); s.panels(rear, 5, 38, 1.7, 8.2, (0x8e3a30, 0xa34a3a, 0x73302b, 0xb55d45, 0x5f4642, 0x85503f), 0., 1., .1)
    rest = clean(shapely.difference(s.geom, s.rect(-.35, 1.2, -1.2, -.12))); full = smooth(rest, 6); left = smooth(shapely.intersection(s.geom, s.rect(-1.2, -.3, -1.2, 1.2)), 6)
    s.lit(grow(full, -3.2), 0, 6, 0x6b6f72, 9, 0x8b8e8d); s.cols(full, 0, 6, 8., .45, 0xd9dbda, 1.6)
    def tier(g, h0, h1):
        s.lit(grow(g, -.5), h0, h1, 0x555b5e, 9, GREEN); s.band(g, h1 - .3, h1 + 1., .5, WHITE, 40.); s.band(g, h0 - .2, h0 + .5, .4, WHITE, 40.); dx, dy = 2.5, 2.16; n = int((h1 - h0 - .8) / dy)
        for r in range(n):
            y = h0 + 1.6 + r * dy; k = 0
            for a, b, o in s.run(g, dx):
                k += 1; t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2 + (b - a) * (.25 if r % 2 else -.25)
                if s.rng.random() < .1: continue
                q = [(*(m + t * 1.12 * math.cos(v) + o * .15), s.z + y + 1.12 * math.sin(v)) for v in np.arange(6) * math.pi / 3 + math.pi / 6]; top = (*(m + o * .6), s.z + y); s.add(0xe9ebea if s.rng.random() < .6 else 0xd3d8d9, [(q[i], q[(i + 1) % 6], top) for i in range(6)], 9.)
    tier(full, 6, 16); mid = smooth(shapely.intersection(full, s.rect(-.62, 1.2, -1.2, .86)), 5); tier(mid, 16, 24)
    tier(smooth(shapely.intersection(full, s.rect(-.55, .12, -1.2, .8)), 5), 24, 34); tier(smooth(shapely.intersection(full, s.rect(.42, 1.2, -1.2, .7)), 5), 24, 30)
    for g, h in ((mid, 24.6), (full, 16.6)):                                              # planting along the terraces
        for a, b, o in s.run(grow(g, -1.6), 2.6):
            if s.rng.random() < .7: r = s.rng.uniform(.9, 1.7); s.add(int(s.rng.choice((0x5f8a43, 0x6f9a4c, 0x527a3c))), _lathe(*a, [(r * .5, 0), (r, r * .6), (r * .6, r * 1.2), (0, r * 1.5)], s.z + h, 6), 12.)
