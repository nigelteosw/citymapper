"""Maghain Aboth Synagogue."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK, WHITE


@place_of_worship('w172596786', 129, 14.)
def maghain(s):
    c = 0xe9dfc8; g = s.fit(.4); s.box(g, -1, 10., c); s.windows(g, 1.2, 4.2, 1.5, 2.2, 0x6b5a4a, 'arch', trim=WHITE); s.windows(g, 5.6, 8.8, 1.4, 2.3, 0x6b5a4a, 'arch', trim=WHITE); s.box(shapely.buffer(g, .5, join_style='mitre'), 9.6, 10.2, 0xd9b7a4, 0xc9c3b6); s.box(shapely.buffer(g, .2, join_style='mitre'), 4.7, 5.1, 0xd9b7a4)
    s.hip(s.fit(1.6), 10.2, 3., 0xa9634f, .2, .35); s.box(s.square(0, .84, 8.4, 6.), -1, 10.4, c); s.gable(0, .84, 8.4, 6., 10.4, 2.4, c, 0xd9b7a4, verge=WHITE, over=.3)
    for u in (-2.6, 0, 2.6): s.face(0, .84, u, 0, 4., 1.9, DARK, 'arch', dy=3.)
    for u in (-2.6, 0, 2.6): s.face(0, .84, u, 5.4, 8.8, 1.4, 0x6b5a4a, 'arch', dy=3.)
