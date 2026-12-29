"""Abundant Grace Presbyterian Church."""
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.site import GLASS, WHITE

ORANGE = 0xc4744a


@place_of_worship('w158541399', 185)
def abundant_grace(s):
    r = shapely.buffer(shapely.buffer(s.geom, -3), 3, quad_segs=6); s.box(r, -1, 13., 0xe9e6db, 0xb9b7b0); s.parapet(r, 13, 0xe9e6db); c = s.at(.05, 1, 0, 0); o = ORANGE
    s.add(GLASS, [(s.P(c, -5., .6, 0), s.P(c, 5., .6, 0), s.P(c, .7, .6, 14.)), (s.P(c, -5, .6, 0), s.P(c, .7, .6, 14.), s.P(c, -.7, .6, 14.))])
    for e in (-1, 1): s.add(o, _beam(s.P(c, e * 5.6, .6, -1), s.P(c, e * .8, .6, 14.6), 1.3))
    s.add(o, _beam(s.P(c, -4.9, .7, 2.6), s.P(c, 4.9, .7, 2.6), .9) + _beam(s.P(c, -1.2, .6, 14.4), s.P(c, 1.2, .6, 14.4), 1.2)); s.add(WHITE, _beam(s.P(c, -2.9, .8, 7.8), s.P(c, 2.9, .8, 7.8), .4), 8.)
