"""Swissotel The Stamford, 226 m, 1986: a tall pale grey round hotel tower, a balcony in every bay all the way up, divided by upright
ribs, with a band of dark glass at the top."""
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam
from ..kit.tower import BALCONY, CURTAIN, DARK, GREY


@tower('w172364975', 165., 226., floors=73, year=1986)
def swissotel_stamford(s, p):
    pale, rib = 0xb6b4ad, 0xc3c1ba
    g = clean(s.geom, .5); body = clean(g.buffer(-.6, join_style='mitre'))
    s.clad(body, -1, 212, pale, 68, BALCONY, DARK)
    for a, _, n in s.run(body, 6.5): s.add(rib, _beam((*(a + n * .5), s.z - 1), (*(a + n * .5), s.z + 212), .9), 9.)
    s.band(body, 211, 213, .7, rib, 30.); s.clad(body, 213, 222, 0x77808a, 71, CURTAIN, GREY); s.band(body, 222, 224, .5, rib, 30.)
    s.clad(clean(g.buffer(-8, join_style='mitre')), 224, 226, pale, 73, CURTAIN, DARK)
