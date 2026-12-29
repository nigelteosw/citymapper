"""Masjid Bencoolen."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK, GOLD


@place_of_worship('w172596716', 131, 40.)
def bencoolen(s):
    c, v = 0x9fcab4, 0x4d8f78; s.lit(s.rect(-.96, .96, -.96, .2), -1, 39., 0xd0a184, 12); f = s.rect(-.98, .98, .1, .97); s.box(f, -1, 14.5, c, 0xb4c4ba); s.windows(f, 0, 4.4, 2.6, 1.3, DARK, 'arch')
    for h in (5.6, 9.8): s.windows(f, h, h + 3., 2., 1.7, v, 'arch', trim=0xe6efe6)
    s.box(shapely.buffer(f, .3, join_style='mitre'), 13.8, 14.6, 0xe6efe6, 0xb4c4ba); s.box(s.rect(-.5, .9, .2, .8), 14.5, 18, 0x3d4a58); s.box(s.square(-.82, .86, 6.), -1, 22, c); s.face(-.82, .86, 0, 8, 20.6, 3.8, 0xe6efe6, 'arch', .1, dy=3.); s.face(-.82, .86, 0, 8.4, 20., 3., v, 'arch', .2, dy=3.); s.dome(-.82, .86, 2.6, 22, GOLD, H=3.6)
