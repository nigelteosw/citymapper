"""Masjid Ahmad."""
from ..catalogue import place_of_worship


@place_of_worship('w739520595', 31, 19.)
def masjid_ahmad(s): g = s.fit(.3); s.lit(g, -1, 10.5, 0xe9e6de, 3); s.box(s.square(-.6, .2, 2 * s.A * .34, 2 * s.D * .8), -1, 11, 0xc48a4c); s.hip(g, 11, 2., 0x6d4a40, .6, .4); s.minaret(.62, .7, 3., 15.6, 0x6d4038, ('slab', .5, 0x6d4038), 4, None, .84)
