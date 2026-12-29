"""Khadijah Mosque."""
from ..catalogue import place_of_worship
from ..kit.layouts import mosque
from ..kit.site import WHITE


@place_of_worship('w454274728', 115, 24.)
def khadijah(s): g = mosque(s, 0xa9cdb4, 8.); s.box(s.square(-.3, .6, 2 * s.A * .6, 2 * s.D * .36), -1, 9, 0xb9ada0); s.windows(s.square(-.3, .6, 2 * s.A * .6, 2 * s.D * .37), 4.6, 8, 1.4, 1.4, 0x4c5a55, 'arch'); s.palace(.35, -.2, 11, 11, 9, 0xb4583f, WHITE, 0xa9cdb4, 2, 1.6, tip=0., curl=.1, run=1.2) if 0 else s.hip(s.square(.3, -.2, 13, 13), 8., 4.6, 0xb4583f, 1., .6); s.minaret(-.86, .84, 3., 18.6, 0xc4b5a4, ('spire', 4.6, 0x3f8a58), 8, 0x4f9a6c, .72)
