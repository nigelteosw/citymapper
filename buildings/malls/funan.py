"""Funan."""
import shapely
from ..catalogue import mall
from ..kit.mall import bush, clean, grow


@mall('w432515092', 120., 42.9, floors=0, year=2019)
def funan(s, p):
    """Folded bronze-red panels in two broad bands over shopfronts, pale glass office blocks on top, and gardens on the roofs."""
    K = lambda k: clean(p['w6991756' + k] if k != '99' else p['w699175599'], .2); base, up = K('05'), K('02'); red = (0x9d5b45, 0xa9664e, 0x8f503c, 0xb27058); s.lit(grow(base, -1.4), 0, 12, 0x6d6a66, 9, 0x8ea66b); s.panels(base, 5.4, 12., 3.4, 2.2, red, .5, 1., .08, tri=True); s.slab(base, 5.4, 0x5d4a42, .5)
    s.lit(up, 10, 20, 0x7b7672, 9, 0x8ea66b); s.panels(up, 12.6, 19, 3.4, 2.1, red, .5, 1., .08, tri=True); s.band(up, 19., 20.2, .9, 0x7d4735)
    for k, h in (('00', 42), ('01', 42), ('06', 42), ('99', 35), ('03', 35)):
        g = K(k); s.lit(grow(g, -.1), 20 if k != '06' else 0, h, 0xaebcc4, 11, 0x86a263); s.panels(g, 21 if k != '06' else 13, h - .6, 2.8, 4., (0xbccad1, 0xc9d5da, 0xafbec6, 0xa3b5bf), .08, .8, .12); s.band(g, h - .4, h + .9, .2, 0xd6d9d8)
        for _ in range(int(g.area / 60)):                                               # trees on the roof
            a, b, c, d = g.bounds; q = (s.rng.uniform(a, c), s.rng.uniform(b, d))
            if grow(g, -2).contains(shapely.Point(q)): s.add(0x5d8a48, bush(*q, s.z + h, s.rng.uniform(1.2, 2.2), 2.2, 6), 12.)
    s.slab(K('04'), 11, 0xc9c3ba, .8)
