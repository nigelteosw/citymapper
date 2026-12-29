"""Masjid Al-Mawaddah."""
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam


@place_of_worship('w32919131', 35, 31.)
def al_mawaddah(s):
    c = 0x8f8270; g = s.fit(1.); s.lit(g, 0, 16.4, 0x6d7274, 4); f = s.fit(.3); s.box(shapely.buffer(f, .1), 15.6, 17, c, 0xb0aca4)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(f.exterior, np.arange(0, f.exterior.length, 2.4))): v = np.array(p); s.add(c, _beam((*v, s.z + 4), (*v, s.z + 15.8), .75), 12.)
    s.windows(f, 3.8, 15.4, 1.5, .9, 0x4e5a60, 'arch'); k = s.at(.95, 1, 2.5, 1.5); s.lathe(k, [(1.7, -1), (1.1, 27)], 0, 0xa38f6c, 8); s.crescent(k, 26.6, 5., 0xc6b48c)
