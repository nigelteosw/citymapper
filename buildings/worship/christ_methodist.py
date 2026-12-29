"""Christ Methodist Church."""
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam

NAVY = 0x2c4470


@place_of_worship('w408521862', 337, 21.)
def christ_methodist(s):
    g = s.fit(.4); s.lit(g, -1, 18.5, 0xb9bcc0, 5); f = shapely.intersection(shapely.buffer(s.geom, .3), s.rect(-1.2, 1.2, .1, 1.2)); f = max(shapely.get_parts(f), key=shapely.area); s.box(f, 4.6, 20.4, NAVY, 0x9da0a4)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(f.exterior, np.arange(0, f.exterior.length, .9))): s.add(0x3b5b95, _beam((*p, s.z + 4.6), (*p, s.z + 20.8), .22), 5.)
    r = np.random.default_rng(3)
    for i in range(20): u, h = r.uniform(-.8, .8) * s.A, r.uniform(7, 19); s.cross(0, 1, h, 1.2, 0xf6f3e4, .16, u, .75)
