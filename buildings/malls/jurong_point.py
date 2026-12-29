"""Jurong Point."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import MASONRY, clean, cut, grow, oriented, word
from ..kit.shapes import _beam, _lathe


@mall('r21400876', 160., 26., floors=0, year=0)
def jurong_point(s, p):
    """Long white walls in rough stone courses beside the station, a tall glass porch on branching columns, and the swooping red J."""
    g = clean(s.geom, .3); white = (0xeeeeea, 0xe4e4e0, 0xf3f3f0, 0xdcdcd8); east, west = clean(p['w1567244395'], .3), clean(p['w1567244387'], .3); old = cut(east, 13862, 35640, 13980, 35880)
    for q, h in ((west, 12.), (old, 21.)):
        s.lit(grow(q, -1.2), 0, 5, 0x5c6a70, 5, 0xc4c5c0); s.box(grow(q, -.2), 4.6, h, 0xdededa, 0xc4c5c0); s.panels(q, 4.6, h, 7., .85, white, .06, 1., .05, fine=14.); s.band(q, h - .2, h + 1., .3, 0xe9e9e5); s.slab(grow(q, 2.4), 4.6, 0xcfd6d8, .3)
    s.lit(p['w463191769'], 20, 26, 0xd3d4d0 | MASONRY, 5, 0xc4c5c0); s.lit(grow(old, -14), 20.5, 24, 0x9db3b8, 4, 0xaec3c8)
    a, b, n = max((r for r in s.run(west, 200., lambda m, n: n[1] < -.8 and 13795 < m[0] < 13850)), key=lambda r: np.hypot(*(r[1] - r[0]))); t = np.array([-n[1], n[0]]); m = min((a, b), key=lambda q: q @ t) + t * 6; f = lambda u, h: (*(m + n * .9 + t * u), s.z + h); red = 0xd9412f
    pts = [(-3.4, 11.8), (-.6, 14.2), (.2, 13.2), (-1.6, 8.8), (-3.6, 5.6), (-5.2, 5.4), (-4.6, 7.4), (-1.8, 9.8), (1.8, 11.6)]; [s.add(red, _beam(f(*u), f(*v), .55), 16.) for u, v in zip(pts[:-1], pts[1:])]; s.add(0xb02a5c, _beam(f(2.4, 13), f(4, 15), .5) + _beam(f(2.4, 15), f(4, 13), .5) + _beam(f(3.2, 12.6), f(3.2, 15.4), .5))
    word(s, 'JURONG', m + t * 7, n, 9.4, 2.1, red, .7); word(s, 'POINT', m + t * 7, n, 6.4, 2.1, 0x6b7074, .7)
    c = m - t * 30 + n * 2; porch = oriented(c - t * 14 - n * 14, c + t * 14 - n * 14, c + t * 14 + n * 6, c - t * 14 + n * 6); s.lit(grow(porch, -2.5), 0, 14, 0x84a9ae, 5, 0xc9d3d3); s.slab(porch, 16.4, 0xe9ebea, 1., 0xc9d3d3)
    for u in (-10, -3.4, 3.4, 10):
        q = c + t * u + n * 4.4; s.add(0xe9ebea, _lathe(*q, [(.7, 0), (.6, 11)], s.z, 10), 14.); [s.add(0xe9ebea, _beam((*q, s.z + 10.6), (*(q + t * dx + n * dy), s.z + 15.6), .3), 9.) for dx, dy in ((-3, 1), (3, 1), (-3, -5), (3, -5))]
