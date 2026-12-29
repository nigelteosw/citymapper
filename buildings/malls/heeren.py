"""The Heeren."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _edges, _quad


@mall('w172521292', 208., 85., floors=0, year=0)
def heeren(s, p):
    """A black box with tall lit shop windows and a bronze canopy, remade in 2013, and behind it a blue glass tower that ends in an open white frame."""
    front, back, tw = (clean(p['w155725804' + k], .3) for k in '657'); g = clean(shapely.union(front, back.buffer(.3)), .4); black, bronze = 0x2d2f32, 0x9c7f5d; road = lambda m, n: n @ s.f > .1
    s.lit(grow(g, -.4), 0, 27, 0x4b4f52, 7, 0xa9aaa8); s.panels(g, 7, 27, 4., 5., (black, 0x34373a, 0x292b2e), .1, 1., .06); s.slab(grow(g, .2), 28, black, 1.4, 0xa9aaa8); s.slab(grow(front, 3.2), 7.4, bronze, .9, 0xbba88e)
    for i, (a, b, n) in enumerate(q for q in s.run(front, 7., road)):
        if np.hypot(*(b - a)) < 3: continue
        t = (b - a); s.add(0xb9a77c if i % 3 else 0xcbb98d, _quad(*[(*(a + t * u + n * .3), s.z + h) for u, h in ((.1, 9), (.9, 9), (.9, 20 if i % 2 else 25), (.1, 20 if i % 2 else 25))])); s.add(black, [x for v in (.1, .37, .63, .9) for x in _beam((*(a + t * v + n * .4), s.z + 9), (*(a + t * v + n * .4), s.z + (20 if i % 2 else 25)), .22)], 8.)
    s.cols(front, 0, 7, 7., .45, bronze, -1.6, road); s.lit(tw, 26, 74, 0x7f9aab, 13, 0xb8bcbc); s.panels(tw, 27, 74, 3.4, 3.6, (0x8ca7b7, 0x7f9bac, 0x9bb3c0, 0x748f9f), .08, .55, .16); s.box(grow(tw, -5), 73, 82, 0xaab1b4)
    for h in (74, 78, 82, 86): s.add(0xd9dcdb, [x for a, b in _edges(tw) for x in _beam((*a, s.z + h), (*b, s.z + h), .8)])
    for a, b, n in s.run(tw, 6.): s.add(0xd9dcdb, _beam((*a, s.z + 73.5), (*a, s.z + 86.4), .8))
