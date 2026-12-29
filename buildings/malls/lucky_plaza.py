"""Lucky Plaza."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import MASONRY, clean, grow
from ..kit.shapes import _beam, _quad


@mall('w172518492', 208., 96., floors=0, year=0)
def lucky_plaza(s, p):
    """A long wall of beige tiles over two floors of dark glass, slits of blue glass, yellow signs, and a white block of flats behind."""
    g = clean(s.geom, .3); tile, dark = 0xc4bcae, 0x37454b; road = lambda m, n: n @ s.f > .6; s.lit(grow(g, -.5), 0, 22, dark, 6, 0xaaa59c); s.box(g, 17.5, 36.5, tile, 0xaaa59c); s.panels(g, 17.6, 28.4, 2.6, 1.8, (0xc8c0b2, 0xc1b9ab, 0xcdc6b9), .08, 1., .1, road)
    for h in (11.2, 5.4): s.band(g, h, h + 1.1, .35, tile)
    s.cols(g, 0, 17.6, 7.5, .75, tile, .2, lambda m, n: True, 4); s.slab(grow(g, 2.6), 5.6, 0xd8d3c8, .6)
    for a, b, n in s.run(g, 9., lambda m, n: True):                                      # two slots of windows near the top
        for h in (29.4, 32.8): s.add(0x3f4d53, _quad((*(a + n * .1), s.z + h), (*(b + n * .1), s.z + h), (*(b + n * .1), s.z + h + 1.5), (*(a + n * .1), s.z + h + 1.5)))
    for u in (-.55, .12, .72): r = [q for q in s.run(g, 3., road)]; a, b, n = min(r, key=lambda q: np.hypot(*((q[0] + q[1]) / 2 - s.at(u, .6)))); t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2; s.box(clean(shapely.Polygon([m - t * 1.3, m - t * 1.3 + n * 1.5, m + t * 1.3 + n * 1.5, m + t * 1.3][::-1]), .01), 18, 35, 0x57a3b8)
    r = [q for q in s.run(g, 3.4, road)]; mid = len(r) // 2
    for i, (a, b, n) in enumerate(r[mid - 5:mid + 6]):                                   # the sign, one plate for each letter
        if i != 5: t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2 + n * .3; s.add(0xe0b52e, _beam((*(m - t * .8), s.z + 21), (*(m - t * .8), s.z + 24.4), .55) + _beam((*(m - t * .8), s.z + (21.2 if i % 2 else 24.2)), (*(m + t * .7), s.z + (21.2 if i % 2 else 24.2)), .5))
    e = clean(p['w319657303'], .2); s.lit(e, 36, 96, 0xe3e3e0 | MASONRY, 20, 0xbcbcb8); [s.band(e, h, h + .4, .1, 0xcfd0ce, 26.) for h in range(42, 96, 6)]; s.box(clean(p['w539763820'], .1), 96, 103, 0xdcdcd8)
    c = s.at(-.45, -.2); s.box(shapely.Polygon([s.P(c, u, v, 0)[:2] for u, v in ((-3, -3), (3, -3), (3, 3), (-3, 3))][::-1]), 36, 46, 0xe0b52e)
