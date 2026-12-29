"""Elim Church Assembly Of God."""
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _edges, _quad
from ..kit.site import WHITE


@place_of_worship('w454199804', 134)
def elim(s):
    g = s.fit(.3); s.lit(g, -1, 18, 0xe9ecee, 5); f = shapely.intersection(shapely.buffer(s.geom, .1), s.rect(-1.1, 1.1, .86, 1.1)); f = max(shapely.get_parts(f), key=shapely.area); s.box(f, 0, 20, WHITE)
    for a, b in _edges(shapely.simplify(f, .3)):
        m = (a + b) / 2
        if (m - s.c) @ s.f < s.D * .88: continue
        L = np.hypot(*(b - a)); n = max(int(L // 2.6), 1); t = (b - a) / L; o = np.array([t[1], -t[0]]) * .1
        for i in range(n):
            q = a + t * L * (i + .5) / n + o; w = L / n * .4; e = lambda u, h: (*(q + t * u), s.z + h); s.add(0x3b6f93, _quad(e(-w, 15.6), e(w, 15.6), e(w, 18.6), e(-w, 18.6)), 6.)
            for j in range(5): s.add((0x3f7f8f, 0x8f5a72, 0x5b8a57, 0xb58a45, 0x46609a)[(i * 2 + j) % 5], _quad(e(-w, 4 + j * 2.1), e(w, 4 + j * 2.1), e(w, 6.1 + j * 2.1), e(-w, 6.1 + j * 2.1)), 6.)
