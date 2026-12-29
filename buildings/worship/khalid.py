"""Masjid Khalid."""
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w308900485', 22, 13.)
def khalid(s): s.box(s.fit(.4), -1, 4.4, 0xe2d8c0); s.windows(s.fit(.4), .8, 3.6, 2., .9, DARK, 'square'); s.hip(s.fit(.4), 4.4, 3.6, 0xb0583f, 1., .5); s.dome(0, -.1, 1.9, 8., 0x2f7a4c, H=2.8)
