"""Masjid Abdul Aleem Siddique."""
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w595932319', 24, 15.)
def abdul_aleem(s): s.box(s.fit(.3), -1, 4.6, 0xece4d2); s.windows(s.fit(.3), .8, 3.8, 1.4, 1.2, DARK, 'arch'); s.hip(s.fit(.3), 4.6, 3., 0xb4583f, .8, .55); s.minaret(-.5, .6, 3.4, 12.2, 0xece4d2, ('dome', 1.8, 0x8d4a38), 8, 0xdcc9a4, .74)
