"""Mandarin Gallery."""
import math
import shapely
import shapely.affinity
from ..catalogue import mall
from ..kit.mall import MASONRY, clean, grow
from ..kit.shapes import _beam, _quad


@mall('w728368561', 28., 110., floors=0, year=2009)
def mandarin_gallery(s, p):
    """Two floors of bright glass that fold and overhang dark shopfronts, with upright glass fins, a sloping glass canopy, an oval roof over the steps, and the white hotel tower."""
    g = clean(s.geom, .2); road = lambda m, n: n @ s.f > .2; s.lit(grow(g, -2.6), 0, 10, 0x2f3438, 6, 0xb9bcbc); s.lit(grow(g, -.4), 9, 23, 0x8fa9b8, 6, 0xb9bcbc); s.slab(g, 9.6, 0x8d9499, .7); wave = lambda q: 25 + 1.8 * math.sin((q @ s.r) * .13) + 1.1 * math.sin((q @ s.r) * .29 + 1)
    for i, (a, b, n) in enumerate(s.run(g, 2.4, road)):                                  # folded sheets of glass, each one turned a little
        k, j = (.5, 2.3) if i % 2 else (2.3, .5); f = lambda q, o, h: (*(q + n * o), s.z + h); s.add(int(s.rng.choice((0xb4cbd8, 0xa3bfce, 0xc6d8e0, 0x93b1c2, 0x5d7280))), _quad(f(a, k, 10), f(b, j, 10), f(b, j, wave(b)), f(a, k, wave(a)))); s.add(0xdbe5e9, _beam(f(b, j + .5, 10), f(b, j + .5, wave(b) + .8), .22), 14.)
    s.panels(g, 9.6, 23, 4., 4.4, (0xb6bdc1, 0xa8b0b5), .1, 1., .1, lambda m, n: not road(m, n)); s.cols(g, 0, 9.4, 9., .6, 0xc3c8ca, .6, road)
    for a, b, n in s.run(g, 3., road): s.add(0xa9c4c4, _quad((*a, s.z + 8.6), (*b, s.z + 8.6), (*(b + n * 5.5), s.z + 10.6), (*(a + n * 5.5), s.z + 10.6)), 20.); s.add(0x7f888b, _beam((*a, s.z + 8.5), (*(a + n * 5.7), s.z + 10.6), .22), 9.)
    c = s.at(-.12, 1, 0, 1.); e = shapely.affinity.rotate(shapely.affinity.scale(shapely.Point(c).buffer(1, quad_segs=9), 14, 6), math.degrees(math.atan2(s.r[1], s.r[0]))); s.slab(e, 16.4, 0xb9bbbc, .8, 0xcfd1d1); [s.add(0xb2b6b8, _beam((*(c + s.r * u + s.f), s.z), (*(c + s.r * u + s.f), s.z + 15.8), 1.)) for u in (-8, 0, 8)]
    t = clean(p['w325793767'], .2); s.lit(t, 22, 110, 0xe9e8e4 | MASONRY, 29, 0xc4c3bf); s.box(grow(t, -4), 110, 115, 0xdedcd7)
