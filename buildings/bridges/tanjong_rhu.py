import numpy as np
import shapely
from ..catalogue import bridge
from ..kit.bridge import _chain, _path, _up
from ..kit.shapes import _beam, _solid


@bridge('Tanjong Rhu Footbridge', 1998, 'Geylang River', wide=4., level=6.5)
def suspension(p, w, T):
    """Tanjong Rhu: two white portal masts, sagging main cables and close hangers."""
    s, q, t, n = _path(p, 3.); L = s[-1]; mast, cable = [], []; W = 2.6; tw = (.2, .8); H = 14.
    def sag(x):
        u = x / L
        if u < tw[0]: return 1 + (H - 1) * u / tw[0]
        if u > tw[1]: return 1 + (H - 1) * (1 - u) / (1 - tw[1])
        return 2.2 + (H - 2.2) * ((u - .5) / (tw[1] - .5)) ** 2
    for o in (-W, W):
        cable += _chain([_up(q[i], n[i], o, sag(s[i])) for i in range(len(s))], .24)
        for i in range(len(s)): cable += _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, sag(s[i])), .07)
    for u in tw:
        i = int(u * (len(s) - 1)); a, b = [_up(q[i], n[i], o, H + .5) for o in (-W, W)]
        for o in (-1, 1): mast += _beam((*(q[i, :2] + n[i] * o * (W + 1.2)), -4.), _up(q[i], n[i], o * W, H + .6), .85)
        mast += _beam(a, b, .6) + _beam(_up(q[i], n[i], -W, 9), _up(q[i], n[i], W, 9), .5) + _solid(shapely.Point(q[i, :2]).buffer(4, quad_segs=3), -4, .8)
    return [(0xe9ebea, np.array(mast), 10.), (0xc9ced0, np.array(cable), 2.)]
