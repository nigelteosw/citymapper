"""Blessed Sacrament Church."""
import math
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam, _quad

RED = 0xa8493d


@place_of_worship('w478137330', 108, 27.)
def blessed_sacrament(s):
    """1965: a slate roof folded like a tent over a cross-shaped plan, with a tall point over the altar."""
    c = s.at(0, 0); slate, pale = 0x6e8796, 0xd8dde0; n = 24; R = lambda i: ((s.D + .8) if i % 6 == 0 else 17.5 if i % 2 == 0 else 12.5); H = lambda i: (7.5 if i % 6 == 0 else 6.4 if i % 2 == 0 else 1.6); p = [s.P(c, R(i) * math.sin(2 * math.pi * i / n), R(i) * math.cos(2 * math.pi * i / n), H(i)) for i in range(n)]
    m = [s.P(c, (7. if i % 6 == 3 else 5.4) * math.sin(2 * math.pi * i / n), (7. if i % 6 == 3 else 5.4) * math.cos(2 * math.pi * i / n), 13. if i % 2 else 14.8) for i in range(n)]
    for i in range(n): j = (i + 1) % n; s.add(slate if i % 2 else 0x7b94a2, _quad(p[i], p[j], m[j], m[i]))
    for i in range(0, n, 2): s.add(pale, _beam(p[i], m[i], .3), 10.)
    k = [s.P(c, 6.4 * a, 6.4 * b, 12.6) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0))]; top = s.P(c, 0, 0, 27.); s.add(slate, [(k[i], k[(i + 1) % 4], top) for i in range(4)])
    for q in k: s.add(pale, _beam(q, top, .35), 12.)
    s.box(shapely.Point(c).buffer(11.5), -1, 5, 0x8a4b41); s.cross(0, 0, 26.6, 4., RED, .4)
