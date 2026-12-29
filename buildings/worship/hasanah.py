"""Masjid Hasanah."""
from ..catalogue import place_of_worship


@place_of_worship('w499649047', 103, 33.)
def hasanah(s): c = 0xeceae4; s.lit(s.fit(.4), -1, 15, c, 4); s.box(s.square(.15, -.25, 18, 20), 14, 19.5, c); s.dome(.15, -.25, 6.6, 19.5, 0xcf9f35, H=8.6, n=28); s.minaret(-.62, .72, 4., 27.5, c, ('onion', 3.4, 0xcf9f35), 12, c, .84); s.box(s.square(.2, .9, 9, 4), 8, 12, 0xc4a884)
