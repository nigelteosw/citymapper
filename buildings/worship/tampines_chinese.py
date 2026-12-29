"""Tampines Chinese Temple."""
import math
import numpy as np
from ..catalogue import place_of_worship
from ..kit.shapes import _quad
from ..kit.temples import gateway, wing

OTILE = 0xc8743a
RED = 0xa8433a


@place_of_worship('w487949890', 180.)
def tampines_chinese(s):
    F, pink, white = 180., 0xd9a094, 0xe9e5dc; t = wing(s, 40941.5, 37543.5, 34, 21, F); t.palace(0, 0, 31, 18, 5.6, OTILE, 0x6f9a86, white, 2, 2.8, RED, tip=1.8, run=2.2, dragons=True)
    s.box(s.square(0, 0, 60, 19), -1.5, 5.2, white, 0x5a6064)
    for e in (-1, 1):
        t = wing(s, 40941.5 + e * 26.5, 37543.5, 8, 22, F); t.box(t.geom, -1.5, 8., pink); t.windows(t.geom, 5.4, 7.2, 1.8, 3., 0x4a4f52, 'square'); t._ring(.6, 13, 8, 22, t.c, 8., 2.8, 1.4, OTILE, .9, 0xe0b070)
        t.disc(0, 1, 1.9, 1.7, 0x2f3230, .15)                                      # moon gates in white carved walls
        q = wing(s, 40941.5 + e * 15, 37527.5, 2, 2, F); q.pagoda(0, 0, 2.3, 3, 1.7, OTILE, 0xb9574a, 0xe0b070, 6, .84, 1.4)
    t = wing(s, 40941.5, 37521.5, 52, 13, F); n = 26                               # the striped awning over the forecourt
    for i in range(n):
        A = [t.P(t.at(0, v), -26 + 2. * (i + u), 0, 7.6 + 1.6 * math.cos((abs(v)) * 1.3)) for v in np.linspace(-1, 1, 7) for u in (0, 1)]; [t.add(0xd98a80 if i % 2 else 0xf2efea, [tri for tri in _quad(A[2 * k], A[2 * k + 1], A[2 * k + 3], A[2 * k + 2])] + [tri[::-1] for tri in _quad(A[2 * k], A[2 * k + 1], A[2 * k + 3], A[2 * k + 2])]) for k in range(6)]
    for u in np.linspace(-.98, .98, 6): [t.lathe(t.at(u, v), [(.16, -1.5), (.16, 8.)], 0, 0xd8d8d4, 6, 8.) for v in (-1, 1)]
    gateway(s, 40941.5, 37510.5, F, OTILE, RED, 15., 7., RED)
