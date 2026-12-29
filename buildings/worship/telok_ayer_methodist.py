"""Telok Ayer Chinese Methodist Church."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK, WHITE


@place_of_worship('w172025317', 274, 21.)
def telok_ayer_methodist(s):
    c, r = 0xeee9df, 0x9c4339; g = s.fit(.3); s.box(g, -1, 13., c); s.windows(g, 0, 4.4, 2.4, 1.4, DARK, 'arch'); s.windows(g, 5.8, 9.2, 1.6, 2.2, r, 'arch'); s.windows(g, 10.4, 12.2, 1.3, 2.4, r, 'square'); s.parapet(g, 13, c, 1.); s.box(shapely.buffer(g, .3, join_style='mitre'), 13.8, 14.1, r, 0xb9b3a8)
    s.box(s.square(.6, .5, 9, 9), -1, 17, c); s.disc(.6, .5, 11.6, 1.3, r, dy=4.5); s.disc(.6, .5, 11.6, .9, WHITE, .24, dy=4.5); s.windows(s.square(.6, .5, 9, 9), 13.6, 16, 1.2, 1.6, r, 'square'); s.palace(-.35, .1, 11, 8, 3.2, 0xa9503f, WHITE, c, 1, dx=0) if 0 else None
    k = s.at(-.35, 0); s.box(s.square(-.35, 0, 10, 9), 13, 16.6, c); s.windows(s.square(-.35, 0, 10, 9), 14, 16.2, 1.5, 1.1, r, 'square'); s.skirt(7, 5, k, 16.4, 2.2, 3.2, 0xa9503f, .8, 0xc98a5c); s.swallow(-.35, 0, 7, 5, 18.3, 1.8, 0xa9503f, 0xc98a5c, c, .5, False, over=.3); s.skirt(4, .6, s.at(.6, .95), 4., 1., 1.4, 0xa9503f, .3)
