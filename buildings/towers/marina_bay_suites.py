"""Marina Bay Suites, 227 m, 2013: a slim blue tower of flats scattered with pale strips, a dark gap two thirds of the way up and a flat top with
cut corners. Mapped without a name."""
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.tower import BLUE, DASHES


@tower('w393092728', 100., 227., floors=66, year=2013)
def marina_bay_suites(s, p):
    g = clean(s.geom, .6); g = clean(g.buffer(-3.5, join_style='mitre').buffer(3.5, join_style='bevel'), .1)
    s.clad(g, -1, 154., 0xa9b4bc, 45, DASHES, BLUE)
    s.clad(clean(grow(g, -1.2)), 154., 158., 0x2c353d, 46, DASHES, BLUE)
    s.clad(g, 158., 222., 0xbcc6cc, 65, DASHES, BLUE)
    s.screen(clean(grow(g, -.4)), 222., 227., 0xc4ccd0, 5., .4, 1)
