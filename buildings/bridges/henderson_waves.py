"""Henderson Waves Bridge: 274 m long, 8 m wide, 36 m above Henderson Road, with seven grey steel wave ribs (six 24 m spans and a 57 m central span)."""
import math
import numpy as np
from ..catalogue import bridge
from ..kit.bridge import _path, _up
from ..kit.shapes import _beam, _lathe, _quad

DECK, SHELL, RIB, LEG = 0x9aa0a3, 0xb7bdc0, 0x7d8488, 0xaab0b3


@bridge('Henderson Waves Bridge', 2008, 'Henderson Road', wide=8., straight=True)
def waves(p, w, T):
    """A grey steel ribbon of seven wave ribs (three 24 m waves each side of one 57 m central wave, 3.5 m and 6 m high) on tapered legs, rising 36 m over the road and ramping down to the hill trails at both ends."""
    s, q, t, n = _path(p, 2.); q = q.copy(); W = 4.2; L = float(s[-1])
    z_orig = q[:, 2].copy(); gz = np.array([float(T(x, y)) for x, y in q[:, :2]])
    lo = int(np.argmin(gz)); delta = gz[lo] + 36.0 - z_orig[lo]          # deck clears the lowest ground (Henderson Road) by 36 m
    lens = [24., 24., 24., 57., 24., 24., 24.]; edges = np.r_[(L - sum(lens)) / 2, (L - sum(lens)) / 2 + np.cumsum(lens)]
    high = lambda se: float(np.interp(se, s, z_orig)) + delta
    z = np.empty(len(s))
    for i, si in enumerate(s):
        if si <= edges[0]:
            u = si / edges[0]; a = gz[0] + .35; z[i] = a + (high(edges[0]) - a) * u * u * (3 - 2 * u)
        elif si >= edges[-1]:
            u = (L - si) / (L - edges[-1]); a = gz[-1] + .35; z[i] = a + (high(edges[-1]) - a) * u * u * (3 - 2 * u)
        else: z[i] = z_orig[i] + delta
    q[:, 2] = z

    def info(si):
        if si <= edges[0] or si >= edges[-1]: return None
        k = int(np.clip(np.searchsorted(edges, si, side='right') - 1, 0, 6)); return k

    def shell(i, k, j):
        si = s[i]; u = np.clip((si - edges[k]) / (edges[k + 1] - edges[k]), 0., 1.)
        amp = 6.0 if k == 3 else 3.5; side = 1 if k % 2 == 0 else -1
        a = max(0.0, math.sin(math.pi * u)) ** .8; an = -.35 + j / 5 * 2.1 * a; r = 2.3 + 2.3 * a
        h = (amp / 4.93) * (r * math.sin(an) + .4 * a)
        return _up(q[i], n[i], side * (W - 1 + r * math.cos(an) * .9 + .3), h)

    shell_tris, rib, deck, leg = [], [], [], []
    # deck and plain grey concrete balustrades/rail
    for i in range(len(s) - 1):
        deck += _quad(_up(q[i], n[i], -W, .06), _up(q[i + 1], n[i + 1], -W, .06), _up(q[i + 1], n[i + 1], W, .06), _up(q[i], n[i], W, .06))
        for o in (-W, W):
            rib += _quad(_up(q[i], n[i], o, .18), _up(q[i + 1], n[i + 1], o, .18), _up(q[i + 1], n[i + 1], o, 1.05), _up(q[i], n[i], o, 1.05))
            if i % 6 == 0: rib += _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, 1.05), .12)
    # seven steel wave ribs over the 201 m main span
    for i in range(len(s) - 1):
        k = info((s[i] + s[i + 1]) / 2)
        if k is None or info(s[i]) is None or info(s[i + 1]) is None or info(s[i]) != k or info(s[i + 1]) != k: continue
        for j in range(5): shell_tris += _quad(shell(i, k, j), shell(i + 1, k, j), shell(i + 1, k, j + 1), shell(i, k, j + 1))
        rib += _beam(shell(i, k, 5), shell(i + 1, k, 5), .18)
        if i % 3 == 0: rib += _beam(shell(i, k, 5), shell(i, k, 0), .15)
    # tapered steel pylons where the waves touch down (up to 38 m tall) and slim legs under the approach ramps
    for se in edges[1:-1]:
        i = int(np.argmin(np.abs(s - se))); g = float(T(*q[i, :2])); h = float(q[i, 2] - g)
        leg += _lathe(q[i, 0], q[i, 1], [(1.7, 0.), (1.35, .8), (1.05, h * .45), (.55, max(h - 1.5, 1.2)), (.45, max(h - .4, 1.4)), (.85, h)], g - 1., 8)
    for a, b in ((0., edges[0]), (edges[-1], L)):
        for se in np.arange(a + 6.5, b - 1, 11.):
            i = int(np.argmin(np.abs(s - se))); g = float(T(*q[i, :2])); h = float(q[i, 2] - g)
            if h > 1.5: leg += _lathe(q[i, 0], q[i, 1], [(.45, 0), (.36, .5), (.32, h)], g - .8, 6)
    return [(DECK, np.array(deck), 10.), (SHELL, np.array(shell_tris), 7.), (RIB, np.array(rib), 3.), (LEG, np.array(leg), 12.)]
