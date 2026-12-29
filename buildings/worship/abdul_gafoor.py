"""Masjid Abdul Gafoor."""
import math
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import ONION


@place_of_worship('w176326990', 39, 21.)
def abdul_gafoor(s):
    """1907: yellow and green, with a many-pointed cupola on a tall drum and rows of small minarets."""
    c, v = 0xe2c874, 0x4f7a58; g = s.fit(2.); s.box(g, -1, 8.4, c, 0xd9cfae); s.windows(g, 1., 5.8, 1.7, 1.6, v, 'arch', trim=0xefe6c4); s.box(shapely.buffer(g, .4, join_style='mitre'), 6.6, 7.1, v, c); s.parapet(g, 8.4, c, .8, 1.5)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(g.exterior, np.arange(0, g.exterior.length - 3, g.exterior.length / 16))): s.lathe(p, [(.6, 0), (.6, 2.6), (.9, 2.7), (.9, 3.), (.55, 3.1)], 7.6, c, 8, 10.); s.lathe(p, [(x * .8, z * 1.5) for x, z in ONION], 10.7, v, 8, 10.)
    s.front_gable(0, .9, 8., 8.4, 5., c, 1., [(1, 0), (.9, .3), (.5, .55), (.2, .95), (0, 1.)]); s.disc(0, .9, 9.4, 1.8, v, .6); s.disc(0, .9, 9.4, 1., 0xe9dba4, .66); s.lathe(s.at(0, 0), [(4., 0), (4., 4.4), (4.5, 4.5), (4.5, 5.)], 8.4, c, 16); s.pinnacles(shapely.Point(s.at(0, 0)).buffer(4.1), 13.4, 3.6, v, 3.2, .9)
    for i in range(12): a = math.pi * i / 6; q = s.at(0, 0, 4.05 * math.cos(a), 4.05 * math.sin(a)); s.add(v, _beam((*q, s.z + 9.2), (*q, s.z + 12.), .8), 6.)
    s.dome(0, 0, 3.4, 13.4, 0x5f8f6a, H=5., n=12)
