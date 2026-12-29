"""Masjid Al-Abdul Razak."""
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w397219589', 170, 22.)
def abdul_razak(s): mosque(s, 0xe9e2cf, 5.4); s.hip(s.square(.2, -.35, 11, 24), 5.4, 3., 0xa8564a, .8, .5); s.minaret(.62, .72, 4.6, 17, 0xe6d8b8, ('dome', 2.4, 0xb4543f), 4, 0xe6d8b8, .74); s.dome(.05, .55, 3.4, 5.4, 0xefeeea, 'onion', .8)
