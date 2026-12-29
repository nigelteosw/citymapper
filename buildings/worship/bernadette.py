"""Church of St Bernadette."""
from ..catalogue import place_of_worship


@place_of_worship('w173222226', 68, 24.)
def bernadette(s):
    g = s.fit(1.); s.box(g, -1, 7., 0xe6ddbb); s.windows(g, .8, 6.4, .6, .7, 0xb9a97a, 'square'); s.hip(g, 7., 2.4, 0xa4aaad, 1.4, .3); k = s.at(-.05, -.25); s.box(s.square(-.05, -.25, 7.), 7, 10., 0xdfe5ec); s.lathe(k, [(3.6, 0), (.55, 4.), (.4, 12), (0, 12.4)], 10., 0xdfe5ec, 4); s.cross(-.05, -.25, 22, 3., 0x7fa3dd, .3)
