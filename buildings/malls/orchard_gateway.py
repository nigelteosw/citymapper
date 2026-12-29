"""Orchard Gateway."""
import math
import numpy as np
from ..catalogue import mall
from ..kit.mall import clean
from ..kit.shapes import _beam, _quad


@mall('w182822197', 14., 91., floors=0, year=2014)
def orchard_gateway(s, p):
    """Dark glass towers with thin silver lines at every floor, joined by a round green glass bridge that crosses Orchard Road."""
    G = lambda k: clean(p['w13447944' + k], .15)
    for k, h, f in (('78', 91, 23), ('79', 78, 20), ('80', 78, 20), ('81', 51, 13), ('82', 37, 9), ('83', 37, 9)):
        g = G(k); s.lit(g, 0, h, 0x3f4f5a if k != '82' else 0x59666d, f, 0xa6a8a8)
        for j in range(3, f + 1): s.band(g, h * j / f - .35, h * j / f, .25, 0xaeb6ba, 30.)
    d = s.f; a = np.array([28628., 31498.]); b = a + d * 58; r = 3.4; t = np.array([-d[1], d[0]]); ring = lambda q, k: [(*(q + t * r * math.cos(v)), s.z + 15.5 + r * math.sin(v)) for v in np.linspace(0, 2 * math.pi, 17)[:-1]]
    for i in range(20):
        A, B = ring(a + d * 2.9 * i, 0), ring(a + d * 2.9 * (i + 1), 0); s.add(0x5f8a7c if i % 2 else 0x6a9587, [x for j in range(16) for x in _quad(A[j], A[(j + 1) % 16], B[(j + 1) % 16], B[j])], 30.); s.add(0xc9d2cf, [x for j in range(16) for x in _beam(A[j], A[(j + 1) % 16], .16)], 7.)
    s.add(0x4e7568, [(A0, C0, D0) for q in (b,) for C in (ring(q, 0),) for A0, C0, D0 in zip([(*q, s.z + 15.5)] * 16, C, C[1:] + C[:1])]); s.add(0xc7cbca, _beam((*(b - d * 1.5), s.z), (*(b - d * 1.5), s.z + 12.4), 1.4))
