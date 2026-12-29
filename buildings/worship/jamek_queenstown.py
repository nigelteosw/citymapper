"""Masjid Jamek Queenstown."""
from ..catalogue import place_of_worship
from ..kit.layouts import mosque
from ..kit.site import DARK


@place_of_worship('w419646843', 106, 15.)
def jamek_queenstown(s): mosque(s, 0xc9c6bc, 3.8); s.hip(s.fit(.4), 3.8, 2.2, 0x7d5a4c, 1., .35); s.tower(-.3, .5, 3.4, [(8., 1.)], 0xefeeea, None, 4, None, None); s.box(s.square(-.3, .5, 5.2), 8, 9.4, 0xefeeea); s.box(s.square(-.3, .5, 3.4), 9.4, 11.8, 0xefeeea); s.windows(s.square(-.3, .5, 3.4), 9.8, 11.4, 1.1, 1.4, DARK, 'lancet', skip=2.); k = s.at(-.3, .5); s.skirt(2, 2, k, 11.6, 1.4, 1.8, 0x4f7a62, .4); s.lathe(k, [(1.5, 0), (0, 1.4)], 12.9, 0x4f7a62, 4); s.crescent(k, 14.2, 1.6)
