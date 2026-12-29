import math
import numpy as np
from ..catalogue import bridge
from ..kit.bridge import _chain, _path, _up
from ..kit.shapes import _beam, _lathe, _quad


@bridge('Henderson Waves Bridge', 2008, 'Henderson Road', wide=8., straight=True)
def waves(p, w, T):
    """Seven steel ribs' worth of timber waves rising in turn on either side of the walk, on tapered steel legs."""
    s, q, t, n = _path(p, 2.); wood, rib, leg = [], [], []; L = s[-1]; W = 4.2; m = 7
    crest = lambda i: math.sin(s[i] / L * m * math.pi)
    def shell(i, k):
        """Cross-section k in 0..5: from the deck edge out and over, high where this side has its crest."""
        side = 1 if crest(i) >= 0 else -1; a = abs(crest(i)) ** .8; an = -.35 + k / 5 * 2.1 * a; r = 2.3 + 2.3 * a
        return _up(q[i], n[i], side * (W - 1 + r * math.cos(an) * .9 + .3), r * math.sin(an) + .4 * a)
    for i in range(len(s) - 1):
        if crest(i) * crest(i + 1) < 0: continue
        for k in range(5): wood += _quad(shell(i, k), shell(i + 1, k), shell(i + 1, k + 1), shell(i, k + 1))
        rib += _chain([shell(i, k) for k in range(6)], .16)
    for i in range(len(s) - 1):
        for o in (-W, W): rib += _beam(_up(q[i], n[i], o, 1.1), _up(q[i + 1], n[i + 1], o, 1.1), .12) + _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, 1.1), .08)
        wood += _quad(_up(q[i], n[i], -W, .06), _up(q[i + 1], n[i + 1], -W, .06), _up(q[i + 1], n[i + 1], W, .06), _up(q[i], n[i], W, .06))
        rib += _beam(_up(q[i], n[i], 0, -2.2 + 1.2 * crest(i)), _up(q[i + 1], n[i + 1], 0, -2.2 + 1.2 * crest(i + 1)), .9)
        rib += _beam(_up(q[i], n[i], -W, -.2), _up(q[i], n[i], 0, -2.2 + 1.2 * crest(i)), .2) + _beam(_up(q[i], n[i], W, -.2), _up(q[i], n[i], 0, -2.2 + 1.2 * crest(i)), .2)
    for k in range(1, m):
        i = int(k / m * (len(s) - 1)); g = float(T(*q[i, :2]))
        if q[i, 2] - g > 4: leg += _lathe(*q[i, :2], [(1.5, 0), (.8, q[i, 2] - g - 1)], g - 1, 10)
    return [(0xb58a54, np.array(wood), 10.), (0x9aa0a3, np.array(rib), 4.), (0xc9c9c4, np.array(leg), 12.)]
