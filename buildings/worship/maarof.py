"""Masjid Maarof."""
import numpy as np
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w491057819', 61, 25.)
def maarof(s):
    c = 0xe6e2d2; g = s.fit(1.); s.lit(g, -1, 16, 0xd6d2c2, 4); f = s.fit(.4)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(f.exterior, np.arange(0, f.exterior.length - 2, 6.))): s.lathe(p, [(1.1, 0), (1.1, 13)], 3, c, 8)
    s.box(f, 15.6, 18.4, c, 0xbdb9aa); s.dome(0, 0, 9., 18.4, 0xdedacc, 'round', 1.4, c, 4.6, n=28); s.box(s.square(-.8, -.8, 6), -1, 24, c)
