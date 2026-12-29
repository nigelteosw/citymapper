"""An-Nahdhah Mosque."""
from ..catalogue import place_of_worship


@place_of_worship('w299966997', 199, 33.)
def an_nahdhah(s):
    g = s.fit(.4); s.lit(g, -1, 14, 0x4f7f7c, 4); s.parapet(g, 14, 0x5f8f8b, 1.); s.box(s.square(-.62, .4, 7, 12), -1, 21, 0xb9bcbd); s.box(s.square(-.44, .5, 2.2, 6.), -1, 31, 0xc4a45c); p = s.at(-.44, .5, 0, 3.1); s.crescent(p, 25., 4.6, 0xd6d9da); s.box(s.square(-.1, -.4, 2 * s.A * .3, 2 * s.D * .3), 14, 18, 0x3d3d40, 0xc4a45c)
