"""Singapore Life Church."""
import math
import numpy as np
from ..catalogue import place_of_worship
from ..kit.shapes import _quad


@place_of_worship('w172596773', 309, 34.)
def singapore_life(s):
    """Two sheer white walls, pierced with leaf shapes, sweep up to a sharp prow."""
    g = s.fit(.4); s.lit(g, -1, 16, 0xdedcd8, 5); c = 0xe6e4e2; k = s.at(-.3, 1, 0, 0); n = 8; R = np.random.default_rng(6)
    for e, L in ((-1, s.A * .75), (1, s.A * 1.25)):
        f = lambda t, h: s.P(k, e * L * t, 1.2 - 3.4 * t - (1 - h / 34) * 0. - 1.6 * math.sin(math.pi * t), h); top = lambda t: 34 - 17 * t ** .75
        for i in range(n): t0, t1 = i / n, (i + 1) / n; s.add(c, _quad(f(t0, 3), f(t1, 3), f(t1, top(t1)), f(t0, top(t0)))); 
        for _ in range(110 if e > 0 else 60): t = R.uniform(.05, .93); h = R.uniform(5, top(t) - 1.5); p, q, r = f(t, h), f(t + .4 / L, h + .55), f(t, h + 1.1); o = f(t - .4 / L, h + .55); d = s.f * .12; s.add(0x5b5d66, [tuple((v[0] + d[0], v[1] + d[1], v[2]) for v in tri) for tri in ((p, q, r), (p, r, o))], 4.)
        s.add(c, _quad(f(1, 3), s.P(k, e * L, -9, 3), s.P(k, e * L, -9, 17), f(1, top(1))) + _quad(f(0, 34), s.P(k, 0, -8, 24), s.P(k, e * L, -9, 17), f(1, top(1))))
    s.cross(.2, 1, 11, 9., 0x3c3e44, .45, dy=.6)
