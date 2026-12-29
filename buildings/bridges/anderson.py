import math
import numpy as np
import shapely
from ..catalogue import bridge
from ..kit.bridge import _chain, _path, _up
from ..kit.shapes import _beam, _lathe, _solid


@bridge('Anderson Bridge', 1910, 'Singapore River', wide=14.)
def anderson(p, w, T):
    """1910: steel bowstring trusses between rusticated stone gateways."""
    s, q, t, n = _path(p, 4.4); L = s[-1]; steel, stone = [], []; W = w / 2 + 1.; m = len(s) - 1; h = lambda i: 1.5 + 7.5 * math.sin(math.pi * (.06 + .88 * i / m))
    for o in (-W, 0., W) if w > 12 else (-W, W):
        steel += _chain([_up(q[i], n[i], o, h(i)) for i in range(m + 1)], .6) + _chain([_up(q[i], n[i], o, .2) for i in range(m + 1)], .6)
        for i in range(1, m): steel += _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, h(i)), .3)
        for i in range(m): a, b = (i, i + 1) if i >= m / 2 else (i + 1, i); steel += _beam(_up(q[a], n[a], o, h(a)), _up(q[b], n[b], o, .3), .2)
    for i in range(3, m - 2, 2): steel += _beam(_up(q[i], n[i], -W, h(i)), _up(q[i], n[i], W, h(i)), .35)
    for i in (0, m):
        for o in (-W, W):
            k = [q[i, :2] + n[i] * (o + a) + t[i] * b for a, b in ((-1.3, -1.5), (1.3, -1.5), (1.3, 1.5), (-1.3, 1.5))]; g = shapely.Polygon(k); z = q[i, 2]
            stone += _solid(g, z - 4, z + 6.4) + _solid(shapely.buffer(g, .35, join_style='mitre'), z + 6.4, z + 7.1) + _lathe(*g.centroid.coords[0], [(1.2, 0), (.6, 1.4), (0, 1.9)], z + 7.1, 8)
    return [(0xe3e6e4, np.array(steel), 5.), (0xcfc4ae, np.array(stone), 10.)]
