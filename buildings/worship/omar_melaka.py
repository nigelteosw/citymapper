"""Masjid Omar Kampung Melaka."""
from ..catalogue import place_of_worship
from ..kit.layouts import mosque
from ..kit.site import DARK


@place_of_worship('w147104299', 120, 26.)
def omar_melaka(s): c = 0xefece4; g = mosque(s, c, 5.8); s.hip(g, 5.8, 3.6, 0x8d5246, .6, .45); s.front_gable(.1, 1, 8., 5., 3.4, c, 1.4); s.face(.1, 1, 0, 0, 6., 4., 0xc9c44a, 'arch', .8); s.face(.1, 1, 0, 0, 4., 3., DARK, 'arch', .9); s.minaret(.62, .3, 3.6, 20, 0xd0b98a, ('onion', 3.6, 0xc6a24c), 12, 0xb99a68, .78); s.dome(-.6, .85, 1.1, 6, 0xc9c44a, H=1.6, moon=False)
