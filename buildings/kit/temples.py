import math
import numpy as np
import shapely
from .site import FIGURES, Site, WHITE

RIDGE = 0x8fa88c
RED = 0xa8433a

PASTEL = FIGURES


def wing(s, x, y, w, d, front, dx=0., dy=0.):
    """One building of the complex: w wide and d deep, centred on a map position and facing a bearing. dx and dy shift it to its right and to its front."""
    a = math.radians(front); f = np.array([math.sin(a), math.cos(a)]); r = np.array([-f[1], f[0]]); c = np.array([x, y]) + r * dx + f * dy
    t = Site(shapely.Polygon([c + r * u * w / 2 + f * v * d / 2 for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]), s.z, float(front), 1, True); t.part, t.walls, t.solid = s.part, s.walls, s.solid; return t


def roofed(s, x, y, w, d, front, h, tile, wall, rise=None, tip=.8, ridge=RIDGE, post=RED, dragons=False, win=True, **k):
    """A plain hall with a hollow tiled roof whose ridge runs across its front."""
    t = wing(s, x, y, w, d, front, **k); t.box(t.geom, -1.5, h, wall)
    if win: [t.windows(t.geom, q + .9, q + 2.9, 1.7, 1.7, 0x5a5550, 'square', trim=post) for q in np.arange(0, h - 2.9, 3.6)]
    t.swallow(0, 0, w, d, h, rise or min(d * .3, 5.), tile, ridge, wall, tip, dragons, over=1.1); return t


def gateway(s, x, y, front, tile, post, w=14., h=6.4, plaque=0x3a4a48, wall=WHITE):
    """A temple archway of three bays, the middle one taller."""
    t = wing(s, x, y, w, 1.6, front); k = w / 14
    for u, q in ((-6.4, h * .68), (-2.9, h), (2.9, h), (6.4, h * .68)): t.box(t.square(0, 0, .9, .9, dx=u * k), -1.5, q, post)
    t.box(t.square(0, 0, 5.8 * k, .7), h - 2.1, h, wall); [t.face(0, 0, 0, h - 1.7, h - .6, 4. * k, plaque, 'square', .4, back=b) for b in (False, True)]; t.swallow(0, 0, 7. * k, 2.4, h, 1.5, tile, RIDGE, post, .8, True)
    for u in (-4.65, 4.65): t.box(t.square(0, 0, 3.5 * k, .6, dx=u * k), h * .68 - 1.3, h * .68, wall); t.swallow(0, 0, 4.4 * k, 2., h * .68, 1.1, tile, RIDGE, post, .5, False, dx=u * k)


def canopy(s, x, y, w, d, front, h, rgb, rise=.8, stripe=None):
    """A metal or canvas shelter on thin posts."""
    t = wing(s, x, y, w, d, front); t.gable(0, 0, w, d, h, rise, rgb, over=.3)
    if stripe: [t.box(t.square(0, 0, .8, d, dx=u), h + rise * (1 - abs(u) / (w / 2)) - .2, h + rise * (1 - abs(u) / (w / 2)) + .12, stripe) for u in np.arange(-w / 2 + 1.2, w / 2 - .6, 2.4)]
    for u in (-1, 1):
        for v in np.linspace(-1, 1, max(int(d // 8), 2)): t.lathe(t.at(u * .96, v * .96), [(.14, -1), (.14, h)], 0, 0xd8d8d4, 6, 8.)


def steps(s, x, y, w, front, n, run, rgb):
    for i in range(n): t = wing(s, x, y, w, run * (n - i) * 2, front); t.box(t.geom, -1.5, .16 * (i + 1), rgb)
