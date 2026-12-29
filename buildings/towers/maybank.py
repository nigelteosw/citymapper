"""Maybank Tower, 175 m, 2002: silver and blue bands, a plain grey metal head that rises to a sharp corner, a yellow sign panel. Still standing in 2025 photos.
Night: the yellow sign."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _edges, _quad
from ..kit.tower import BANDS, BLUE


@tower('w106193386', 45., 175., floors=32, year=2002)
def maybank(s, p):
    silver, metal = 0xc3c5c4, 0x8f9294
    s.clad(clean(p['w1075240989']), -1, 20, 0xaaacad, 4, BANDS, BLUE)
    g = clean(p['w1075240988']); s.clad(g, 17, 156, silver, 29, BANDS, BLUE)
    tip = np.array(min(shapely.get_coordinates(g), key=lambda q: q[0]))
    s.slope(g, lambda x, y: 175 - .5 * np.hypot(x - tip[0], y - tip[1]), metal, 156, 0x7c8083)
    a, b = max((e for e in _edges(g) if e[0][1] + e[1][1] > 2 * g.centroid.y), key=lambda e: np.hypot(*(e[1] - e[0])))
    t = (b - a) / np.hypot(*(b - a)); o = np.array([t[1], -t[0]]) * .25; u, v = a + o, b + o
    s.add(silver, [((*u, s.z + 156), (*v, s.z + 108), (*v, s.z + 156)), ((*u, s.z + 156), (*v, s.z + 156), (*u, s.z + 157))], 30.)      # the blank wedge below the head
    m, w = (u + v) / 2 + o, t * np.hypot(*(b - a)) * .38
    s.add(0xd9a521, _quad((*(m - w), s.z + 149), (*(m + w), s.z + 149), (*(m + w), s.z + 154), (*(m - w), s.z + 154)), 8.)
