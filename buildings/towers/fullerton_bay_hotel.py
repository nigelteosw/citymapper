"""The Fullerton Bay Hotel, 25 m, 2010: a low glass block standing in the water, banded by floors and screened with close red-brown
timber fins, with a garden and pool on its flat roof. A low jetty roof runs off it towards Clifford Pier.
At night every floor glows warm."""
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam
from ..kit.tower import BALCONY, CURTAIN, DARK, GREY


@tower('w184297025', 100., 25., floors=6, year=2010)
def fullerton_bay_hotel(s, p):
    wood, pale, deck = 0x7d5a4a, 0xbfc0bc, 0x8d8a80
    g = clean(p['w406900561']); s.clad(g, -1, 23, 0x6c6a66, 6, BALCONY, DARK, deck); s.band(g, 22.4, 23.6, .5, pale)
    for a, _, n in s.run(g, 3.4, lambda m, n: n @ s.f > .5 or abs(n @ s.r) > .8):        # timber fins on the water and end faces
        q = a + n * .45; s.add(wood, _beam((*q, s.z + 3.8), (*q, s.z + 22), .5), 9.)
    top = clean(g.buffer(-7, join_style='mitre')); s.clad(top, 23, 25, pale, 6, CURTAIN, GREY); s.rail(g, 23.6)
    s.box(clean(g.buffer(-14, join_style='mitre')), 25, 25.4, 0x4f8fa8, fine=14.)        # the pool
    jetty = clean(p['w986973997']); s.box(jetty, -1, .8, deck); s.cols(jetty, .8, 3.8, 6., .2, pale, .6); s.slab(jetty, 4.4, 0xa9b3b6, .5)
