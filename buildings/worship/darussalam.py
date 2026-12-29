"""Masjid Darussalam."""
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w594800321', 174, 19.)
def darussalam(s):
    c, v = 0xd9c6a4, 0x5fa86c; g = s.fit(.3); s.box(g, -1, 7., c, 0xb9b09c); s.windows(g, 1, 2.6, 1.3, 1.6, DARK, 'square'); s.lathe(s.at(-.34, -.02), [(15, 0), (15, 1.2), (12, 3.6), (12, 5.)], 7, v, 12); s.lathe(s.at(-.34, -.02), [(12, 5.), (8.6, 8.4), (4., 10.6), (0, 11.3)], 7, 0x6fb87a, 12); s.crescent(s.at(-.34, -.02), 18, 2.); s.minaret(.62, .82, 4., 17, c, ('pyramid', 2., v), 4, None, .8)
