import numpy as np
from ..catalogue import bridge
from ..kit.bridge import _chain, _path, _up
from ..kit.shapes import _beam, _lathe


@bridge('Cavenagh Bridge', 1869, 'Singapore River', wide=9.)
def cavenagh(p, w, T):
    """1869: iron portals at each end with fans of straight tie bars down to the deck."""
    s, q, t, n = _path(p, 2.); L = s[-1]; iron, bars = [], []; W = w / 2 + .4; H = 8.5
    for u in (.16, .84):
        i = int(u * (len(s) - 1))
        for o in (-W, W):
            f = q[i]; iron += _lathe(*(f[:2] + n[i] * o), [(.75, 0), (.75, 1.2), (.42, 1.4), (.38, H - .6), (.7, H - .3), (.7, H), (0, H + 1.2)], f[2] - .2, 10)
            for k in range(1, 6):
                for sg in (-1, 1):
                    v = s[i] + sg * k * L * .068
                    if 0 <= v <= L: j = int(round(v / L * (len(s) - 1))); bars += _beam(_up(f, n[i], o, H - .5), _up(q[j], n[j], o, .5), .16)
        iron += _beam(_up(q[i], n[i], -W, H - .5), _up(q[i], n[i], W, H - .5), .7) + _beam(_up(q[i], n[i], -W, H - 1.7), _up(q[i], n[i], W, H - 1.7), .3)
    for o in (-W, W):
        for h in (1.2, .1): bars += _chain([_up(q[i], n[i], o, h) for i in range(len(s))], .16 if h > 1 else .5)
        for i in range(len(s)): bars += _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, 1.2), .1)
    return [(0xeceeec, np.array(iron), 6.), (0xd5dad9, np.array(bars), 2.5)]
