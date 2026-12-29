"""Raffles City Shopping Centre."""
from ..catalogue import mall
from ..kit.mall import clean, grow


@mall('w39487263', 210., 30., floors=0, year=1986, mapped=True)
def raffles_city(s, p):
    """I. M. Pei's podium: smooth walls of square silver panels, rounded at the corners, over a glazed ground floor."""
    g = clean(s.geom, .2); s.lit(grow(g, -1.6), 0, 6.2, 0x9aa0a4, 8); s.lit(grow(g, -.4), 6, 30, 0x9fa5a9, 8, 0xb9bbba); s.slab(g, 6.6, 0xb5babd, .8); s.cols(g, 0, 6, 9., .6, 0xc3c7ca, .9)
    s.panels(g, 6.8, 13.4, 4.2, 3.3, (0xc4c9cc, 0xbdc3c7, 0xcacfd1), .1, .55, .1); s.panels(g, 13.4, 30.6, 4.2, 4.3, (0xc4c9cc, 0xbfc5c8, 0xc9ced0), .1, 1., .1); s.band(g, 30., 31., .15, 0xb1b6b9); s.box(grow(g, -34), 30, 34, 0xaab0b4, 0xb5babb)
