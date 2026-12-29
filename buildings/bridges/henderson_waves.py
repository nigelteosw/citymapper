"""Henderson Waves: 274 m with its landings, 8 m wide, 36 m above Henderson Road. One ribbon of cream steel ribs runs along the north side and swings in seven waves,
four over the deck, where they shelter timber seats, and three under it. The largest spans 57 m across both carriageways and rises 6 m. The south side is a rolled timber parapet."""
import math
import numpy as np
from ..catalogue import bridge
from ..kit.bridge import _along, _path, _up
from ..kit.shapes import _beam, _quad

DECK, TIMBER, RIB, STEEL, PIER, RAIL = 0x75655a, 0x574a42, 0xd3cdb6, 0xc2bda9, 0xb3b2ac, 0xd9dcdb
#: where the ribbon crosses the deck, in metres from the Telok Blangah Hill end, measured on an aerial view. A pier stands under each crossing.
EDGES = (4., 22., 45., 67., 92., 150., 178., 201.)
BIG = 4


def profile(p, g, over, a, b):
    """Highest over the road, 36 m above it, and easing down to the hilltop at either end."""
    d = _along(p); ends = [g[0] + .15 if a is None else a, g[-1] + .15 if b is None else b]; m = d[-1] * .53
    top = max(min((h for _, h in over), default=g.min()) + 36, max(ends) + 1)
    return np.where(d < m, top - (top - ends[0]) * (np.abs(m - d) / m) ** 1.6, top - (top - ends[1]) * (np.abs(d - m) / (d[-1] - m)) ** 1.6)


def _wave(x):
    """Which wave x falls in, how far it is swung out there (0 to 1), and whether it goes over the deck."""
    k = int(np.clip(np.searchsorted(EDGES, x, side='right') - 1, 0, 6)); u = np.clip((x - EDGES[k]) / (EDGES[k + 1] - EDGES[k]), 0, 1)
    return k, math.sin(math.pi * u), k % 2 == 0


def _ribbon(x, v):
    """Offset beyond the edge of the deck and height over it, v from 0 at the deck to 1 at the free edge: a C that opens towards the deck, upright or hanging."""
    k, f, over = _wave(x); rise, out = ((6., 4.4) if k == BIG else (3.8, 3.4)) if over else (-3.5, 2.6)
    f = f ** .85; edge = 1.3 - 1.5 * f; far = edge + (out * 1.3 - edge + .2) * f; c = ((0., 0.), (far, 0.), (far, rise * f), (edge, rise * f)); w = ((1 - v) ** 3, 3 * v * (1 - v) ** 2, 3 * v * v * (1 - v), v ** 3)
    return sum(a * p[0] for a, p in zip(w, c)), sum(a * p[1] for a, p in zip(w, c)) - (0. if over else .15 * (1 - v))


@bridge('Henderson Waves Bridge', 2008, 'Henderson Road', wide=7.6, profile=profile)
def waves(p, w, T):
    if p[0, 0] > p[-1, 0]: p = p[::-1]                                  # from the west, so that north is on the left
    s, q, t, n = _path(p, 2.); L = float(s[-1]); E = 4.                 # the edge of the deck
    def at(x, o, h): i = min(int(x / L * (len(s) - 1)), len(s) - 2); f = (x - s[i]) / (s[i + 1] - s[i]); return _up(q[i] * (1 - f) + q[i + 1] * f, n[i] * (1 - f) + n[i + 1] * f, o, h)
    deck, timber, ribs, steel, pier, rail = [], [], [], [], [], []
    def sweep(into, a, b, step, c):                                     # a strip along the bridge between each two of the points c, given as (offset, height)
        for u, v in zip(*(lambda e: (e[:-1], e[1:]))(np.linspace(a, b, max(2, round((b - a) / step) + 1)))):
            for (o0, h0), (o1, h1) in zip(c[:-1], c[1:]): into += _quad(at(u, o0, h0), at(v, o0, h0), at(v, o1, h1), at(u, o1, h1))
    sweep(deck, 0, L, 4., [(-3.7, .05), (E, .05)])
    sweep(timber, 0, L, 4., [(-3.7, .05), (-4.15, .3), (-4.35, 1.1), (-4.65, 1.12), (-5., .6), (-4.9, 0.), (-4.6, -.3)])
    sweep(steel, 0, L, 4., [(-4.6, -.3), (-4.6, -.7), (-2.4, -1.5), (2.4, -1.5), (E + .03, -.7), (E + .03, .05)])
    for x in np.arange(1., L - .5, 2.):                                 # hoops round the parapet
        c = [(-4.55, 1.2), (-5.02, .85), (-5.12, .35), (-4.85, -.3), (-4.5, -.7)]
        for a, b in zip(c[:-1], c[1:]): ribs += _quad(at(x, *a), at(x + .24, *a), at(x + .24, *b), at(x, *b))
    V = np.linspace(0, 1, 8)
    for x in np.arange(EDGES[0], EDGES[-1] - .5, .95):                  # the ribs, laid like louvres with the sky between them
        c, e = [[(E + o, h) for o, h in (_ribbon(y, v) for v in V)] for y in (x, x + .74)]
        for i in range(len(V) - 1): ribs += _quad(at(x, *c[i]), at(x + .74, *e[i]), at(x + .74, *e[i + 1]), at(x, *c[i + 1]))
    y = np.linspace(EDGES[0], EDGES[-1], 100); free = [at(x, E + o, h) for x in y for o, h in [_ribbon(x, 1.)]]
    for a, b in zip(free[:-1], free[1:]): steel += _beam(a, b, .42)
    for k, (a, b) in enumerate(zip(EDGES[:-1], EDGES[1:])):
        if k % 2:                                                       # a rail where the ribbon hangs below
            for h0, h1 in ((1.08, 1.18), (.12, .95)): sweep(rail, a, b, 4., [(E - .1, h0), (E - .1, h1)])
            continue
        ys = np.linspace(a, b, 25 if k == BIG else 11); m = [[(E + o - .12, h + .04) for o, h in (_ribbon(x, v) for v in (0., .16, .3, .42))] for x in ys]      # timber seats and backrests climb the inside of a shell
        for x0, x1, c, e in zip(ys[:-1], ys[1:], m[:-1], m[1:]):
            for i in range(3): timber += _quad(at(x0, *c[i]), at(x1, *e[i]), at(x1, *e[i + 1]), at(x0, *c[i + 1]))
    for a, b in ((0., EDGES[0]), (EDGES[-1], L)):
        for h0, h1 in ((1.08, 1.18), (.12, .95)): sweep(rail, a, b, 4., [(E - .1, h0), (E - .1, h1)])
    def prism(x, c, half):                                              # a flat shape across the bridge, half as thick either way
        i = min(int(x / L * (len(s) - 1)), len(s) - 2); z = at(x, 0, 0)[2]; put = lambda o, h, k: np.r_[at(x, o, 0)[:2] + t[i] * k * half, h if h < 0 else z - h]
        for j in range(1, len(c) - 1):
            for k in (-1, 1): pier.append((put(*c[0], k), put(*c[j], k), put(*c[j + 1], k)))
        for a, b in zip(c, c[1:] + c[:1]): pier.extend(_quad(put(*a, -1), put(*b, -1), put(*b, 1), put(*a, 1)))
    for x in EDGES:                                                     # a concrete slab with a notch in its head, so that the deck rests on two horns
        o = at(x, 0, 0); down = o[2] - min(float(T(*at(x, k, 0)[:2])) for k in (-3, 0, 3)) + 1.5
        if down < 4: continue
        horn = min(5.6, down - .5); prism(x, [(-2.9, horn), (2.9, horn), (2.9, down), (-2.9, down)], 1.1)
        for k in (-1, 1): prism(x, [(2.9 * k, horn), (.3 * k, horn), (1.8 * k, 2.), (2.9 * k, 2.)], 1.1); steel += _beam(at(x, 2.35 * k, -2.1), at(x, 2.35 * k, -1.4), .6)
    return [(DECK, np.array(deck), 14.), (TIMBER, np.array(timber), 6.), (RIB, np.array(ribs), 6.), (STEEL, np.array(steel), 9.), (PIER, np.array(pier), 16.), (RAIL, np.array(rail), 2.5)]
