"""Armenian Church of Saint Gregory the Illuminator."""
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.site import WHITE


@place_of_worship('w172368093', 118., 27.)
def armenian(s):
    """1835, a square plan with a round hall, a columned porch on each side and an octagonal steeple."""
    g = s.fit(.2); s.box(g, -1, 7.6, WHITE, 0xcfcdc6); s.windows(g, 1., 5.4, 1.3, 2.2, 0x6c757b, 'arch'); s.box(shapely.buffer(g, .45, join_style='mitre'), 7., 7.6, WHITE, 0xcfcdc6); s.parapet(g, 7.6, WHITE, 1.); s.lathe(s.at(0, 0), [(8.2, 0), (8.2, 1.8), (7.6, 2.), (0, 3.2)], 7.6, WHITE, 24)
    for k, (x, y) in enumerate(((0, 1), (0, -1), (1, 0), (-1, 0))):
        d = s.f * y + s.r * x; t = np.array([-d[1], d[0]]); p = s.c + d * ((s.D if y else s.A) + .3)
        for i in range(6): s.lathe(p + t * (i - 2.5) * 1.9, [(.45, 0), (.38, .4), (.32, 5.8), (.5, 6.2)], .6, WHITE, 8, 10.)
        q = shapely.Polygon([p + t * a * 5.6 + d * b for a, b in ((-1, -2.5), (1, -2.5), (1, .7), (-1, .7))]); s.box(q, 6.7, 7.7, WHITE)
    s.tower(0, -.05, 6., [(12.5, 1.)], WHITE, None, 4, WHITE); s.tower(0, -.05, 4.9, [(16.5, 1.), (19.4, .84)], WHITE, ('octspire', 8.6, WHITE, 'cross'), 8, WHITE, 'arch', base=12.5)
