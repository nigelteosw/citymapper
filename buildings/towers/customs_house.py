"""Customs House, 1960s: two low white decks with long dark windows on a pier of dark piles. The harbour control tower beside it,
a slim white shaft with an eight-sided glass cab, is what one notices.
At night the decks and the cab are lit."""
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.tower import BANDS, DARK


@tower('w395113920', 100., 11., floors=2, year=1969)
def customs_house(s, p):
    white, pier = 0xd8d8d2, 0x6e655a
    g = clean(s.geom); s.box(g, -1, 1.2, pier); s.cols(g, -1, 1., 3.5, .35, 0x574c40, .2, n=6)
    low = clean(g.buffer(-1.6, join_style='mitre')); s.clad(low, 1.2, 8, white, 2, BANDS, DARK, 0xb4b4ac)
    for h in (4.6, 8.3): s.band(low, h - .4, h + .3, 1.3, white, 20.)
    s.rail(low, 8.3, white, 1., 0.); up = clean(g.buffer(-5, join_style='mitre')); s.clad(up, 8.3, 11, white, 3, BANDS, DARK, 0xb4b4ac); s.slab(up.buffer(.8, join_style='mitre'), 11.4, white, .5)


@tower('w406900756', 100., 25., floors=6, year=1969)
def customs_tower(s, p):
    white = 0xdddcd5; c = s.geom.centroid.coords[0]
    s.lathe(c, [(1.7, -1), (1.5, 16), (1.7, 17.5), (3.9, 19.4), (3.9, 19.9), (0, 19.9)], 0, white, 8)
    s.lathe(c, [(3.3, 0), (3.9, 2.6)], 19.9, 0x3a454d, 8); s.lathe(c, [(4.5, 0), (4.5, .5), (2.6, 1.3), (0, 1.5)], 22.5, white, 8)
    s.mast(c, 24., 28., .2)
