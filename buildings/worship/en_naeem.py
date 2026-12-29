"""Masjid En-Naeem."""
import numpy as np
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w35096650', 21., 31.)
def en_naeem(s): c = 0xe9e7df; g = mosque(s, c, 6.); s.box(s.square(0, 0, 18), 0, 10, c); s.windows(s.square(0, 0, 18), 6.8, 9.2, 1.2, 1.2, 0x5b7a70, 'square'); s.hip(s.square(0, 0, 18), 10, 3., 0x8fae9c, .8, .4); t = s.square(-.72, .72, 5.); s.box(t, -1, 24, c); [s.box(s.square(-.72, .72, 5.16), h, h + .12, 0xc4c2ba, c, 6.) for h in np.arange(1.5, 24, 1.5)]; s.dome(-.72, .72, 2.9, 24, 0xd9a83c, H=4.8)
