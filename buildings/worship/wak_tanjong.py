"""Masjid Wak Tanjong."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w401190523', 109, 20.)
def wak_tanjong(s): c, v = 0xeef0e6, 0x9cc49a; g = s.fit(.2); s.box(g, -1, 11, c); s.windows(g, 1.4, 4.6, 1.6, 2.2, 0x5b6f9a, 'arch', trim=v); s.windows(g, 6, 9.6, 1.6, 2.2, 0x5b6f9a, 'arch', trim=v); s.box(shapely.buffer(g, .3, join_style='mitre'), 10.4, 11, v, 0xc6cbb8); s.pinnacles(g, 11, 3.6, v, 6, 1.); s.dome(0, .1, 2.6, 11, 0xd6a53a, 'onion', 2., c, 4.)
