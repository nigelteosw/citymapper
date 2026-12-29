"""Paya Lebar Methodist Church."""
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import GLASS, WHITE


@place_of_worship('w241247070', 140, 26.)
def paya_lebar_methodist(s):
    o, c = 0xc06a4a, 0xf0ebdd; g = s.fit(.4); s.box(g, -1, 5.5, 0xb0664c); s.windows(g, 1, 4.4, 1.8, 2., GLASS, 'square'); s.hip(g, 5.5, 2., o, .8, .4); w = 2 * s.A * .72; s.box(s.square(0, .06, w, 2 * s.D * .84), -1, 10., c); s.gable(0, .06, w, 2 * s.D * .84, 10, 6.6, o, c, over=1.3, verge=WHITE); s.windows(s.square(0, .06, w, 2 * s.D * .84), 6.6, 9., 1.4, 2.6, GLASS, 'square')
    s.tower(0, .74, 4.6, [(18.6, 1.), (22.2, .84)], WHITE, None, 8, WHITE, 'arch', base=12.); s.lathe(s.at(0, .74), [(2.8, 0), (0, 3.4)], 22.2, o, 8); s.cross(0, .74, 25.2, 2.6); s.box(s.square(-.5, .96, 6., 5.), -1, 11., 0xb0664c); s.gable(-.5, .96, 6., 5., 11., 2.4, o, WHITE, verge=WHITE)
    for e in (-1, 1): s.add(WHITE, _beam(s.P(s.at(-.5, .96), e * 2.4, 2.8, 0), s.P(s.at(-.5, .96), e * 2.4, 2.8, 11.), .7), 12.)
