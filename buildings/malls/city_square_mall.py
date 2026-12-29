"""City Square Mall."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, cut, grow, oriented, word
from ..kit.shapes import _quad


@mall('w102429452', 310., 40., floors=0, year=2009)
def city_square_mall(s, p):
    """A wide curved glass front under two sweeping roofs, a glass box in a brown stone frame beside it, a pale mesh car park with the four coloured petals, and dark walls round an open corner at the back."""
    g = clean(s.geom, .3); n = np.array([-.76, .65]); t = np.array([-n[1], n[0]]); o = np.array([30550., 32665.]); at = lambda u, v: o + t * u + n * v; zone = lambda u0, u1, v0, v1: clean(shapely.intersection(g, oriented(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1))), .3)
    front = lambda m, k: k @ n > .5; s.lit(grow(g, -1.4), 0, 6, 0x5d5a57, 6, 0xb9b9b4); s.box(grow(g, -.3), 5.4, 30, 0x5b5f63, 0xb9b9b4); s.panels(g, 5.4, 30, 3.6, 2.4, (0x5b5f63, 0x666a6e, 0x52565a), .06, 1., .08, lambda m, k: not front(m, k), fine=14.); s.band(g, 29.6, 31, .3, 0x74787b)
    U = [at_ @ t - o @ t for at_ in shapely.get_coordinates(g) if (at_ - o) @ n > -12]; lo, hi = min(U), max(U); L = hi - lo; w = lambda x: lo + L * x
    glass = lambda poly, h0, h1, frame, rgb=0x5f8fae: (s.lit(poly, h0, h1, rgb, 5, 0xb9b9b4), [s.band(poly, h, h + .5, .15, frame, 20.) for h in np.arange(h0 + 4, h1, 4.6)])
    car = zone(w(-.2), w(.26), -60, 40); box = zone(w(.66), w(1.2), -34, 40); mid = zone(w(.22), w(.7), -40, 40)
    s.box(grow(car, .2), 6, 33, 0xc3c7c8, 0xb9b9b4); s.panels(grow(car, .2), 6, 33, 2.4, 1.5, (0xcfd3d4, 0xbcc1c2, 0xd9dcdc), .1, 1., .14, front)
    glass(grow(box, .3), 6, 27, 0x9a7462); s.band(box, 25.6, 28, .9, 0x9a7462, 26.); s.band(box, 5.6, 7.2, .9, 0x9a7462, 26.); s.cols(box, 0, 6, 9., .8, 0x9a7462, .4, front)
    c = np.linspace(-1, 1, 13); bow = lambda k, depth, v0: oriented(*[at(w(.46) + x * L * k, v0 + depth * (1 - x * x)) for x in c], at(w(.46) + L * k, -34), at(w(.46) - L * k, -34)); base = max((q - o) @ n for q in shapely.get_coordinates(mid)) - 5.
    a, b = bow(.25, 3., base + 3), bow(.24, 4., base - 4); glass(a, 6, 31, 0xa9b4b9); glass(b, 30, 38, 0xa9b4b9)
    for q, h, d in ((bow(.33, 6., base - 1), 40.4, 1.4), (bow(.27, 4., base + 4.4), 31.6, .8)): s.slab(q, h, 0xd7d9d5, d, 0xc6c8c3)
    k = at(w(.12), max((q - o) @ n for q in shapely.get_coordinates(car))); m = k; f = lambda u, v, h: (*(m + t * u + n * v), s.z + h)
    for u, h, rgb in ((-5.4, 25.6, 0xe0379a), (-2.8, 25.9, 0x3fae5a), (-5.1, 22.9, 0x35a7dd), (-2.4, 23.2, 0xf2b632)): s.add(rgb, _quad(f(u - 1.3, .8, h - 1.1), f(u + 1.1, .8, h - 1.4), f(u + 1.4, .8, h + 1.1), f(u - 1.1, .8, h + 1.4)), 16.)
    word(s, 'CITY', m + t * 3.2, n, 26, 1.7, 0x4a4d50, .8); word(s, 'SQUARE', m + t * 4.3, n, 23.8, 1.7, 0x4a4d50, .8); word(s, 'MALL', m + t * 3.2, n, 21.6, 1.7, 0x4a4d50, .8)
    v = np.array([30591., 32566.]); e = clean(shapely.intersection(g, shapely.Point(v).buffer(22, quad_segs=1)), .3)                       # the open corner
    for h in (12, 18, 24): s.band(e, h, h + 1., .8, 0xd8b98c, 20.)
    s.lit(grow(e, .5), 6.4, 28, 0xc7a878, 5, 0xb9b9b4); s.band(e, 28, 31.4, 1., 0x3f4347, 26.); s.box(cut(g, 30600, 32600, 30655, 32665), 30, 36, 0x74787b, 0xb9b9b4)
