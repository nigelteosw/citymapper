import math
import numpy as np
from ..catalogue import bridge
from ..kit.bridge import _chain, _path, _up
from ..kit.shapes import _beam


@bridge('Alexandra Arch', 2008, 'Alexandra Road', wide=4.)
def arch(p, w, T):
    """A single leaf-shaped arch leaning away from a curved deck, tied by cables."""
    s, q, t, n = _path(p, 2.5); steel, cable = [], []; L = s[-1]; f = lambda i: math.sin(math.pi * s[i] / L); R = 2.2
    rim = [_up(q[i], n[i], R + 7.5 * f(i), 15 * f(i) - 1) for i in range(len(s))]; low = [_up(q[i], n[i], R + 1.2 * f(i), .6) for i in range(len(s))]
    steel += _chain(rim, 1.1) + _chain([_up(q[i], n[i], -R - 5 * f(i), 9 * f(i) - 1) for i in range(len(s))], .7)
    for i in range(1, len(s) - 1, 2):
        cable += _beam(rim[i], low[i], .1) + _beam(_up(q[i], n[i], -R - 5 * f(i), 9 * f(i) - 1), _up(q[i], n[i], -R, .6), .1)
    return [(0xdfe3e4, np.array(steel), 10.), (0xb4babd, np.array(cable), 1.6)]
