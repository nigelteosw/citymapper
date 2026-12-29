"""Masjid Haji Yusoff."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w241254838', 224, 24.)
def haji_yusoff(s): c, v = 0x9fce74, 0x3a8a52; g = s.fit(.3); s.box(g, -1, 13.5, c); s.windows(g, .4, 3.4, 2., .8, 0x355c44, 'square'); s.windows(g, 5., 12.4, 1.7, 1.2, v, 'lancet', trim=0xd6eab0); s.hip(g, 13.5, 2.4, 0xa85a45, .9, .5); s.box(shapely.buffer(g, 1.2, join_style='mitre'), 3.6, 4., v); s.box(s.square(.45, .3, 3.2), 0, 20, c); s.face(.45, .3, 0, 14.5, 19, 1.3, v, 'lancet', .1, dy=1.6); s.dome(.45, .3, 2., 20, 0x2f7a48, H=3.2)
