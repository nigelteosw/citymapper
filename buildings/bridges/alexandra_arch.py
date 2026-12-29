"""Alexandra Arch: an 80 m leaf-shaped deck over Alexandra Road, bowed to the south, hung by flat white ribs from one steel arch that leans out to the north. A ramp from HortPark meets its west end."""
import math
import numpy as np
from ..catalogue import bridge
from ..kit.bridge import _along, _chain, _path, _up, runs
from ..kit.shapes import _beam, _quad

WHITE, METAL, PAVING, RAIL = 0xe6e8e7, 0xb9bfc1, 0x8d8780, 0xa9b0b2


def _start(p):
    """Index of the last sharp corner, where the ramp ends and the leaf begins."""
    d = np.diff(p[:, :2], axis=0); a = np.arctan2(d[:, 1], d[:, 0]); turn = np.abs((np.diff(a) + np.pi) % (2 * np.pi) - np.pi); k = np.nonzero(turn > math.radians(50))[0]
    return int(k[-1]) + 1 if len(k) else 0


def _wide(p):
    d = _along(p); k = _start(p); u = np.clip((d - d[k]) / (d[-1] - d[k]), 0, 1); return np.where(np.arange(len(p)) < k, 2.4, 2.6 + 5. * np.sin(np.pi * u) ** .8)


def profile(p, g, over, a, b):
    """8.8 m over the road, rounded a little at the middle; the ramp drops 9 in 100."""
    d = _along(p); k = _start(p); u = np.clip((d - d[k]) / (d[-1] - d[k]), 0, 1); top = max((h for _, h in over), default=g.max()) + 8.6
    return np.where(np.arange(len(p)) < k, np.maximum(top - .09 * (d[k] - d), g + .3), top + .5 * np.sin(np.pi * u))


@bridge('Alexandra Arch', 2008, 'Alexandra Road', wide=_wide, profile=profile)
def arch(p, w, T):
    k = _start(p); white, metal, paving, rail = [], [], [], []
    s, q, t, n = _path(p[k:], 2.5); L = s[-1]; half = np.interp(s, _along(p[k:]), _wide(p)[k:]) / 2; u = s / L
    edge = lambda i, side, o, h: _up(q[i], n[i], side * (half[i] + o), h)          # from the west, so the arch, to the north, is on the left
    for i in range(len(s) - 1):
        paving += _quad(edge(i, -1, 0, .05), edge(i + 1, -1, 0, .05), edge(i + 1, 1, 0, .05), edge(i, 1, 0, .05))
        for side, c in ((1, [(0, .05), (.55, .75), (.75, .7), (.6, -.5)]), (-1, [(0, .05), (.35, .05), (.3, -.5)])):                              # a raised flank on the arch's side, a slim edge on the other
            for a, b in zip(c[:-1], c[1:]): metal += _quad(edge(i, side, *a), edge(i + 1, side, *a), edge(i + 1, side, *b), edge(i, side, *b))
        keel = lambda j: _up(q[j], n[j], half[j] * .2, -1.5)
        white += _quad(edge(i, 1, .6, -.5), edge(i + 1, 1, .6, -.5), keel(i + 1), keel(i)) + _quad(edge(i, -1, .3, -.5), edge(i + 1, -1, .3, -.5), keel(i + 1), keel(i))
        for h0, h1 in ((1.1, 1.18), (.15, .95)): rail += _quad(edge(i, -1, .2, h0), edge(i + 1, -1, .2, h0), edge(i + 1, -1, .2, h1), edge(i, -1, .2, h1))
    spine = lambda f: [np.interp(f * L, s, v) for v in (*q.T, *n.T, half)]
    def bow(f):                                                                     # the arch springs from below the deck, near both its ends
        x, y, z, a, b, h = spine(.05 + .9 * f); c = math.sin(math.pi * f); return np.array([x + a * (h + .9 + 6.4 * c), y + b * (h + .9 + 6.4 * c), z - 2.8 + 13.4 * c ** .9])
    rim = [bow(f) for f in np.linspace(0, 1, 25)]; white += _chain(rim, .85)
    for f in np.linspace(.13, .87, 17):                                             # flat ribs, edge on to the road
        x, y, z, a, b, h = spine(.05 + .9 * f); foot, top = np.array([x + a * (h + .65), y + b * (h + .65), z + .6]), bow(f)
        d = np.array([b, -a, 0.]) * .32; white += _quad(foot - d, foot + d, top + d, top - d)
    for f, lean in ((.04, 1), (.95, -1)):                                           # splayed white legs
        x, y, z, a, b, h = spine(f); g = float(T(x, y)) - 1
        for o in (h + .9, -.8): e = np.array([x + a * o, y + b * o, z - (2.6 if o > 0 else 1.2)]); white += _beam((x + b * 2.2 * lean, y - a * 2.2 * lean, g), e, 1.5)
    for r, h in runs(p[:k + 1], 1.2) if k else []:                                  # the ramp, on round posts
        s, q, t, n = _path(r, 3.)
        for i in range(len(s) - 1):
            for o in (-1.25, 1.25):
                metal += _quad(_up(q[i], n[i], o, -.5), _up(q[i + 1], n[i + 1], o, -.5), _up(q[i + 1], n[i + 1], o, .1), _up(q[i], n[i], o, .1))
                for h0, h1 in ((1.05, 1.13), (.15, .9)): rail += _quad(_up(q[i], n[i], o, h0), _up(q[i + 1], n[i + 1], o, h0), _up(q[i + 1], n[i + 1], o, h1), _up(q[i], n[i], o, h1))
        for i in range(1, len(s), 3): white += _beam((*q[i, :2], float(T(*q[i, :2])) - .5), (*q[i, :2], q[i, 2] - .4), .5)
    return [(WHITE, np.array(white), 9.), (METAL, np.array(metal), 6.), (PAVING, np.array(paving), 8.), (RAIL, np.array(rail), 2.)]
