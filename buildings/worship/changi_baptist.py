"""Changi Baptist Church."""
import math
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import GLASS, WHITE


@place_of_worship('w293110163', 197)
def changi_baptist(s):
    m = 0xdfe8dc; s.box(s.fit(.2), -1, 7., m); s.windows(s.fit(.2), 4.4, 6., 1.5, 2., GLASS, 'square'); s.hip(s.fit(.2), 7., 1.4, 0x9fa8a4, .5, .3); c = s.at(.2, 1); a = [math.pi * k / 10 for k in range(11)]; pts = [(1.9, 1.)] + [(1.9 * math.cos(t), 8 + 1.9 * math.sin(t)) for t in a] + [(-1.9, 1.)]
    s.add(0x2f4aa0, [t for p, q in zip(pts[:-1], pts[1:]) for t in _beam(s.P(c, p[0], .5, p[1]), s.P(c, q[0], .5, q[1]), .7)]); s.face(.2, 1, 0, 1, 9.4, 3.2, 0x5d86b0, 'arch', .3); s.cross(.2, 1, 6.2, 2.6, WHITE, .25, dy=.7)
