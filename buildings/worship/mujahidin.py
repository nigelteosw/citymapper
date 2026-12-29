"""Masjid Mujahidin."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w173391653', 193, 21.)
def mujahidin(s): s.lit(s.fit(.4), -1, 14, 0xe9d3c4, 4); s.box(shapely.buffer(s.fit(.4), .9, join_style='mitre'), 13.8, 14.4, 0x7d6058, 0xb0a8a0); s.dome(.4, 0, 5., 14.4, 0xc9822f, 'round', 1., 0xe9d3c4, 4.4)
