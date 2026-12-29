"""Masjid Ar-Raudhah."""
from ..catalogue import place_of_worship
from ..kit.shapes import _beam


@place_of_worship('w303267060', 178, 31.)
def ar_raudhah(s):
    c = 0xb6b9b6; g = s.fit(.4); s.lit(g, -1, 12, c, 3); s.box(s.square(.1, .1, 2 * s.A * .6, 2 * s.D * .6), 11, 17, c); q = s.square(.1, .1, 2 * s.A * .6, 2 * s.D * .6); [s.windows(q, h, h + .7, .8, .5, 0x868a8c, 'square') for h in (12.4, 13.6, 14.8, 16.)]
    s.box(s.square(-.8, .8, 9), -1, 18, 0xa3a7a5)
    for a in (-1, 1):
        for b in (-1, 1): s.add(c, _beam(s.P(s.at(-.8, .8), a * 3.2, b * 3.2, 18), s.P(s.at(-.8, .8), a * 3.2, b * 3.2, 30), 1.8))
    s.box(s.square(-.8, .8, 8.2), 29.4, 30.6, c); s.crescent(s.at(-.8, .8, 0, 0), 20, 6.5, 0xc4a45c)
