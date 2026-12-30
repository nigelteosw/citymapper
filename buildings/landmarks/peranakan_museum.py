"""Peranakan Museum (Old Tao Nan School)."""
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _edges, _lathe
from ..kit.site import Site

MINT, WHITE, BASE, TILE, GLASS, DARK = 0x9bb9ad, 0xfaf5ea, 0xd9d2c4, 0xb65b3f, 0x3c535b, 0x2f3236


@landmark('w127348526', high=19.7, year=1912, floors=3, solid=-.5)
def peranakan_museum(geom, z):
    """Old Tao Nan School: three storeys of pale mint stucco with white arches, pilasters, cornice and a terracotta hipped roof."""
    s = Site(geom, z, 210., 11); g = s.fit(.3)
    s.box(g, 0, 14.4, MINT, MINT)
    s.box(shapely.buffer(g, .12, join_style='mitre'), 0, 2.1, BASE, BASE, 14.)
    s.box(shapely.buffer(g, .16, join_style='mitre'), 14.05, 14.9, WHITE, WHITE, 12.)
    s.parapet(g, 14.6, WHITE, H=.85)
    s.hip(g, 14.7, 4.1, TILE, over=.55, slope=.58, fascia=.42)
    # rows of white-framed arched windows on every face
    for h0, h1 in ((2.0, 4.9), (5.9, 9.1), (10.0, 13.2)):
        s.windows(g, h0, h1, 1.15, 2.35, GLASS, 'arch', trim=WHITE)
    # slim white pilasters dividing the bays, and small gablets over the cornice
    for a, b in _edges(g):
        L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]])
        if L < 4: continue
        for k in range(max(1, round(L / 4.7)) + 1):
            p = a + (b - a) * k / max(1, round(L / 4.7)) + n * .12
            s.add(WHITE, _beam((*p, z + 2.2), (*p, z + 14.0), .28), 10.)
    c = s.at(0, 1.0)
    s.add(WHITE, _lathe(c[0], c[1], [(1.4, 0), (1.4, .9), (.85, 1.25), (.65, 2.0), (.18, 2.3), (0, 2.35)], z + 17.3, 8), 8.)
    for x, y in ((-.85, 1.0), (.85, 1.0), (0, -.8), (0, 1.0)):
        q = s.at(x, y); s.add(WHITE, _lathe(q[0], q[1], [(.24, 0), (.24, .8), (.14, 1.15), (0, 1.55)], z + 17.5, 6), 6.)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]
