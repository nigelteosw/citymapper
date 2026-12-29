"""Masjid Al-Burhani."""
from ..catalogue import place_of_worship
from ..kit.site import DARK, WHITE


@place_of_worship('w723676572', 297, 26.)
def al_burhani(s):
    c = 0xefebe4; g = s.fit(.2); s.lit(s.rect(-.95, .95, -.96, .62), -1, 22, c, 6); s.box(s.rect(-1, 1, .5, 1), -1, 9., c)
    for u in (-3.1, 0, 3.1): s.face(0, 1, u, 0, 6.4, 2.5, DARK, 'lancet', .1)
    s.parapet(s.rect(-1, 1, .5, 1), 9, c, .5, 1.2); s.dome(-.3, .76, 1.8, 9.5, WHITE, H=2.4); s.parapet(s.rect(-.95, .95, -.96, .62), 22, c, 1., 1.4)
    for x in (-.8, .8): s.lathe(s.at(x, .58), [(.7, 0), (.7, 3.), (0, 4.4)], 21.5, c, 8)
