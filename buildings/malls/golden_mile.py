"""Golden Mile Complex."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import bush, clean, grow
from ..kit.shapes import _beam, _quad, _solid


@mall('r14347771', 322., 64., floors=16, year=1973)
def golden_mile(s, p):
    """Terraced flats that lean back from the sea side, a tall bare slab on the road side with yellow stair pods and columns, and grey end towers with a yellow star."""
    K = lambda a: clean(p['w4271334' + a], .1); white, grey, yellow, brown = 0xe2dfd8, 0x9c9a96, 0xd9a02c, 0x6d5f57; pod = max((clean(v, .2) for v in p.values()), key=shapely.area); s.lit(pod, 0, 13.6, brown, 4, 0xa59c93); s.band(pod, 11.6, 13., .25, yellow); s.band(pod, 13., 14.2, .25, brown)
    for a, b, n in s.run(pod, 6., lambda m, n: abs(n @ s.f) > .7): c = (a + b) / 2; t = (b - a) / np.hypot(*(b - a)); s.add(0xcfcac0, [(tuple((*(c + n * .2), s.z + 9.2)), *((*(c + n * .2 + t * 1.3 * math.cos(v)), s.z + 9.2 + 1.3 * math.sin(v)) for v in (w, w + .5236))) for w in np.arange(12) * .5236], 10.)
    top = {'52': 20, '61': 23, '55': 27, '59': 30, '54': 34, '60': 37, '56': 40, '57': 44, '53': 47, '58': 51}
    for k, h in top.items():                                                           # one terrace a floor: glass behind, white parapet, plants
        g = K(k); s.lit(grow(g, -.2), 14, h, 0x8b8378, 12, 0xb7b1a6); f = lambda m, n: n @ s.f < -.7; s.slab(grow(g, .3), h + .1, white, .6)
        for a, b, n in s.run(grow(g, .3), 8., f):
            s.add(white, _quad((*a, s.z + h), (*b, s.z + h), (*b, s.z + h + 1.), (*a, s.z + h + 1.))); s.add(white, _beam((*a, s.z + h - 2.8), (*(a - n * 1.5), s.z + h + .2), .35), 14.)
            if s.rng.random() < .6: c = a + (b - a) * s.rng.uniform(.2, .8); s.add(0x5f8a4b, bush(*(c - n * .7), s.z + h + .8, s.rng.uniform(.6, 1.1), .7, 5), 8.)
    g = K('62'); road = lambda m, n: n @ s.f > .7; s.lit(grow(g, -2.4), 14, 50, 0x857d73, 12, 0xb7b1a6); s.lit(g, 14, 30, white, 5, 0xb7b1a6)
    for h in (17.4, 20.6, 23.8, 27, 30.2): s.band(g, h - .9, h, .35, white, 26.)
    for h in (33.5, 37, 40.5, 44): s.slab(grow(g, -1.2), h, white, .5)
    s.box(g, 48, 57, 0xc9c4ba, 0xb7b1a6); s.band(g, 56.2, 57.2, .15, yellow)
    for i, (a, b, n) in enumerate(s.run(g, 6.2, road)):
        s.add(yellow, _beam((*(a - n * .4), s.z + 30), (*(a - n * .4), s.z + 48), .7)); c = (a + b) / 2 + n * .12; t = (b - a) / np.hypot(*(b - a)); s.add(0x4c5052, [((*c, s.z + 53.4), *((*(c + t * 1.1 * math.cos(v)), s.z + 53.4 + 1.1 * math.sin(v)) for v in (w, w + .628))) for w in np.arange(10) * .628], 10.)
        if i % 4 == 2:
            for j in range(4): q = a - n * (.2 + j * .5) + t * j * 1.4; s.add(yellow, _solid(shapely.Polygon([q - t * 1.5 - n, q + t * 1.5 - n, q + t * 1.5 + n * (2.4 - j * .5), q - t * 1.5 + n * (2.4 - j * .5)][::-1]), s.z + 46.5 - j * 3.4, s.z + 51 - j * 3.4))
    for o, h in (('w1077996306', 61), ('w1077996307', 64)):
        if o not in p: continue
        g = clean(p[o], .1); s.box(g, 0, h, grey, 0x8c8a86)
        for a, b, n in s.run(g, 99.):
            if np.hypot(*(b - a)) < 6: continue
            c = (a + b) / 2 + n * .2; t = (b - a) / np.hypot(*(b - a)); s.add(yellow, [x for v in np.arange(5) * 1.2566 + 1.5708 for x in _beam((*(c + t * .9 * math.cos(v)), s.z + h - 6 + .9 * math.sin(v)), (*(c + t * 2.5 * math.cos(v)), s.z + h - 6 + 2.5 * math.sin(v)), .8)], 14.)
