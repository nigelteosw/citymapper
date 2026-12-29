"""Waterway Point."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import bush, clean, grow, hanging, word


@mall('w301736937', 20., 15., floors=0, year=2016)
def waterway_point(s, p):
    """Long decks with planted edges that step round the bay, shops behind glass, and a skin of small blue, white and grey tiles towards the railway."""
    g = clean(s.geom, .3); up = 0xe4e2dc; bay = lambda m, n: n[1] > .1 and m[1] > 43170; s.lit(grow(g, -2.2), 0, 15, 0x5e7480, 5, 0xc3c4bc)
    for h, o in ((5.4, .6), (10.2, .1), (15, -.5)): s.band(g, h - 1.2, h, o, up, 26.); hanging(s, grow(g, o), h, 2.6, (.3, 1.), bay)
    s.panels(g, 5.6, 14, 2.2, 1.7, (0x2f6f9a, 0x5b95b5, 0xd9dcdc, 0xb4babd, 0x8fa3ae, 0xe6e6e2, 0x1f4f78), .1, 1., .05, lambda m, n: not bay(m, n), fine=12.)
    s.cols(g, 0, 4.4, 9., .45, up, 1.2); s.rail(g, 15)
    for a, b, n in s.run(grow(g, -3.4), 5.): q = a + (b - a) * s.rng.uniform(.2, .8); s.add(0x5f8a45, bush(*q, s.z + 15, s.rng.uniform(1.1, 2.1), s.rng.uniform(1.4, 3.2), 6), 16.)
    a, b, n = max((r for r in s.run(g, 200., lambda m, n: m[0] > 35720 and m[1] > 43190 and n[0] < -.5)), key=lambda r: np.hypot(*(r[1] - r[0]))); word(s, 'WATERWAY POINT', (a + b) / 2, n, 10.8, 3.4, 0x3f78e0, 1.4)
