"""Ocean Financial Centre, 245 m, 2011: a pale blue-grey glass tower ringed by sunshade ledges, its bay face bowed, whose glass top sweeps down from a
high north-east corner, over a low podium with a coloured glass canopy."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam, _cap
from ..kit.tower import CURTAIN, GREY, LEDGE, SILVER, SKY, stations, strip

WALL = 0xbcc6cb


@tower('w172915346', 135., 245., floors=43, year=2011)
def ocean_financial_centre(s, p):
    g = clean(p['w46595387'], .8); d = np.array((64., 28.)) / np.hypot(64, 28); u = np.array(g.exterior.coords) @ d; lo, hi = u.min(), u.max()
    s.clad(g, -1, 212., WALL, 37, LEDGE, SKY, 0x8c979c)
    ring = stations(g, d, 9)(lo, hi); v = ring @ d
    share = lambda q: min(1., max(0., (q - lo) / (hi - lo)))
    top = lambda x, y: s.z + 214. + 31. * share(x * d[0] + y * d[1]) ** .5                # the glass sweeps up to the north-east
    s.banded(ring, ring, 212., [214. + 31. * share(q) ** .5 for q in v], WALL, 0x7fa9c8, 5.7, .25)
    s.add(0x66808f, _cap(shapely.Polygon(ring), top))
    for a, b in zip(range(9), range(1, 9)):                                             # its pale edge
        for i, j in ((a, b), (17 - a, 17 - b)): s.add(0xdde2e4, _beam((*ring[i], top(*ring[i])), (*ring[j], top(*ring[j])), 1.), 9.)
    for h in (58., 116., 172.): s.band(g, h - .8, h, .5, 0xe0e4e5)
    s.clad(clean(p['w1566589608'], .3), -1, 195., 0x9fadb5, 34, LEDGE, SILVER)
    for i in ('w1566589605', 'w1566589607'): s.clad(clean(p[i]), -1, 14.8 if i.endswith('7') else 14.2, 0x8d9092, 3, CURTAIN, GREY, 0x8a8d88)
    canopy = clean(p['w1566589606'])
    s.slab(canopy, 20., 0xb9b4a4, .6)
    for k, rgb in enumerate((0xc98a3c, 0x5f8f9c, 0xb65a4a, 0x8a9a55, 0xd0b04a, 0x5f8f9c)):      # the coloured panes
        v = np.array(canopy.exterior.coords) @ d; a = v.min() + np.ptp(v) * k / 6
        s.add(rgb, _cap(strip(canopy, d, a, a + np.ptp(v) / 9), s.z + 20.08), 8.)
