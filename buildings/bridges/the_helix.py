import math
import numpy as np
import shapely
import shapely.affinity
from ..catalogue import bridge
from ..kit.bridge import _chain, _path, _up
from ..kit.shapes import _beam, _post, _quad, _solid, _wall


@bridge('The Helix', 2010, 'Marina Bay', wide=6., level=8.5)
def helix(p, w, T):
    """Two counter-turning helices of stainless steel round the walkway, five viewing pods over the bay, splayed legs."""
    s, q, t, n = _path(p, 1.7); tube, glass, pod, leg = [], [], [], []
    at = lambda i, a, r: _up(q[i], n[i], r * math.cos(a), 2.7 + r * math.sin(a))
    for r, turn, k, th in ((5.4, 1, 3, .3), (4.6, -1, 3, .24)):
        for j in range(k): tube += _chain([at(i, turn * s[i] * 2 * math.pi / 34 + j * 2 * math.pi / k, r) for i in range(len(s))], th)
    for i in range(0, len(s), 2): tube += _chain([at(i, a, 5.) for a in np.linspace(0, 2 * math.pi, 13)], .1)
    for i in range(1, len(s) - 2, 2):                                             # shade panels overhead
        for a in (.32, .46): glass += _quad(at(i, a * math.pi, 4.7), at(i + 1, a * math.pi, 4.7), at(i + 1, (a + .12) * math.pi, 4.7), at(i, (a + .12) * math.pi, 4.7))
    for f in (.2, .38, .56, .74):
        i = int(f * len(s)); o = q[i, :2] + n[i] * (9. if n[i][0] > 0 else -9.); g = shapely.affinity.rotate(shapely.affinity.scale(shapely.Point(o).buffer(1, quad_segs=6), 6.5, 8.5), math.degrees(math.atan2(*n[i][::-1])))
        z = q[i, 2]; pod += _solid(g, z - .7, z); tube += _wall(shapely.difference(g, shapely.buffer(g, -.12)), z, z + 1.1)
        for e in (-1, 1):
            for k in (-1, 1): foot = (*(q[i, :2]), -3.); leg += _beam(foot, _up(np.r_[q[i, :2] + t[i] * 5 * k, z], n[i], 3.6 * e, -.6), .8)
        leg += _post(q[i, :2], 2.6, -4., .6, 12)
    return [(0xc3c9cd, np.array(tube), 3.), (0x9fb3b8, np.array(glass), 3.), (0x8b7e70, np.array(pod), 12.), (0xaeb4b8, np.array(leg), 12.)]
