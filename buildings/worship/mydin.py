"""Masjid Mydin."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w388268880', 264, 18.)
def mydin(s): c = 0xe6d6bc; g = shapely.buffer(shapely.buffer(s.geom, -3), 2.7, quad_segs=5); s.box(g, -1, 8, c); s.windows(g, 1, 3, 1.6, 2, DARK, 'square'); [s.box(shapely.buffer(g, .08), h, h + .15, 0xc4ae90, c, 8.) for h in (4, 5, 6)]; s.hip(g, 8, 2.8, 0x4d5a52, 1.1, .5); s.minaret(.72, .2, 3.2, 15.6, c, ('pyramid', 1.8, 0x4d5a52), 4, 0xcbb796, .84)
