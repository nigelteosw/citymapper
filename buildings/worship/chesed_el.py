"""Chesed-El Synagogue."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w172748756', 268, 15.)
def chesed_el(s):
    c = 0xeeebe2; g = s.fit(.3); s.box(g, -1, 10.5, c); s.windows(g, 0, 4.4, 2.6, 1.3, DARK, 'arch'); s.windows(g, 6., 9., 1.2, 1.8, 0x5f6a72, 'arch')
    for h in (5., 10.): s.box(shapely.buffer(g, .4, join_style='mitre'), h, h + .5, 0xdcd8cc, 0xc6c2b8)
    s.parapet(g, 10.5, c, .9); s.gable(0, 0, 2 * s.A * .62, 2 * s.D * .86, 11, 3.6, 0x9d8f86, c, verge=c); s.front_gable(0, .8, 2 * s.A * .7, 11, 4.2, c, 1.); s.disc(0, .8, 13., .8, 0x5f6a72, .6)
    for x in (-.8, .8): s.box(s.square(x, .78, 2 * s.A * .19, 5), -1, 12.6, c)
