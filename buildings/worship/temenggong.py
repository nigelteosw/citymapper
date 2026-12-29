"""Temenggong."""
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.site import WHITE


@place_of_worship('auto:temenggong', 162)
def temenggong(s): s.box(s.fit(2.6), -1, 5., 0xf0efe9); s.windows(s.fit(2.6), .8, 4., 2., 1.4, 0x5a5a54, 'arch'); s.hip(s.fit(.6), 5., 4.2, 0x5f8a5c, .6, .5); g = s.fit(.8); [s.lathe(p, [(.4, -.6), (.36, 5.)], 0, WHITE, 8, 12.) for p in shapely.get_coordinates(shapely.line_interpolate_point(g.exterior, np.arange(0, g.exterior.length - 2, 4.2)))]
