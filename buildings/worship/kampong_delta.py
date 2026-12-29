"""Masjid Kampong Delta."""
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w172367155', 94, 14.)
def kampong_delta(s): r = 0xa8433f; g = s.fit(1.4); s.box(s.fit(.4), -1, 3.4, 0xc4c2bc); s.windows(s.fit(.4), 1, 3, 2, 1, DARK, 'square'); s.hip(s.fit(.4), 3.4, 1.6, r, .8, .6); s.box(g, 3, 7.4, 0xeceae2); s.windows(g, 5., 6.8, 1.1, 1.7, 0x5a4a44, 'arch'); s.hip(g, 7.4, 3., 0xb45c40, 1.2, .6); s.box(s.square(-.7, .92, 2.6), -1, 12.6, 0xc9ced2); s.crescent(s.at(-.7, .92, 0, 1.4), 9.8, 2., 0x6d7a82)
