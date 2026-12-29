"""Masjid Petempatan Melayu Sembawang."""
from ..catalogue import place_of_worship


@place_of_worship('w233521920', 194, 12.)
def petempatan(s): s.box(s.fit(1.), -1, 3.8, 0xc9b96a); s.windows(s.fit(1.), .6, 3.2, 2.6, .8, 0x3a3a34, 'square'); s.hip(s.fit(1.), 3.8, 1.8, 0x3f6f58, 1.4, .3); s.dome(0, .3, 2.6, 5.6, 0x3f9a5c, H=4.4)
