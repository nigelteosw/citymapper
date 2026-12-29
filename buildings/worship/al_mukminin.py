"""Al-Mukminin Mosque."""
import math
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.temples import wing


@place_of_worship('w304104734', 128)
def al_mukminin(s):
    F, grey, dark = 128., 0xc6cbce, 0x3d4247; c = np.array([17773.3, 35710.3]); n = 12; R = 18.8; P = lambda a, r, h: (*(c + r * np.array([math.cos(a), math.sin(a)])), s.z + h)
    s.lathe(c, [(15.4, -1.5), (15.4, .6), (12.4, 7.6)], 0, dark, 24); s.solid.append(shapely.Point(c).buffer(15.2))
    for i in range(n):                                                             # a tent of folded plates: peaks between, valleys on the struts
        a, m, b = (2 * math.pi * (i + k) / n for k in (0, .5, 1)); top = P(0, 0, 14.4)
        s.add(grey, [(top, P(a, R, 5.8), P(m, R + .8, 10.6)), (top, P(m, R + .8, 10.6), P(b, R, 5.8))]); s.add(0xe4e6e6, [t for p, q in ((P(a, R, 5.5), P(m, R + .8, 10.3)), (P(m, R + .8, 10.3), P(b, R, 5.5))) for t in _beam(p, q, .8)]); s.add(0xe4e6e6, _beam(P(a, 15.2, -1.), P(a, R, 5.6), .7)); s.add(0xaeb4b7, _beam(top, P(m, R + .8, 10.65), .2), 10.)
    t = wing(s, 17792, 35686, 38, 15, F); t.box(t.geom, -1.5, 19.6, 0x9a9da0, 0x6b7073); t.box(t.square(0, 1, 38, .5), 4.2, 20.6, 0x8e9194); t.face(0, 1, 0, 5., 19.8, 36.4, 0x2f3744, 'square', .3)
    for i in range(16):                                                            # white star lattice over dark glass
        for j in range(6): u, h = -17.1 + 2.28 * i, 6.2 + 2.45 * j; q = lambda a, b: t.P(t.at(0, 1), u + a, .42, h + b); t.add(0xe6e8e8, _beam(q(-1.1, -1.2), q(1.1, 1.2), .16) + _beam(q(-1.1, 1.2), q(1.1, -1.2), .16) + _beam(q(-1.14, -1.2), q(1.14, -1.2), .14), 5.)
    p = wing(s, 17808, 35704, 1, 1, F); c = p.c; p.tower(0, 0, 1.9, [(33., .92)], 0xd6dada, ('spire', 3., 0x8e9194), 4, None, None)
    for k in range(11): [p.add(0x8a9094, [(p.P(c, u - .75, o, 2. + 2.9 * k), p.P(c, u + .75, o, 2. + 2.9 * k), p.P(c, u, o, 4.4 + 2.9 * k))], 8.) for u, o in ((0, 1.02), (0, -1.02))]
    c = np.array([17800.5, 35715.]); s.lathe(c, [(8.6, -1.5), (8.6, 3.4)], 0, 0x8f9a9e, 24); s.lathe(c, [(9.4, 0), (9.4, 13.2)], 3.4, 0xa9bcc0, 24); s.lathe(c, [(9.4, 0), (9.5, 1.6), (9.2, 1.6), (9.2, 0), (0, 0)], 16.6, 0xc6d2d4, 24); [s.lathe(c, [(9.5, 0), (9.5, .22)], h, 0xe4e8e8, 24, 8.) for h in (3.4, 6.7, 10., 13.3, 16.5)]; s.solid.append(shapely.Point(c).buffer(8.4))
