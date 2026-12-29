"""Masjid Angullia."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w396336447', 52, 17.)
def angullia(s):
    m = 0x8a4450; g = s.fit(.3); s.lit(g, -1, 15, m, 4); s.box(shapely.buffer(g, .3, join_style='mitre'), 14.6, 15.4, 0xb98a72, 0xb0a298); s.pinnacles(g, 15, 2., m, 8, .7); s.windows(g, 1, 9.4, 4.6, 1.8, 0x5a6874, 'arch', trim=0xc99a84); s.windows(g, 11., 14., 2.4, 2., 0xdcd4cc, 'arch')
    s.box(s.square(.8, .9, 7., 6., dy=3.), -1, 5., 0xe0c988); s.windows(s.square(.8, .9, 7., 6., dy=3.), 0, 4., 2.4, .8, DARK, 'arch'); s.pinnacles(s.square(.8, .9, 6.4, 5.4, dy=3.), 5, 3.4, 0xe0c988, 6, 1.1)
