"""Toa Payoh Methodist Church."""
import math
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import WHITE


@place_of_worship('r13734590', 101, 22.)
def toa_payoh_methodist(s):
    m = 0x7a4650; g = s.fit(.4); s.lit(g, -1, 14, 0xe9e4e2, 4); w = 26.
    for h in (4., 8., 12.): s.box(shapely.buffer(g, .15, join_style='mitre'), h, h + .5, m, 0xc6c2b8)
    s.box(s.square(0, .72, w, 14), -1, 16.5, 0xece8e6); c = s.at(0, .72, 0, 7.1); s.add(0xece8e6, s._opening(lambda u, h: s.P(c, u, 0, h), w / 2, 10, 20, 'arch')); s.add(m, [t for i in range(16) for t in _beam(s.P(c, w / 2 * math.cos(math.pi * i / 16), .1, 11 + 9.5 * math.sin(math.pi * i / 16)), s.P(c, w / 2 * math.cos(math.pi * (i + 1) / 16), .1, 11 + 9.5 * math.sin(math.pi * (i + 1) / 16)), .7)])
    for i, u in enumerate((-8.4, -4.2, 0, 4.2, 8.4)): s.face(0, .72, u, 4.6, 16.4 - abs(u) * .3, 3.4, 0x4c6f64 if i != 2 else m, 'arch', 7.3); s.face(0, .72, u, 6.6, 9.8, 3.4, 0xcf9455 if i != 2 else m, 'square', 7.4)
    s.cross(0, .72, 9., 7., WHITE, .5, dy=7.6)
