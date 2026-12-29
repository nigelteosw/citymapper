"""Masjid Al-Istighfar."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w213593443', 273, 34.)
def al_istighfar(s):
    c, b = 0xeeeae0, 0x2f58a4; g = s.fit(.4); s.box(g, -1, 11, c); s.box(shapely.buffer(g, .12, join_style='mitre'), -1, 3.4, 0x4c93b4, c); s.windows(g, 4.4, 9.4, 1.5, 2.2, 0x5b7488, 'arch'); s.parapet(g, 11, c, .8); k = s.at(-.05, 0); s.lathe(k, [(11, 0), (11, 3), (11.6, 3.1), (8., 4.6), (6.6, 4.8)], 11, c, 24); s.lathe(k, [(11.65, 3.05), (8., 4.65)], 11, b, 24); s.dome(-.05, 0, 6.2, 15.6, b, H=9., n=24)
    p = s.at(-.84, .88); s.lathe(p, [(2.4, -1), (2.4, 10)], 0, c, 4); s.minaret(-.84, .88, 3.2, 28, c, ('onion', 3.4, b), 8, b, .84); s.lathe(p, [(1.6, 0), (2.9, 1.4), (2.9, 1.9), (1.6, 2.1)], 14, b, 8)
