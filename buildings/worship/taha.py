"""Taha Mosque."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w1197550458', 236, 14.)
def taha(s): v = 0x3f9a84; g = s.fit(.3); s.box(g, -1, 8, 0xeef0ec, 0xb9bcb6); s.windows(g, 4.8, 7, 1.8, .8, 0x3a5a54, 'square', trim=v); s.windows(g, .6, 3., 2.2, 1.4, 0x3a4a4c, 'square'); s.box(shapely.buffer(g, .8, join_style='mitre'), 3.6, 4., v); s.dome(.45, .1, 3.4, 8, 0x3a8f72, 'onion', .8, 0xeef0ec, 3.6)
