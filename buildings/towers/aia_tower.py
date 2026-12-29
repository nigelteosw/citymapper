"""AIA Tower, 1 Robinson Road, about 85 m, 1990s: brown-pink granite piers over a two-storey stone base, tall glass bays at the
corners and a stepped, gabled stone top."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _edges
from ..kit.tower import CURTAIN, DARK, GREY, PIERS, PUNCHED


@tower('w47345003', 302., 85., floors=21)
def aia_tower(s, p):
    stone, base, light, roof = 0x8f7b70, 0x7d6c62, 0xa89488, 0x6e625c
    g = clean(s.geom, .5)
    s.clad(g, -1, 15, base, 4, PUNCHED, DARK); s.band(g, 14.2, 15.8, .7, light, 20.); s.band(g, 8, 8.6, .25, light, 8.)
    body = clean(g.buffer(-.8, join_style='mitre')); s.clad(body, 15, 72, stone, 18, PIERS, GREY)
    s.band(body, 71.4, 73, .5, light, 20.)
    attic = clean(g.buffer(-2.2, join_style='mitre')); s.clad(attic, 72, 79, stone, 19, PUNCHED, DARK); s.band(attic, 78.4, 79.6, .4, light, 20.)
    for a, b in _edges(shapely.simplify(body, 1.)):
        t = b - a; L = np.hypot(*t); out = np.array([t[1], -t[0]]) / L
        if 5 < L < 14:                                                                   # glass bays on the cut corners
            q = [a + t * .15 - out, b - t * .15 - out, b - t * .15 + out * .5, a + t * .15 + out * .5]
            s.clad(shapely.Polygon(q), 15, 77, light, 19, CURTAIN, GREY, roof)
        elif L >= 14:                                                                    # a stepped gable over the middle of a face
            m = a + t / 2 - out * 1.5
            for half, h in ((6., 81.5), (3.8, 83.5), (1.8, 85.)):
                q = [m - t / L * half - out * 1.2, m + t / L * half - out * 1.2, m + t / L * half + out * 1.2, m - t / L * half + out * 1.2]
                s.box(shapely.Polygon(q), 79, h, stone, light, fine=20.)
    crown = clean(p['w325834251']); s.box(crown, 72, 81, stone); s.hip(crown, 81, 5., roof, 0., .6, .4)
