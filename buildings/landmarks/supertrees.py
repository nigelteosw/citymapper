import math
import numpy as np
from ..kit.shapes import _beam, _lathe


def supertree(cx, cy, R, H, z):
    t = max(1.3, H * .055)
    trunk = _lathe(cx, cy, [(t * 1.5, 0), (t, H * .12), (t * .9, H * .55), (t * 1.2, H * .74)], z, 14)
    bowl = _lathe(cx, cy, [(t * 1.2, H * .74), (R * .3, H * .84), (R * .5, H * .9), (0, H * .89)], z, 16)
    rods = []; N = 28 if R > 9 else 20; P = lambda r, h, a: (cx + r * math.cos(a), cy + r * math.sin(a), z + h)
    prof = [(t * 1.25, H * .5), (t * 1.6, H * .72), (R * .42, H * .87), (R * .74, H * .955), (R, H)]
    for i in range(N):
        a = 2 * math.pi * i / N; fork = math.pi / N
        for (r0, h0), (r1, h1) in zip(prof[:-1], prof[1:]):
            if r1 == R:                                                    # branches fork at the rim
                for e in (-.5, .5): rods += _beam(P(r0, h0, a), P(r1, h1, a + e * fork), .16)
            else: rods += _beam(P(r0, h0, a), P(r1, h1, a), .2)
        for r, h in prof[2:]: rods += _beam(P(r, h, a), P(r, h, a + 2 * math.pi / N), .16)
    return [(0x5f7043, np.array(trunk)), (0x7a5566, np.array(bowl)), (0xa06f86, np.array(rods), 6.)]
