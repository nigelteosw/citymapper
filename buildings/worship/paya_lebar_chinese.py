"""Paya Lebar Chinese Methodist Church."""
import math
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam, _edges


@place_of_worship('w453259593', 232)
def paya_lebar_chinese(s):
    g = s.fit(1.2); s.lit(g, -1, 17., 0x5a6068, 5); f = shapely.buffer(shapely.buffer(s.geom, -5), 5, quad_segs=5); k = 0x3c4148
    for i, p in enumerate(shapely.get_coordinates(shapely.line_interpolate_point(f.exterior, np.arange(0, f.exterior.length, .8)))): h = 20 + 1.2 * math.sin(i * .16); s.add(k, _beam((*p, s.z + 5), (*p, s.z + h), .24), 5.)
    for h in (5., 12., 19.): s.add(k, [t for a, b in _edges(f) for t in _beam((*a, s.z + h), (*b, s.z + h), .3)], 8.)
    s.cross(0, 1, 7., 10.5, 0xf5f3ea, .5, dy=.4)
