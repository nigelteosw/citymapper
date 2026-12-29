"""Masjid Haji Mohd Salleh."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import WHITE


@place_of_worship('w454254204', 165, 22.)
def haji_mohd_salleh(s):
    c, v = 0xe0c27a, 0x3f6f58; g = s.fit(.3); s.lit(g, -1, 15, c, 4); [s.box(s.square(x, .96, 2.6, 2.), -1, 15.4, v) for x in (-.86, .86)]; s.gable(0, .86, 7., 4., 15, 3.4, 0xb9603f, c, over=.6); s.crescent(s.at(0, .86), 18.4, 2.); s.face(0, 1, 0, .4, 4.8, 8.6, WHITE, 'arch', out=-.05); s.face(0, 1, 0, .4, 4.2, 7.2, 0x4c5a55, 'arch', out=.05); s.box(shapely.buffer(g, .4, join_style='mitre'), 14.6, 15.2, 0xb9603f, 0xb9ac94)
    for x in (-.82, .82): p = s.at(x, .82); s.box(s.square(x, .82, 3.2), 15, 18, WHITE); s.disc(x, .82, 16.6, 1., v, dy=1.6); s.lathe(p, [(1.6, 0), (1.2, .8), (0, 1.3)], 18, WHITE, 10)
    for h in (6., 9.2, 12.): [s.face(0, 1, u, h, h + 2.2, 1.4, WHITE, 'arch' if h == 12. else 'square', out=.02) for u in (-5, -2.4, 0, 2.4, 5)]; [s.face(0, 1, u, h + .2, h + 2., 1.1, 0x4c6a60, 'arch' if h == 12. else 'square', out=.1) for u in (-5, -2.4, 0, 2.4, 5)]
