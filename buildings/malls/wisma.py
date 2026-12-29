"""Wisma Atria."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import clean
from ..kit.shapes import _beam


@mall('w172518503', 28., 71., floors=0, year=1986)
def wisma(s, p):
    """A stepped tower of deep blue mirror glass over blue glass, with a folded silver front that comes down to the street in points and a tent of leaning glass at the west corner."""
    pod = clean(p['w539763824'], .2); silver, dark, pane = 0xb9bdc1, 0xa3a8ad, 0x7f9bab; s.lit(pod, 0, 22, 0x3a6795, 18, 0xa4a3a0); s.panels(pod, 6, 21.6, 2.6, 3., (0x35618f, 0x3e6e9e, 0x2f5785), .12, .8)
    s.band(pod, 5.4, 7., 1., 0xd9dcde); V = lambda x, o, h: (*s.at(x, 1, 0, o), s.z + h); tri = lambda c, *t: s.add(c, [t], 20.)
    X = (-.62, -.42, -.2, .02, .24, .42, .58); hi, mid, lo = [[(x, o, h) for x, (o, h) in zip(X, r)] for r in (((.5, 25), (0, 23.4), (.6, 24.4), (0, 23.2), (.8, 25), (.2, 23.6), (.8, 27.5)), ((3.4, 19.5), (2.2, 18.2), (3.2, 19), (2.4, 18.2), (3.6, 19.4), (2.6, 18), (3.6, 19)), ((1.6, 14), (2.6, 12.2), (1.4, 13.8), (2.4, 13), (1.2, 13.6), (2.6, 12.4), (1.2, 14)))]
    for r0, r1, a, b in ((mid, hi, silver, 0xc6cacd), (lo, mid, dark, silver)):
        for i in range(6): tri(a if i % 2 else b, V(*r0[i]), V(*r0[i + 1]), V(*r1[i])); tri(b if i % 2 else a, V(*r0[i + 1]), V(*r1[i + 1]), V(*r1[i]))
    for i in range(6): tri(dark, V(X[i], -1, 24), V(*hi[i]), V(*hi[i + 1])); tri(dark, V(X[i], -1, 24), V(*hi[i + 1]), V(X[i + 1], -1, 24)); tri(pane, V(X[i], .6, 6), V(X[i + 1], .6, 6), V(X[i + 1], .6, 14)); tri(pane, V(X[i], .6, 6), V(X[i + 1], .6, 14), V(X[i], .6, 14))
    for x, w in ((-.5, .13), (.5, .1)): a, b, c, d = V(x - w, 1.6, 14.5), V(x + w, 2.4, 13), V(x + .01, 3.4, 0), V(x + .01, .6, 0); tri(silver, a, c, b); tri(dark, a, d, c); tri(dark, c, d, b)      # points that reach the ground
    W = [s.at(x, y, dx, dy) for x, y, dx, dy in ((.58, 1, 0, 2), (.72, 1, 0, 4.5), (.86, 1, 0, 3), (1, 1, 3.5, 3.5), (1, .6, 4, 0), (1, .2, 2, 0))]; I = [s.at(x, y) for x, y in ((.58, .9), (.72, .8), (.86, .7), (.9, .6), (.9, .4), (.9, .2))]
    foot, wide, peak = (5.5, 6.5, 5.5, 6, 6.5, 5.5), (13, 11, 14, 11.5, 13, 11), (22.5, 26, 23, 28.5, 24, 22); P = lambda q, h: (*q, s.z + h)
    for i in range(5):
        a, b, m = W[i], W[i + 1], (W[i] + W[i + 1]) / 2; out = np.array([(b - a)[1], -(b - a)[0]]) / np.hypot(*(b - a)); out = out if out @ (m - (I[i] + I[i + 1]) / 2) > 0 else -out; k = m + out * 2.4
        for u, v, w in ((P(a, foot[i]), P(b, foot[i + 1]), P(k, wide[i])), (P(b, foot[i + 1]), P(b * .5 + I[i + 1] * .5, peak[i + 1] - 1), P(k, wide[i])), (P(b * .5 + I[i + 1] * .5, peak[i + 1] - 1), P(a * .5 + I[i] * .5, peak[i] - 1), P(k, wide[i])), (P(a * .5 + I[i] * .5, peak[i] - 1), P(a, foot[i]), P(k, wide[i]))): tri(int(s.rng.choice((0x8fa8b5, 0x7d98a6, 0x9db4bf))), u, v, w); s.add(0xd5d9db, _beam(u, v, .3) + _beam(v, w, .22), 10.)
        t0, t1 = P(a * .7 + I[i] * .3, peak[i]), P(b * .7 + I[i + 1] * .3, peak[i + 1]); tri(silver, t0, t1, P(I[i], 21)); tri(dark, t1, P(I[i + 1], 21), P(I[i], 21)); s.add(0xd5d9db, _beam(P(a, 0), P(a, foot[i]), .5), 10.)
    for o, a, b in (('w539763823', 22, 57), ('w539763822', 57, 64), ('w539763821', 64, 71)): g = clean(p[o], .1); s.lit(g, a, b, 0x2f679c, 18, 0x7d8e98); s.panels(g, a + .4, b - .2, 2.6, 3.9, (0x33699b, 0x3c78a9, 0x2b5c8c, 0x4387b0, 0x337f9c), .12, .72, .16)
    s.band(clean(p['w539763821'], .1), 70.4, 71.4, .1, 0x5c86a8)
