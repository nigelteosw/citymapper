import math
import numpy as np
from ..catalogue import landmark
from ..kit.shapes import _lathe


@landmark('w261191086', high=60., year=2011)
def lotus(geom, z):
    c = np.array(geom.centroid.coords[0]); out, K, N = [], 8, 10
    for i in range(N):
        az = 2 * math.pi * (i + .5) / N; d = np.array([math.sin(az), math.cos(az)]); s = np.array([d[1], -d[0]])
        k = .5 + .5 * math.cos(az - math.radians(315)); H, R = 27 + 33 * k ** 1.3, 40 - 5 * k
        ring = []
        for j in range(K + 1):
            t = j / K; r = 5 + (R - 5) * math.sin(t * math.pi / 2); hh = 6 + (H - 6) * (1 - math.cos(t * math.pi / 2)) ** .9
            w = min(2 * math.pi * r / N * .97, 15 - 3 * t) / 2; th = 1.5 + 7 * t * (1 - .35 * t)
            o = c + d * r; n = c + d * max(r - th, 1.)
            ring.append([np.r_[o - s * w, z + hh], np.r_[o + s * w, z + hh], np.r_[n + s * w * .8, z + hh + 1.2 * t], np.r_[n - s * w * .8, z + hh + 1.2 * t]])
        for a, b in zip(ring[:-1], ring[1:]):
            for q in range(4): e = (q + 1) % 4; out += [(a[q], a[e], b[e]), (a[q], b[e], b[q])]
        t = ring[-1]; out += [(t[0], t[1], t[2]), (t[0], t[2], t[3])]
    stem = _lathe(c[0], c[1], [(9, 0), (7, 4), (9, 10), (0, 11)], z)
    return [(0xe8e5df, np.array(out)), (0x6f7f88, np.array(stem))]
