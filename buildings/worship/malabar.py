"""Masjid Malabar."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import GOLD, ONION, WHITE


@place_of_worship('w531916524', 142, 25.)
def malabar(s):
    b = 0x7fb0c4; g = s.fit(.4); s.box(g, -1, 9.5, b, 0xc4ccd0); s.windows(g, .6, 4., 1.8, 1.6, 0x2f4a5c, 'arch', trim=0xe2ecee); s.windows(g, 5.4, 8.4, 1.3, 1.9, 0x2f4a5c, 'arch', trim=0xe2ecee); s.box(shapely.buffer(g, .4, join_style='mitre'), 9, 9.6, 0x3f7f8c, b); s.parapet(g, 9.5, b, .9)
    s.box(s.square(0, .72, 9.), -1, 13, b); s.face(0, .72, 0, 0, 5.4, 4., 0x2f4a5c, 'arch', .1, dy=4.5); s.dome(0, .72, 3.8, 13, GOLD, H=5.4); s.minaret(-.82, .82, 4.6, 19.4, 0x8fbccc, ('onion', 3.8, GOLD), 8, 0x3f8c98, .76); [s.lathe(s.at(x, y), [(q * 1.7, z * 2.6) for q, z in ONION], 10.2, GOLD, 12) for x, y in ((.8, .8), (.8, -.7), (-.6, -.75))]; s.gable(.1, -.4, 12, 16, 9.6, 3.4, 0xb9674c, WHITE)
