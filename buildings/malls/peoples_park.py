"""People's Park Complex."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import MASONRY, clean, grow
from ..kit.shapes import _beam, _cap, _edges, _quad


@mall('w44414589', 222., 107., floors=31, year=1973)
def peoples_park(s, p):
    """A red slab block of flats with white service towers up one side, a white crown with round holes, big white signs on the end wall, over a red podium. Repainted from yellow and green in 2025."""
    red, dark, white = 0xc8322b, 0xa92a25, 0xeceae6; pod, g = clean(p['w699177556'], .3), clean(p['w326926558'], .1); s.lit(grow(pod, -.4), 0, 14, dark, 4, 0xb9b3aa); s.panels(pod, 5.4, 14.6, 6., 9.2, (red, 0xc42f29), .15, 1., .06); s.band(pod, 13.2, 14.2, .25, white)
    e = _edges(g); long = max(e, key=lambda q: np.hypot(*(q[1] - q[0]))); t = (long[1] - long[0]) / np.hypot(*(long[1] - long[0])); t = t if t[0] > 0 else -t; n = np.array([t[1], -t[0]]); n = n if n[0] < 0 else -n; c = np.array(g.centroid.coords[0]); q = shapely.get_coordinates(g) - c; A, D = abs(q @ t).max(), abs(q @ n).max()      # t runs to the south-east end, n faces south-west
    s.lit(grow(g, -3), 14, 24, 0xb8b2aa, 3); s.lit(g, 22, 94, red | MASONRY, 24, 0xb9b3aa); s.add(dark, _cap(g, s.z + 22)); f = lambda u, v, h: (*(c + t * u + n * v), s.z + h)
    for h in np.arange(25, 94, 3.): s.band(g, h - .35, h + .35, .3, red, 26.)
    s.box(grow(g, .5), 94, 102, white, 0xc9c5bd); s.band(grow(g, .5), 101.4, 102.6, .1, red)
    hole = lambda u, v, h, r, col, side=1: s.add(col, [(f(u, v, h), f(u + r * math.cos(w), v, h + r * math.sin(w)), f(u + r * math.cos(w + .5236), v, h + r * math.sin(w + .5236))) for w in np.arange(12) * .5236], 14.)
    for u in np.linspace(-A + 4, A - 4, 12): [hole(u, v * (D + .66), 98, 1.5, 0x4c5052) for v in (-1, 1)]
    for u in np.linspace(-A + 7, A - 16, 5): sq = shapely.Point(c + t * u + n * (D + 2.)).buffer(2.6, quad_segs=3); s.box(sq, 0, 103, white); s.box(shapely.Point(c + t * u + n * (D + 2.)).buffer(1.9, quad_segs=4), 103, 107, red); s.add(0x55595b, [x for h in range(26, 100, 3) for x in _quad(f(u - .5, D + 4.65, h), f(u + .5, D + 4.65, h), f(u + .5, D + 4.65, h + 1.6), f(u - .5, D + 4.65, h + 1.6))], 8.)
    hole(0, -D - .4, 58, 17, white); [s.add(red, _quad(f(-17, -D - .45, h), f(17, -D - .45, h), f(17, -D - .45, h + 1.3), f(-17, -D - .45, h + 1.3)), 20.) for h in range(43, 75, 3)]      # the round emblem on the long wall
    E = A + .5; sign = lambda pts, h: [s.add(white, _beam(f(E, -x0 * .62, h + y0), f(E, -x1 * .62, h + y1), .85), 24.) for x0, y0, x1, y1 in pts]; s.box(clean(shapely.Polygon([c + t * u + n * v for u, v in ((A - .3, -D), (A + .35, -D), (A + .35, D), (A - .3, D))]), .01), 24, 94, red)
    s.add(white, [(f(E, 0, 86), f(E, 2.6 * math.cos(w), 86 + 2.6 * math.sin(w)), f(E, 2.6 * math.cos(w + .5236), 86 + 2.6 * math.sin(w + .5236))) for w in np.arange(12) * .5236]); sign([(-5, 84, -2, 80.5), (-2, 80.5, 2, 80.5), (2, 80.5, 5, 84)], 0)
    gem = [(-5, 3.6, -2, 3.6), (-5, .6, -2, .6), (-5, -3, -2, -2.2), (-3.5, 3.6, -3.5, -2.8)]                       # the three characters of its Chinese name, in simple strokes
    sign(gem + [(2, 4.4, -1, 1.4), (2, 4.4, 5, 1.4), (3, 1.6, 0, -.4), (3.4, -.4, 0, -2.4), (4, -2, 0, -4.4)], 70); sign(gem + [(0, 3.4, 4, 3.4), (-1, .8, 5, .8), (2, 4.6, 2, -4.4), (2, .8, -1, -3), (2, .8, 5, -3)], 54); sign([(-5, 1.6, -2, 1.6), (-3.5, 4, -3.5, -2.6), (-5, -3, -2, -2), (2, 4.6, 2, 3), (-1, 2.4, 5, 2.4), (1.2, 2.4, -1, -4.2), (1, -.4, 4, -.4), (4, -.4, 3.4, -4.2)], 38)
    for h in (30, 46, 62, 78): s.add(0x3d3a38, _quad(f(E - .1, D, h), f(E - .1, -D, h), f(E - .1, -D, h + .5), f(E - .1, D, h + .5)), 14.)
