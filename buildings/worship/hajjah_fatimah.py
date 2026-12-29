"""Hajjah Fatimah Mosque."""
import shapely
from ..catalogue import place_of_worship


@place_of_worship('w190944931', 121, 28.)
def hajjah_fatimah(s):
    """1846. Its eight-sided spire, built like a church steeple, leans slightly."""
    c, k = 0xebe8de, 0x5b5148; g = s.fit(.3); s.box(g, -1, 6.4, c, 0xc6bfae); s.windows(g, 1., 4.6, 1.6, 2., 0x6b6255, 'arch'); s.box(shapely.buffer(g, .35, join_style='mitre'), 5.9, 6.4, 0xa0604c, 0xc6bfae); s.dome(0, -.25, 6., 6.4, 0xb99a5c, 'onion', 2.2, c, 7.4); s.pinnacles(s.square(0, -.25, 14), 6.4, 3.4, c, 7, .9)
    s.box(s.square(0, .82, 7.4), -1, 9.5, c); s.box(s.square(0, .82, 8.), 8.8, 9.5, k, c); p = s.at(0, .82); h = 9.5; lean = s.r * .035
    for a, b in ((2.9, 5.), (2.45, 4.4), (2., 3.6)): s.lathe(p, [(a, 0), (a, b - .7), (a + .5, b - .6), (a + .5, b), (a * .8, b)], h, c, 8); s.lathe(p, [(a + .52, b - .62), (a + .52, b - .35)], h, k, 8); [s.disc(0, .82, h + b * .45, .5, k, a * .93, 0, 0)]; h += b; p = p + lean * b
    s.lathe(p, [(1.7, 0), (.3, 4.6), (0, 5.4)], h, c, 8); s.hip(s.square(-.6, .5, 9, 7), 6.4, 2.4, 0xa85a45, .6, .6)
