"""Leisure Park Kallang."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow, word
from ..kit.shapes import _beam, _quad

BLUE, NAVY, WHITE, STEEL = 0x3f78b4, 0x2b3468, 0xecebe7, 0x8f979b


@mall('w154178431', 336., 27., floors=0, year=2007)
def leisure_park_kallang(s, p):
    """A wall of blue glass, and in front of it leaning volumes in strong colours: yellow, a tall green glass cone, dark red, lime, teal and navy, each with a
    curved face of square panels and a slanting top. A blue blade with the name stands over the corner."""
    g = clean(s.geom, .3); H = 16.5; s.lit(g, 0, H, 0x6fa0cf, 11, 0xb9b3a4); s.band(g, H - .7, H + .5, .35, WHITE, 40.)
    for h in (4.4, 8.4, 12.4): s.band(g, h, h + .5, .12, 0x35506f, 40.)
    for a, b, o in s.run(g, 2.4): m = a + o * .14; s.add(0x4a6078, _beam((*m, s.z + .2), (*m, s.z + H - .7), .12), 7.)                # mullions
    roof = grow(g, -6); s.box(roof, H, H + 3.4, 0xd6d3c9, 0xb0aca0, 40.)
    def volume(x0, x1, deep, high, tones, top=1., foot=1., out=0., lean=0., rows=8, cols=10, glass=False):
        """Between two places along the front, a bowed face. high: its height at the left and the right end; top and foot: how wide it is there against the middle;
        out: how far it stands off the wall at the foot; lean: how much further it hangs out at the top."""
        u0, u1 = x0 * s.A, x1 * s.A; c, w = (u0 + u1) / 2, (u1 - u0) / 2; base = s.at(0, 1)
        def q(i, k, off=0.):
            a = -1 + 2 * i / cols; v = k / rows; W = w * (foot + (top - foot) * v); hi = high[0] + (high[1] - high[0]) * (a + 1) / 2
            return s.P(base, c + a * W, out + lean * v + deep * (1 - a * a) ** .5 * (1 + (top - foot) * .5 * v) + off, .1 + hi * v)
        dark = 0x1f4a3a if glass else 0x3c3a3a
        for i in range(cols):
            for k in range(rows):
                s.add(dark, _quad(q(i, k), q(i + 1, k), q(i + 1, k + 1), q(i, k + 1)), 14.)
                e = .05; A, B, C, D = q(i + e, k + e, .09), q(i + 1 - e, k + e, .09), q(i + 1 - e, k + 1 - e, .09), q(i + e, k + 1 - e, .09)
                s.add(int(s.rng.choice(tones)), _quad(A, B, C, D), 9.)
            inner = lambda i: (lambda t: (*(np.array(t[:2]) - s.f * (deep * max(0., 1 - (-1 + 2 * i / cols) ** 2) ** .5 + lean + out + .5)), t[2]))(q(i, rows))
            s.add(tones[0], _quad(q(i, rows), q(i + 1, rows), inner(i + 1), inner(i)), 14.)
        for i, t in ((0, -1), (cols, 1)):                                            # its two flanks, back to the wall
            for k in range(rows):
                a, b = q(i, k), q(i, k + 1); f = lambda z: (*(np.array(z[:2]) - s.f * (out + lean + .5)), z[2]); r = _quad(f(a), a, b, f(b)) if t < 0 else _quad(a, f(a), f(b), b); s.add(tones[0], r, 14.)
    yellow, green, red, lime, teal = (0xd9a02c, 0xcf9626, 0xe2aa38), (0x1f9e5b, 0x2bb06a, 0x188a4f, 0x49c184), (0x8a2735, 0x7e2230, 0x942d3b), (0xb9c13a, 0xa8b234, 0xc8cf55, 0x94a22c), (0x2a9c77, 0x249069, 0x35a983)
    volume(-.99, -.8, 5., (15.5, 19.), yellow, foot=.72, out=1., lean=1.5)
    volume(-.84, -.5, 7.5, (25., 24.), green, top=.72, foot=1.06, out=2., rows=11, cols=12, glass=True)
    volume(-.2, .06, 5.5, (21.5, 17.5), red, top=1.05, foot=.85, out=1.5, lean=1.2, rows=7)
    volume(.34, .54, 4.5, (17., 14.5), lime, top=1.12, foot=.72, out=1.2, lean=2., glass=True)
    volume(.5, .68, 5.5, (20.5, 16.5), teal, top=.62, foot=1.05, out=.6)
    volume(.68, .9, 3., (15.5, 14.5), (NAVY, 0x313b74), out=.2)
    # the blade with the name, at the left end
    c = s.at(-.84, 1, 0, -3); s.add(0x39479c, [t for v in (-.35, .35) for t in (_quad(s.P(c, -2.1, v, H), s.P(c, 2.1, v, H), s.P(c, 2.6, v, H + 15), s.P(c, -1.6, v, H + 15)) if v > 0 else _quad(s.P(c, 2.1, v, H), s.P(c, -2.1, v, H), s.P(c, -1.6, v, H + 15), s.P(c, 2.6, v, H + 15)))])
    for a, b in ((-2.1, -1.6), (2.1, 2.6)): s.add(0x39479c, _quad(s.P(c, a, -.35, H), s.P(c, a, .35, H), s.P(c, b, .35, H + 15), s.P(c, b, -.35, H + 15)) + _quad(s.P(c, a, .35, H), s.P(c, a, -.35, H), s.P(c, b, -.35, H + 15), s.P(c, b, .35, H + 15)))
    for i in range(9): h = H + 1.6 + i * 1.45; s.add(WHITE, _quad(s.P(c, -.9 + h * .01, .42, h), s.P(c, 1.1 + h * .01, .42, h), s.P(c, 1.1 + h * .01, .42, h + .9), s.P(c, -.9 + h * .01, .42, h + .9)), 6.)
    # the way in between the red and the lime volumes: a glazed canopy on white posts, and the covered walk along the front
    c = s.at(.2, 1); s.add(0xcfd8da, _quad(s.P(c, -6.5, 0, 4.2), s.P(c, 6.5, 0, 4.2), s.P(c, 6.5, 8, 3.7), s.P(c, -6.5, 8, 3.7)) + _quad(s.P(c, -6.5, 8, 3.6), s.P(c, 6.5, 8, 3.6), s.P(c, 6.5, 0, 4.1), s.P(c, -6.5, 0, 4.1)))
    for u in (-6, -2, 2, 6): s.add(WHITE, _beam(s.P(c, u, 7.4, 0), s.P(c, u, 7.4, 3.7), .3), 10.)
    s.add(0x232a33, _quad(s.P(c, -4, .2, 0), s.P(c, 4, .2, 0), s.P(c, 4, .2, 3.3), s.P(c, -4, .2, 3.3)), 20.)
    a = s.at(0, 1); N = 16
    for i in range(N):
        u0, u1 = (-.98 + 1.9 * i / N) * s.A, (-.98 + 1.9 * (i + 1) / N) * s.A; v = 11.5
        s.add(0xe3e6e4, _quad(s.P(a, u0, v, 3.05), s.P(a, u1, v, 3.05), s.P(a, u1, v - 2.4, 3.05), s.P(a, u0, v - 2.4, 3.05))[::1] + _quad(s.P(a, u0, v - 2.4, 2.9), s.P(a, u1, v - 2.4, 2.9), s.P(a, u1, v, 2.9), s.P(a, u0, v, 2.9)) + _quad(s.P(a, u0, v, 2.9), s.P(a, u1, v, 2.9), s.P(a, u1, v, 3.05), s.P(a, u0, v, 3.05)), 20.)
        s.add(WHITE, _beam(s.P(a, u0, v - .2, 0), s.P(a, u0, v - .2, 2.95), .14), 6.)
