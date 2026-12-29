"""Kampong Kapor Methodist Church."""
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.site import DARK, WHITE


@place_of_worship('w178437065', 32, 19.)
def kampong_kapor(s):
    c = 0xe9e5d6; b = nave(s, 2 * s.A - 2, 9., 5., 0xa5493c, c, d=2 * s.D - 5, y=-.05, win='square', wide=1.5, gap=2.2); w = 2 * s.A - 1; s.front_gable(0, .9, w, 9.5, 8., c, 1.2, [(1, 0), (.86, .12), (.8, .3), (.62, .36), (.54, .62), (.34, .68), (.26, .9), (.12, 1.)]); s.cross(0, .9, 13.4, 2.4, WHITE, .3, dy=.8); s.box(s.square(0, .96, 7, 4), 3.4, 4., c)
    for u in (-w * .3, w * .3): s.face(0, .9, u, 4.6, 9., 2., 0xd7d1bd, 'arch', .7)
    s.face(0, .9, 0, 0, 3.4, 4., DARK, 'square', .75); s.tower(0, .82, 2.8, [(17.5, 1.)], c, None, 8, c, base=9.); s.dome(0, .82, 1.5, 17.5, c, 'round', H=1.6, moon=False, n=8)
