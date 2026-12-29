"""The Centrepoint."""
from ..catalogue import mall
from ..kit.mall import clean, cut, grow
from ..kit.shapes import _quad


@mall('w46503585', 198., 31., floors=0, year=1983)
def centrepoint(s, p):
    """A tall blind box of white ribbed panels over the street, with a dark red canopy, and a lower pale block of shops and flats behind."""
    g = clean(s.geom, .3); front, back = cut(g, 28600, 31400, 28800, 31560), cut(g, 28600, 31560, 28800, 31700); white = 0xe9eae8; s.lit(back, 0, 21, 0xcfcac1, 6, 0xb4b1aa); s.band(back, 20.4, 21.6, .3, 0xdedbd4)
    s.lit(grow(front, -1.4), 0, 9, 0x566168, 7, 0xb8b9b7); s.box(front, 8, 31, white, 0xb8b9b7); s.slab(grow(front, 2.8), 7.6, 0x9a3a34, .7, 0xc9c6c1); s.cols(front, 0, 7.4, 8., .6, white, .8); road = lambda m, n: n @ s.f > .4 or abs(n @ s.r) > .7 and m[1] < 31556
    for a, b, n in s.run(front, 1.5, road): m = (a + b) / 2 + n * .9; s.add(white, _quad((*a, s.z + 8.6), (*m, s.z + 8.6), (*m, s.z + 31), (*a, s.z + 31)), 22.); s.add(0xd9dcdc, _quad((*m, s.z + 8.6), (*b, s.z + 8.6), (*b, s.z + 31), (*m, s.z + 31)), 22.)       # pleats
    for h in (8.2, 16, 23.6, 31): s.band(front, h - .3, h + .3, 1., 0xf1f1ef, 26.)
