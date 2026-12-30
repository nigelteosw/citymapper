"""The Arts House (Old Parliament House)."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _quad, _wall
from ..kit.site import Site

STONE, BASE, TRIM, TILE, GLASS, DARK = 0xf2eadb, 0xd9d2c4, 0xfaf5ea, 0xb65b3f, 0x3c535b, 0x2f3236


@landmark('w243427705', high=19.9, year=1827, floors=2, solid=-.6, judged=True)
def arts_house(geom, z):
    """Two-storey cream neoclassical house: white rusticated arcade, six-column Ionic portico and pediment, balustrade, tiled roof and a square rear tower."""
    s = Site(geom, z, 37., 13, True); g = s.fit(.25); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 11.2, STONE, STONE)
    s.box(grow(.10), 0, 5.1, TRIM, TRIM, 14.)
    for h0, h1, d in ((4.9, 5.5, .17), (11.0, 12.0, .20)):
        s.add(TRIM, _wall(grow(d), z + h0, z + h1), 12.)
    s.parapet(g, 11.9, TRIM, H=.85)
    s.hip(g, 12.1, 2.6, TILE, over=.55, slope=.58, fascia=.4)
    s.windows(g, 1.15, 4.5, 1.1, 2.5, GLASS, 'arch', trim=TRIM)
    s.windows(g, 5.8, 10.2, 1.15, 2.6, GLASS, 'arch', trim=TRIM)
    # main portico on the long front
    edges = [e for e in _edges(g) if (lambda t: (t[1], -t[0]))((e[1] - e[0]) / np.hypot(*(e[1] - e[0]))) @ s.f > .55]
    a, b = max(edges, key=lambda e: np.hypot(*(e[1] - e[0]))); L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]]); m = (a + b) / 2
    w = min(L * .78, 18.0); P = lambda u, v, h: (*(m + t * u + n * v), z + h)
    # porch steps and platform
    for i in range(3):
        d0, d1 = 3.0 + (2 - i) * .75, 3.1 + (2 - i) * .75
        s.add(TRIM, _quad(P(-w / 2 - 1.0 - i * .25, d0, .18 * (i + 1)), P(w / 2 + 1.0 + i * .25, d0, .18 * (i + 1)), P(w / 2 + 1.0 + i * .25, d1, .18 * (i + 1)), P(-w / 2 - 1.0 - i * .25, d1, .18 * (i + 1))))
    plat = shapely.Polygon([P(-w / 2 - .8, 0, 0)[:2], P(w / 2 + .8, 0, 0)[:2], P(w / 2 + .8, 3.0, 0)[:2], P(-w / 2 - .8, 3.0, 0)[:2]])
    s.add(TRIM, _cap(plat, z + .54))
    cols = 6
    for i in range(cols):
        u = -w / 2 + .7 + (w - 1.4) * i / (cols - 1); q = m + t * u + n * 2.45
        s.add(TRIM, _lathe(q[0], q[1], [(.56, 0), (.50, .45), (.42, 8.2), (.64, 8.85), (.48, 9.1)], z + .55, 8), 8.)
    # entablature and triangular pediment
    ent = shapely.Polygon([P(-w / 2 - .8, -.1, 0)[:2], P(w / 2 + .8, -.1, 0)[:2], P(w / 2 + .8, 3.4, 0)[:2], P(-w / 2 - .8, 3.4, 0)[:2]])
    s.add(TRIM, _wall(ent, z + 9.5, z + 11.2) + _cap(ent, z + 11.2), 10.)
    s.add(TRIM, [(P(-w / 2 - .8, 3.4, 11.2), P(w / 2 + .8, 3.4, 11.2), P(0, 3.4, 14.5))], 10.)
    s.add(TRIM, [(P(w / 2 + .8, -.1, 11.2), P(-w / 2 - .8, -.1, 11.2), P(0, -.1, 14.5))], 10.)
    # square tower behind the roof
    c = s.at(0, -.35); q = lambda x, y: c + s.r * x + s.f * y
    tw = shapely.Polygon([q(4.4, 4.4), q(-4.4, 4.4), q(-4.4, -4.4), q(4.4, -4.4)])
    s.box(tw, 11.4, 18.0, TRIM, TRIM)
    s.box(shapely.buffer(tw, .25, join_style='mitre'), 17.8, 18.4, TRIM, TRIM, 12.)
    s.parapet(tw, 18.4, TRIM, H=.7)
    s.windows(tw, 14.6, 17.3, .85, 1.5, DARK, 'arch', skip=.5)
    s.add(TRIM, _lathe(c[0], c[1], [(1.1, 0), (1.0, .55), (.55, 1.0), (.16, 1.35), (0, 1.45)], z + 18.4, 8), 8.)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]
