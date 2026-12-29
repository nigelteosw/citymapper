"""Central Sikh Temple."""
import math
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _quad
from ..kit.site import GOLD, ROUND
from ..kit.temples import wing


@place_of_worship('w700265587', 129)
def central_sikh(s):
    F, w, blue, glass = 129., 0xf0f0ee, 0x2f4c86, 0x4f9a8a; t = wing(s, 31027.5, 33451.5, 23, 34, F)
    t.box(t.geom, -1.5, 12.5, w, 0xc4c6c6); t.box(shapely.buffer(t.geom, .3, join_style='mitre'), 11.8, 12.3, 0xdadada)
    for x, y in ((-1, 1), (1, 1), (-1, -1), (1, -1)):                              # a small domed kiosk on each corner
        t.box(t.square(x * .88, y * .9, 4.2), -1.5, 13., w); c = t.at(x * .88, y * .9); [t.box(t.square(x * .88, y * .9, .7, .7, a * 1.5, b * 1.5), 13., 15.6, w) for a in (-1, 1) for b in (-1, 1)]; t.box(t.square(x * .88, y * .9, 4.6), 15.6, 16., w); t.dome(x * .88, y * .9, 1.8, 16., w, 'round', 0., w, 1.7, False); t.lathe(c, [(1.2, 0), (.3, .8), (.1, 2.), (0, 2.)], 17.2, GOLD, 8, 8.)
    t.box(t.square(0, 1, 15.5, 1.4), -1.5, 13.4, w); n = 7                          # the scalloped front with its name in blue
    for i in range(n): u = (i - 3) * 1.9; t.face(0, 1, u, 12.4, 13.4 + 2.2 * math.cos(u / 7.4 * 1.3), 2.2, w, 'arch', .75); t.face(0, 1, u, 12.4, 13.4 + 2.2 * math.cos(u / 7.4 * 1.3), 2.2, w, 'arch', .6, back=True)
    t.face(0, 1, 0, 13., 13.8, 7.6, blue, 'square', .82); t.face(0, 1, 0, 10.7, 12., 2., GOLD, 'arch', .85)
    for u in (-5., 0, 5.): t.face(0, 1, u, 5.7, 10., 3., blue, 'arch', .8); t.face(0, 1, u, 6.1, 9.4, 2.2, w, 'arch', .84); t.face(0, 1, u, 6.4, 8.9, 1.7, glass, 'square', .88); t.face(0, 1, u, 1.4, 3.6, 2.6, glass, 'square', .8)
    t.box(t.square(0, 1, 15.6, 1.9), 4.6, 4.95, blue)
    for e in (-1, 1):
        for v in (-.55, -.15, .25, .6): q = t.at(e, v); g = lambda a, h, o=.12: (*(q + t.f * a + t.r * e * o), t.z + h); [t.add(rgb, t._opening(lambda a, h, o=o: g(a, h, o), ww, h0, h1, 'arch'), 5.) for rgb, ww, h0, h1, o in ((blue, 1.4, 5.7, 10., .1), (glass, 1., 6.2, 9.4, .16), (glass, 1.1, 1., 3.6, .1))]
    c = t.at(0, .28); t.lathe(c, [(8.6, 0), (8.6, 3.4)], 12.5, w, 16); [t.lathe(c, [(8.7, 0), (8.7, .4)], 12.5 + k, blue if k else w, 16, 10.) for k in (0, 3.)]
    for i in range(16): a = (i + .5) * math.pi / 8; d = np.array([math.cos(a), math.sin(a)]); q = np.array([-d[1], d[0]]); m = c + d * 8.55; t.add(0x59646a, _quad(*[(*(m + q * u), t.z + h) for u, h in ((-.8, 13.2), (.8, 13.2), (.8, 15.1), (-.8, 15.1))]), 6.)
    t.lathe(c, [(9.1 * a, 7.6 * b) for a, b in ROUND], 15.9, w, 24); t.lathe(c, [(9.2, 0), (8.9, 1.7), (8.86, 1.7)], 15.9, GOLD, 24); t.lathe(c, [(2.8, 0), (1.5, .9), (.5, 1.8), (.7, 2.3), (.2, 3.2), (0, 5.)], 23., GOLD, 12)
    t = wing(s, 31010, 33468, 24, 14, F); t.box(t.geom, -1.5, 9.6, w, 0x5f8088); [t.windows(t.geom, h, h + 1.9, 2., 1.4, glass, 'square') for h in (1, 4.6)]
    t = wing(s, 30999.5, 33475, 23, 12, F); t.lit(t.geom, -1.5, 19., 0xeceeee, 5, 0xe8e8e6); t = wing(s, 30990, 33481.5, 22, 11, F); t.box(t.geom, -1.5, 8., 0x8fa8a4, 0x4f7a78)
    p = wing(s, 31037, 33432.5, 1, 1, F); p.lathe(p.c, [(.28, -1.5), (.2, 21.)], 0, 0xe0b53a, 8, 14.); p.lathe(p.c, [(.5, 0), (.5, .9), (0, 1.4)], 21., GOLD, 8, 8.)
