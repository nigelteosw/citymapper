"""Sengkang Methodist Church."""
import math
from ..catalogue import place_of_worship
from ..kit.shapes import _quad


@place_of_worship('w302094301', 210, 27.)
def sengkang_methodist(s):
    g = s.fit(.4); s.lit(g, -1, 15.5, 0xd8b76e, 4); m = 0xb5babe; w, d = 2 * s.A * .46, 2 * s.D * .86; c = s.at(.36, -.05); n = 10; s.box(s.square(.36, -.05, w, d), 5, 16, m)
    p = [(w / 2 * math.cos(math.pi * i / n), 16 + 8.5 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for a, b in zip(p[:-1], p[1:]): s.add(m, _quad(s.P(c, a[0], -d / 2, a[1]), s.P(c, a[0], d / 2, a[1]), s.P(c, b[0], d / 2, b[1]), s.P(c, b[0], -d / 2, b[1]))); s.add(0xa4a9ad, [(s.P(c, 0, e * d / 2, 16), s.P(c, a[0], e * d / 2, a[1]), s.P(c, b[0], e * d / 2, b[1])) for e in (-1, 1)])
    s.box(s.square(-.22, .82, 7., 5.), -1, 20., 0x6b6e73); s.cross(-.22, .82, 13.4, 4., 0x4466a0, .5, dy=2.7); s.box(s.square(.02, .5, 5, 10), 0, 18, 0x7fa49a)
