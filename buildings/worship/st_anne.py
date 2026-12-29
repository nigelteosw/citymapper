"""St Anne's Church."""
import math
from ..catalogue import place_of_worship
from ..kit.layouts import nave
from ..kit.shapes import _beam, _quad
from ..kit.site import WHITE

GREY = 0xb9bab8


@place_of_worship('w1571089415', 168)
def st_anne(s):
    brick, glass, pale = 0xa65a45, 0x3f78b8, 0xf0f1ef; w, x = 24.6, .06; b = nave(s, w, 8.6, 5.2, 0x8c959c, pale, 6.2, x, -.05, 2 * s.D - 3.4, 'square', glass, verge=pale, wide=1.4, gap=2.4)
    s.front_gable(x, 1, w + 1.2, 9., 5.8, brick, .9, dy=-.9); c = s.at(x, 1, 0, -.9)
    for e in (-1, 1): s.add(pale, _beam(s.P(c, e * (w / 2 + 1), .1, 8.9), s.P(c, 0, .1, 15.1), .9), 20.)
    s.face(x, 1, 0, 5., 12.8, 6.4, pale, out=-.3, dy=0); s.face(x, 1, 0, 5.3, 12.4, 5.6, glass, out=-.2); q = s.at(x, 1, 0, -.1)
    s.add(pale, [(s.P(q, -1.9, 0, 8.4), s.P(q, 1.9, 0, 8.4), s.P(q, 0, 0, 11.6))], 8.); s.face(x, 1, 0, 6., 7.8, 2.2, WHITE, out=0)
    for i in range(-3, 4): s.add(pale, _beam(s.P(q, i * .55, .02, 11.7), s.P(q, i * .8, .02, 12.5 - abs(i) * .12), .14), 5.)
    for u in (-9.8, -7.6, -5.4, 5.4, 7.6, 9.8): s.face(x, 1, u, .8, 10.6 - abs(u) * .25, 1.5, glass, out=-.35); s.face(x, 1, u, 5.2, 5.5, 1.6, pale, out=-.3)
    for i in range(10):                                                            # barrel canopy over the entrance
        a, b_ = [math.pi * k / 10 for k in (i, i + 1)]; P = lambda t, v: s.P(c, 3.6 * math.cos(t), v, 3.8 + 2.4 * math.sin(t)); s.add(WHITE, _quad(P(a, .4), P(b_, .4), P(b_, 7.4), P(a, 7.4)))
        s.add(GREY, [(s.P(c, 0, 7.3, 3.8), P(a, 7.3), P(b_, 7.3))])
    s.box(s.square(x, 1, 15, 5.4, dy=2.2), 3.4, 3.9, WHITE)
    for u in (-7, -3.6, 3.6, 7): s.add(WHITE, _beam(s.P(c, u, 5.4, -1), s.P(c, u, 5.4, 3.5), .45), 8.)
    t = 4.6; u = -w / 2 - 3.; k = s.at(x, 1, u, -3.); s.box(s.square(x, 1, t, None, u, -3.), -1, 23., pale)      # tower of pale panels with tall blue points
    for f0, f1 in ((s.f, s.r), (-s.f, s.r), (s.r, s.f), (-s.r, s.f)):
        o = k + f0 * (t / 2 + .07); L = lambda a, h: (*(o + f1 * a), s.z + h); s.add(glass, [(L(-1.7, 1.5), L(1.7, 1.5), L(0, 20.5))], 12.); s.add(pale, [q for h in (6, 10.5, 15) for q in _beam(L(-2.3, h), L(2.3, h), .22)], 8.)
    s.cross(x, 1, 23., 5.2, WHITE, .5, u, -3.)
