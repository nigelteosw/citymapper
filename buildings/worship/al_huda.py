"""Masjid Al-Huda."""
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w451925813', 223, 18.)
def al_huda(s): mosque(s, 0xe6d9bf, 5.); s.hip(s.fit(.4), 5., 2.6, 0xa9c49a, 1., .4); s.dome(-.15, .1, 3.6, 6.4, 0xdcb53c, 'onion', .8); s.minaret(.5, .74, 4.4, 14, 0xe4b98a, ('dome', 1.9, 0xdcb53c), 4, 0xe9e2d2, .66)
