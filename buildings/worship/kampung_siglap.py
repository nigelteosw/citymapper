"""Masjid Kampung Siglap."""
from ..catalogue import place_of_worship


@place_of_worship('w453583783', 77, 18.)
def kampung_siglap(s):
    r = 0xa8604c; g = s.fit(.8); s.box(g, -1, 3.8, 0xe2dccc); s.windows(g, .5, 3.2, 2., 1.2, 0x3f6f58, 'square'); s.hip(g, 3.8, 3.4, r, 1.2, .5)
    for x in (-.5, .1, .6): s.lathe(s.at(x, 0), [(6.2, 0), (2.6, 1.8), (2.6, 2.6), (3.6, 2.6), (0, 4.8)], 5.6, r, 4)
    s.box(s.square(-.86, .7, 4.), -1, 13.5, 0xa8443f); k = s.at(-.86, .7); [s.box(s.square(-.86, .7, 4.16), h, h + .4, 0xe2dccc, 0xa8443f) for h in (3, 7.5, 12)]; s.box(s.square(-.86, .7, 3.), 13.5, 15, 0x4d3a34); s.lathe(k, [(4.2, 0), (0, 3.)], 14.6, r, 4)
