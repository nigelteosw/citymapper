"""Asian Civilisations Museum (Empress Place)."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _quad, _wall
from ..kit.site import Site

STONE, BASE, TRIM, TILE, GLASS, DARK = 0xf2eadb, 0xd9d2c4, 0xfaf5ea, 0xb65b3f, 0x3c535b, 0x2f3236


@landmark('w46595390', high=15., year=1865, floors=3, solid=-1.0)
def asian_civilisations_museum(geom, z):
    """Cream neoclassical riverfront museum with a rusticated base, rows of arched and square windows, terracotta roofs and a pedimented porch."""
    s = Site(geom, z, 225., 12, True); g = s.fit(.35); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 11.6, STONE, STONE)
    s.add(BASE, _wall(grow(.10), z, z + 3.2), 16.)
    for h0, h1, d in ((3.05, 3.55, .16), (11.15, 12.0, .22)):
        s.add(TRIM, _wall(grow(d), z + h0, z + h1), 12.)
    s.hip(shapely.simplify(g, 1.0), 11.9, 3.5, TILE, over=.6, slope=.58, fascia=.42)
    # long rows of windows: arched on the ground floor, square above
    s.windows(g, 1.1, 4.3, 1.15, 2.7, GLASS, 'arch', trim=TRIM)
    s.windows(g, 5.2, 8.1, 1.1, 2.9, GLASS, 'square', trim=TRIM)
    s.windows(g, 8.8, 11.0, 1.05, 3.1, GLASS, 'square', trim=TRIM)
    # central pedimented riverfront porch
    best = max((e for e in _edges(g) if (lambda t: (t[1], -t[0]))((e[1] - e[0]) / np.hypot(*(e[1] - e[0]))) @ s.f > .55), key=lambda e: np.hypot(*(e[1] - e[0])))
    a, b = best; L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]]); m = (a + b) / 2
    if L > 12:
        w = min(L * .46, 15.0); p0 = m - t * w / 2; p1 = m + t * w / 2
        P = lambda u, v, h: (*(m + t * u + n * v), z + h)
        # broad steps and a shallow porch slab
        s.add(TRIM, _quad(P(-w / 2 - 1.0, 0, .45), P(w / 2 + 1.0, 0, .45), P(w / 2 + 1.0, 3.1, .45), P(-w / 2 - 1.0, 3.1, .45)))
        s.add(TRIM, _quad(P(-w / 2 - 1.0, 3.1, .45), P(w / 2 + 1.0, 3.1, .45), P(w / 2 + 1.0, 3.1, .05), P(-w / 2 - 1.0, 3.1, .05)))
        cols = 6
        for i in range(cols):
            u = -w / 2 + .65 + (w - 1.3) * i / (cols - 1); q = m + t * u + n * 2.55
            s.add(TRIM, _lathe(q[0], q[1], [(.52, 0), (.48, .35), (.40, 8.8), (.60, 9.35), (.45, 9.55)], z + 1.1, 8), 8.)
        # entablature and pediment
        box = lambda u0, u1, v0, v1, h0, h1: s.add(TRIM, _wall(shapely.Polygon([P(u0, v0, 0)[:2], P(u1, v0, 0)[:2], P(u1, v1, 0)[:2], P(u0, v1, 0)[:2]]), z + h0, z + h1) + _cap(shapely.Polygon([P(u0, v0, 0)[:2], P(u1, v0, 0)[:2], P(u1, v1, 0)[:2], P(u0, v1, 0)[:2]]), z + h1), 10.)
        box(-w / 2 - .8, w / 2 + .8, 0, 3.35, 10.6, 11.8)
        pa, pb, pc = P(-w / 2 - .8, 3.35, 11.8), P(w / 2 + .8, 3.35, 11.8), P(0, 3.35, 14.2)
        s.add(STONE, [(pa, pb, pc)], 12.)
        s.add(TRIM, _beam(P(0, 3.35, 14.25), P(0, 3.35, 15.0), .35), 8.)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]
