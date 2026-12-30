"""National Museum of Singapore."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _quad, _wall
from ..kit.site import Site

STONE, BASE, TRIM, TILE, GLASS, DARK, SILVER = 0xf2eadb, 0xd9d2c4, 0xfaf5ea, 0xb65b3f, 0x3c535b, 0x2f3236, 0x9aa4aa


@landmark('w32342169', high=31.2, year=1887, floors=2, solid=-1.0, judged=True)
def national_museum(geom, z):
    """Long cream neoclassical museum with arched window arcades, balustraded parapet, central columned portico and a ribbed glass dome."""
    s = Site(geom, z, 230., 14, True); g = s.fit(.35); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 13.2, STONE, STONE)
    s.add(BASE, _wall(grow(.10), z, z + 3.0), 16.)
    for h0, h1, d in ((2.85, 3.35, .16), (12.75, 13.65, .24)):
        s.add(TRIM, _wall(grow(d), z + h0, z + h1), 12.)
    s.parapet(g, 13.55, TRIM, H=.8)
    s.hip(g, 13.65, 2.9, TILE, over=.45, slope=.55, fascia=.3)
    s.windows(g, 1.15, 4.35, 1.2, 4.9, GLASS, 'arch', trim=TRIM)
    s.windows(g, 5.35, 9.75, 1.2, 5.1, GLASS, 'arch', trim=TRIM)
    # columned central portico on the long Stamford Road front
    front = [e for e in _edges(g) if (lambda t: (t[1], -t[0]))((e[1] - e[0]) / np.hypot(*(e[1] - e[0]))) @ s.f > .55]
    a, b = min((e for e in front if np.hypot(*(e[1] - e[0])) > 18), key=lambda e: abs((((e[0] + e[1]) / 2 - s.c) @ s.r)))
    L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]]); m = (a + b) / 2
    w = min(L * .66, 21.0); P = lambda u, v, h: (*(m + t * u + n * v), z + h)
    for i in range(3):
        s.add(TRIM, _quad(P(-w / 2 - .8 - i * .2, .6 + i * .7, .16 * (i + 1)), P(w / 2 + .8 + i * .2, .6 + i * .7, .16 * (i + 1)), P(w / 2 + .8 + i * .2, 1.3 + i * .7, .16 * (i + 1)), P(-w / 2 - .8 - i * .2, 1.3 + i * .7, .16 * (i + 1))))
    for i in range(6):
        u = -w / 2 + .65 + (w - 1.3) * i / 5; q = m + t * u + n * 2.1
        s.add(TRIM, _lathe(q[0], q[1], [(.56, 0), (.49, .4), (.41, 10.6), (.63, 11.2), (.47, 11.45)], z + .5, 8), 8.)
    ent = shapely.Polygon([P(-w / 2 - .8, -.1, 0)[:2], P(w / 2 + .8, -.1, 0)[:2], P(w / 2 + .8, 3.0, 0)[:2], P(-w / 2 - .8, 3.0, 0)[:2]])
    s.add(TRIM, _wall(ent, z + 11.85, z + 13.0) + _cap(ent, z + 13.0), 10.)
    s.add(TRIM, _wall(ent, z + 13.0, z + 14.1), 10.)
    # rosy rotunda and ribbed pale dome, set behind the entrance
    dc = s.c + s.r * .6 - s.f * 31.9
    s.add(STONE, _lathe(dc[0], dc[1], [(10.6, 0), (10.6, 4.6)], z + 13.0, 16), 20.)
    s.add(TRIM, _lathe(dc[0], dc[1], [(10.95, 0), (11.05, .45), (10.75, .95), (10.45, 1.05)], z + 17.4, 16), 10.)
    for i in range(12):
        az = i * math.pi / 6; q = dc + s.r * 10.35 * math.cos(az) + s.f * 10.35 * math.sin(az)
        s.add(TRIM, _lathe(q[0], q[1], [(.48, 0), (.42, 4.7)], z + 13.4, 6), 6.)
    dome = [(9.95, 0), (9.75, 1.8), (9.2, 3.7), (8.1, 5.5), (6.6, 7.15), (4.7, 8.5), (2.5, 9.45), (0, 9.95)]
    s.add(SILVER, _lathe(dc[0], dc[1], dome, z + 18.35, 16), 20.)
    for i in range(16):
        az = i * math.pi / 8; pts = [(dc[0] + (r + .05) * math.cos(az), dc[1] + (r + .05) * math.sin(az), z + 18.35 + h) for r, h in dome[1:-1]]
        for p, q in zip(pts[:-1], pts[1:]): s.add(DARK, _beam(p, q, .16), 10.)
    s.add(TRIM, _lathe(dc[0], dc[1], [(2.1, 0), (2.1, .35), (1.6, .55), (1.35, 1.7), (1.7, 1.9), (1.6, 2.15), (0, 2.15)], z + 27.65, 10), 8.)
    s.add(DARK, _lathe(dc[0], dc[1], [(.1, 0), (.12, .5), (0, 1.35)], z + 29.8, 6), 6.)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]
