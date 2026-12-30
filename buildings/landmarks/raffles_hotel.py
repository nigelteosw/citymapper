"""Raffles Hotel."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _quad, _wall
from ..kit.site import Site

STONE, BASE, TRIM, TILE, GLASS, DARK = 0xf2eadb, 0xd9d2c4, 0xfaf5ea, 0xb65b3f, 0x3c535b, 0x2f3236


def _hotel(geom, z, seed=15):
    s = Site(geom, z, 126., seed, True); g = s.fit(.35); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 14.4, STONE, STONE)
    s.add(BASE, _wall(grow(.08), z, z + 2.8), 16.)
    for h0, h1, d in ((2.7, 3.2, .14), (8.55, 9.05, .16), (14.05, 15.1, .24)):
        s.add(TRIM, _wall(grow(d), z + h0, z + h1), 12.)
    s.parapet(g, 15.1, TRIM, H=.75)
    s.hip(g, 15.1, 2.5, TILE, over=.35, slope=.55, fascia=.3)
    # three tiers of white-framed arched windows, set back a little from the long wings
    gg = shapely.simplify(g, .45)
    s.windows(gg, 1.0, 4.15, 1.25, 5.4, GLASS, 'arch', trim=TRIM)
    s.windows(gg, 5.45, 8.55, 1.2, 5.7, GLASS, 'arch', trim=TRIM)
    # central pedimented porch and veranda on the front
    front = [e for e in _edges(g) if (lambda t: (t[1], -t[0]))((e[1] - e[0]) / np.hypot(*(e[1] - e[0]))) @ s.f > .72]
    a, b = max(front, key=lambda e: np.hypot(*(e[1] - e[0]))); L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]]); m = (a + b) / 2
    w = min(L * .55, 22.0); P = lambda u, v, h: (*(m + t * u + n * v), z + h)
    # upper pediment
    s.add(TRIM, [(P(-w / 2, 0, 14.6), P(w / 2, 0, 14.6), P(0, 0, 17.6))], 12.)
    s.add(TRIM, _quad(P(-w / 2, -.6, 14.6), P(w / 2, -.6, 14.6), P(w / 2, -.6, 15.3), P(-w / 2, -.6, 15.3)), 10.)
    # porch roof with shallow gable
    pr = shapely.Polygon([P(-w / 2 + 1.5, 0, 0)[:2], P(w / 2 - 1.5, 0, 0)[:2], P(w / 2 - 1.5, 3.8, 0)[:2], P(-w / 2 + 1.5, 3.8, 0)[:2]])
    s.add(TILE, _cap(pr, z + 5.7), 14.); s.add(TILE, [(P(-w / 2 + 1.5, 3.8, 5.7), P(w / 2 - 1.5, 3.8, 5.7), P(0, 1.9, 7.0))], 12.)
    s.add(TRIM, _wall(pr, z + 4.9, z + 5.5), 10.)
    for i in range(4):
        u = -w / 2 + 2.2 + (w - 4.4) * i / 3; q = m + t * u + n * 3.15
        s.add(TRIM, _lathe(q[0], q[1], [(.34, 0), (.26, .35), (.22, 4.5), (.42, 4.95)], z + .15, 6), 8.)
    return s


@landmark('r3413596', name='Raffles Hotel', high=17.8, year=1899, floors=3, solid=-1.0, judged=True)
def raffles_hotel(geom, z):
    """Great white colonial hotel: long three-storey wings around courtyards with arcaded rows of shuttered windows, a tiled roof and a central pediment and veranda."""
    s = _hotel(geom, z, 15)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]


@landmark('w254815862', name='Raffles Hotel', high=14.0, year=1899, floors=1, solid=-.8, judged=True)
def raffles_annex(geom, z):
    """Low white colonial pavilion beside the main hotel, with a steep terracotta hipped roof."""
    s = Site(geom, z, 126., 16); g = s.fit(.3); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 7.2, STONE, STONE)
    s.add(TRIM, _wall(grow(.12), z + 6.7, z + 7.3), 10.)
    s.hip(g, 7.25, 6.75, TILE, over=.7, slope=.62, fascia=.45)
    s.windows(g, 1.0, 5.2, 1.05, 2.65, GLASS, 'arch', trim=TRIM)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]
