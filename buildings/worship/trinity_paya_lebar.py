"""Trinity Christian Centre (Trinity Paya Lebar)."""
from ..catalogue import place_of_worship


@place_of_worship('w333036643', 78, 22.)
def trinity_paya_lebar(s):
    g = s.fit(1.2); s.lit(g, -1, 18, 0xe6e6e2, 5); s.box(s.square(0, .8, 2 * s.A * .98, 2 * s.D * .2), 3., 17.5, 0x2f3a4a); s.box(s.square(-.05, .7, 2 * s.A * .66, 2 * s.D * .3), 17, 21.5, 0x2f3a4a); s.cross(.05, 1, 8., 10., 0xb9c0c8, .28, dy=.2)
