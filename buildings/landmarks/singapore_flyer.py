import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam


@landmark('w230082125', high=165., year=2008)
def flyer(geom, z):
    box = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]
    e = max((box[1] - box[0], box[2] - box[1]), key=lambda v: np.hypot(*v)); e = e / np.hypot(*e); s = np.array([-e[1], e[0]])
    c = box.mean(0); R, hub = 75., 90.
    P = lambda r, t, o=0.: np.r_[c + e * r * math.cos(t) + s * o, z + hub + r * math.sin(t)]
    rim, cap, N = [], [], 56
    for i in range(N):
        a, b = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N
        for o in (-1.6, 1.6): rim += _beam(P(R - 2, a, o), P(R - 2, b, o), .9)
        rim += _beam(P(R - 2, a, -1.6), P(R - 2, a, 1.6), .5)
        if i % 2 == 0:
            rim += _beam(P(1.5, a), P(R - 2, a), .22)
            q = P(R + 1.5, a); cap += _beam(q - np.r_[s * 3.5, 0], q + np.r_[s * 3.5, 0], 4.)
    rim += _beam(P(0, 0, -9), P(0, 0, 9), 4.)
    for o in (-1, 1):
        for k in (-1, 1): rim += _beam(P(0, 0, 8. * o), np.r_[c + e * 11 * k + s * 15 * o, z], 2.6)
    return [(0xe9ebec, np.array(rim)), (0x5b6a75, np.array(cap))]
