"""Masjid Kassim."""
from ..catalogue import place_of_worship
from ..kit.site import DARK


@place_of_worship('w817798822', 350, 22.)
def kassim(s): v = 0x3f8a5c; g = s.fit(.4); s.box(g, -1, 9., 0xa98a78); s.windows(g, 4.6, 8.4, 2.2, .8, 0xe6e4dc, 'square'); [s.face(x, 1, 0, 0, 4., 3.4, 0xe0b93c, 'lancet', out=.05) for x in (-.72, -.36, 0, .36, .72)]; [s.face(x, 1, 0, 0, 3.2, 2.4, DARK, 'lancet', out=.15) for x in (-.72, -.36, 0, .36, .72)]; s.lathe(s.at(0, 0), [(s.D * 1.05, 0), (s.D * .62, 3.2), (s.D * .6, 4.4), (0, 7.)], 9, v, 8); s.lathe(s.at(0, 0), [(1.1, 0), (.2, 7.), (0, 7.4)], 15, v, 8)
