"""Masjid Al-Iman."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w232204347', 292, 34.)
def al_iman(s):
    c, r = 0xdfae96, 0xb5553f; g = s.fit(.5); s.box(g, -1, 15, c, 0xb98a78); s.box(shapely.buffer(g, .3, join_style='mitre'), 7, 7.5, 0xefd9c4, c); s.windows(g, 1, 6., 1.8, 2, 0x8a8f94, 'arch', trim=0xefd9c4); s.windows(g, 8.6, 13.6, 2.6, 2.4, 0x8a8f94, 'lancet', trim=0xefd9c4); s.hip(s.fit(3.), 15, 3.4, 0x9a4a3c, .4, .5)
    for x, y in ((-.9, .84), (.9, .84), (-.9, -.6), (.84, -.8), (-.35, .98), (.35, .98)): p = s.at(x, y); s.lathe(p, [(1.8, -1), (1.8, 16.4), (2.2, 16.6), (2.2, 17), (0, 21.6)], 0, r, 8); s.lathe(p, [(1.84, -1), (1.84, 16.2)], 0, c, 8)
    s.minaret(.62, .62, 3.6, 28, c, ('spire', 6., 0xa8433c), 8, 0xefd9c4, .84)
