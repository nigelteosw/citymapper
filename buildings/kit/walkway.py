"""Raised walks through trees: a narrow deck between two railings, on posts down to the slope."""
import numpy as np
import shapely
from .bridge import _path, _up, runs
from .shapes import _beam, _quad


def walkway(lines, wide, T, step=6., bay=7., posts=.22, pair=True, brace=True, floor=False, bars=((1.02, 1.12), (.12, .9))):
    """Parts of a walk along lines (each an array of x, y, deck height): edge beams, railings, legs and, if asked for, the floor. The deck itself is laid by the map.
    bay: metres between legs. pair: two slim legs each time instead of a single one. bars: bottom and top of each strip of the railing. A railing stops where another line joins."""
    beam, rail, leg, deck = [], [], [], []; H = wide / 2; flat = [shapely.LineString(p[:, :2]) for p in lines]
    for k, p in enumerate(lines):
        rest = [(shapely.buffer(f, H - .12), v) for j, (f, v) in enumerate(zip(flat, lines)) if j != k]
        def open_(e):                                                                # another deck, at this height, goes through here
            return any(b.contains(shapely.Point(e[:2])) and abs(v[np.argmin(np.hypot(*(v[:, :2] - e[:2]).T)), 2] - e[2]) < 1.2 for b, v in rest)
        R = runs(p, H); inner = [shapely.LineString(r[:, :2]) for r, _ in R]
        for m, (r, _) in enumerate(R):
            s, q, t, n = _path(r, step if len(r) < 9 else min(step, 3.5)); near = shapely.union_all([shapely.buffer(inner[j], H - .12, cap_style='flat') for j in (m - 1, m + 1) if 0 <= j < len(R)])
            for i in range(len(s) - 1):
                if floor: deck += _quad(_up(q[i], n[i], -H, .04), _up(q[i + 1], n[i + 1], -H, .04), _up(q[i + 1], n[i + 1], H, .04), _up(q[i], n[i], H, .04))
                for o in (-H, H):
                    beam += _quad(_up(q[i], n[i], o * 1.02, -.42), _up(q[i + 1], n[i + 1], o * 1.02, -.42), _up(q[i + 1], n[i + 1], o * 1.02, .08), _up(q[i], n[i], o * 1.02, .08))
                    c = np.linspace(0, 1, 5); e = [_up(q[i] * (1 - f) + q[i + 1] * f, n[i], o, 0) for f in c]; ok = [not open_(v) and not near.contains(shapely.Point(v[:2])) for v in e]
                    if not any(ok): continue
                    a, b = e[ok.index(True)], e[len(ok) - 1 - ok[::-1].index(True)]      # the part of this length that nothing joins
                    if np.hypot(*(b - a)[:2]) < .4: continue
                    for h0, h1 in bars: rail += _quad(a + [0, 0, h0], b + [0, 0, h0], b + [0, 0, h1], a + [0, 0, h1])
                    d = (b - a) / max(np.hypot(*(b - a)[:2]), .01) * .04; rail += _quad(a - d, a + d, a + d + [0, 0, 1.1], a - d + [0, 0, 1.1])
            for x in np.arange(min(1., s[-1] / 2), s[-1], bay):
                i = min(int(x / s[-1] * (len(s) - 1)), len(s) - 2); f = (x - s[i]) / (s[i + 1] - s[i]); c = q[i] * (1 - f) + q[i + 1] * f; feet = []
                for o in ((-H * .85, H * .85) if pair else (0.,)):
                    a = _up(c, n[i], o, -.35); g = float(T(*a[:2]))
                    if a[2] - g < .8 or any(shapely.distance(fl, shapely.Point(a[:2])) < H + .3 and v[np.argmin(np.hypot(*(v[:, :2] - a[:2]).T)), 2] < a[2] - 1.5 for fl, v in zip(flat, lines)): continue      # on the land, or it would come down on a deck below
                    leg += _beam((*a[:2], g - .5), a, posts); feet.append((a, g))
                if brace and len(feet) == 2 and min(a[2] - g for a, g in feet) > 6: (a, g), (b, h) = feet; leg += _beam((*a[:2], a[2] - 3.5), (*b[:2], b[2] - .2), .06) + _beam((*b[:2], b[2] - 3.5), (*a[:2], a[2] - .2), .06)
    return beam, rail, leg, deck
