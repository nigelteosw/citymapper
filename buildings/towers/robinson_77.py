"""Robinson 77 (the old SIA Building), 176 m, 1997: a slim tower of dark blue mirror glass, its faces folded into upright facets and
its top cut to points."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _quad
from ..kit.tower import CURTAIN, DEEP_BLUE, TEAL


@tower('w47345028', 302., 176., floors=35, year=1997)
def robinson_77(s, p):
    frame = 0x4a6472
    base = clean(s.geom); s.clad(base, -1, 6, 0x8a8d8c, 1, CURTAIN, TEAL)
    t = clean(p['w325793733']); o = np.array(t.centroid.coords[0]); A, D = 16.2, 14.6
    P = lambda u, v: o + s.r * u + s.f * v
    poly = lambda pts: shapely.intersection(shapely.Polygon([P(u, v) for u, v in pts]), t.buffer(.6))
    full = clean(poly([(-A, -D + 4), (-A + 4, -D), (A - 4, -D), (A, -D + 4), (A, D - 4), (A - 4, D), (4, D), (0, D - 3.5), (-4, D), (-A + 4, D), (-A, D - 4)]))
    s.clad(full, -1, 62, 0x3d5869, 12, CURTAIN, DEEP_BLUE)
    waist = clean(poly([(-A, -D + 7), (-A + 7, -D), (A - 4, -D), (A, -D + 4), (A, D - 4), (A - 4, D), (4, D), (0, D - 3.5), (-4, D), (-A + 7, D), (-A, D - 7)]))
    s.clad(waist, 62, 166, 0x3d5869, 33, CURTAIN, DEEP_BLUE)
    s.band(full, 61, 62.4, .1, frame, 20.)
    # the top: the walls run up to a point at two corners and dip between
    q = shapely.get_coordinates(shapely.segmentize(shapely.geometry.polygon.orient(waist), 6.).exterior)
    top = lambda x: s.z + 167 + 9 * abs(float((x - o) @ (s.r + s.f) / (A + D))) ** 1.5
    for a, b in zip(q[:-1], q[1:]): s.add(0x35566b, _quad((*a, s.z + 166), (*b, s.z + 166), (*b, min(top(b), s.z + 176)), (*a, min(top(a), s.z + 176))))
