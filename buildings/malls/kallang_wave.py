"""Kallang Wave Mall, and the rest of the low ring of halls round the National Stadium, which share one dress."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow, word
from ..kit.shapes import _beam, _cap, _quad, _wall

BRONZE, BLADE, EDGE, WHITE, GLASS = 0x4d4642, (0x6a605a, 0x746962, 0x61574f, 0x7c716a), 0x8b837d, 0xecebe7, 0x6f8f92
ROUND = np.array([32564., 31870.])                                                  # the middle of the stadium: walls that face it are out of sight


def shrink(g, d): return [clean(q, .1) for q in shapely.get_parts(shapely.buffer(g, -d, join_style='mitre', mitre_limit=2.)) if q.area > 60]


def plinth(s, g, H, shops=True, open_=lambda m, n: True, every=26., front=4.6):
    """Bronze louvres in bands between steel edges, over shopfronts set back behind white columns. Every so often a stretch of the louvres comes down to the ground
    as a tall A-shaped pier that leans out at its foot."""
    away = lambda m, n: (m - ROUND) @ n > 0 and open_(m, n); g = clean(g, .3); wings = shrink(g, 2.6); inside = shapely.union_all(wings); front = front if shops else 0.
    if shops:
        for w in wings: s.lit(w, 0, front + .2, 0x9fb9bb, 11, 0x8d8a84)
        s.add(BRONZE, _cap(shapely.difference(g, inside), s.z + front), 30.); s.cols(g, 0, front, 7.5, .28, WHITE, .9, away)
    s.add(BRONZE, _wall(g, s.z + front, s.z + H), 30.); s.add(0xb3afa5, _cap(g, s.z + H - .9), 40.); s.solid += wings if shops else [g]
    n = max(2, round((H - front) / 1.5)); dh = (H - front) / n
    for k in range(n + 1): s.band(g, front + k * dh - .09, front + k * dh + .09, .34, EDGE, 20.)
    for a, b, o in s.run(g, .95, away):                                              # blades, each a little turned, in mixed shades
        t = (b - a) / max(np.hypot(*(b - a)), 1e-6); m = (a + b) / 2
        for k in range(n):
            w, turn = np.hypot(*(b - a)) * .4, .1 + .12 * s.rng.random(); p, q = m - t * w + o * .1, m + t * w + o * (.1 + turn); h0, h1 = s.z + front + k * dh + .12, s.z + front + (k + 1) * dh - .12
            s.add(int(s.rng.choice(BLADE)), _quad((*p, h0), (*q, h0), (*q, h1), (*p, h1)), 5.)
    for a, b, o in s.run(grow(g, -.3), 3.2, away): s.add(0xa9c3c6, _quad((*a, s.z + H), (*b, s.z + H), (*b, s.z + H + 1.1), (*a, s.z + H + 1.1)) + _quad((*b, s.z + H), (*a, s.z + H), (*a, s.z + H + 1.1), (*b, s.z + H + 1.1)), 9.)     # glass rail of the promenade on top
    if shops:
        for a, b, o in s.run(g, every, away):
            L = np.hypot(*(b - a))
            if L < every * .55: continue
            t = (b - a) / L; c = (a + b) / 2; f = lambda u, out, h: (*(c + t * u + o * out), s.z + h); N = 9
            for k in range(N):                                                       # a pier: wide and far out at the foot, narrow at the top
                h0, h1 = front * 1.9 * k / N, front * 1.9 * (k + 1) / N; W = lambda h: 4.3 - 2.1 * h / (front * 1.9); O = lambda h: 1.5 * (1 - h / (front * 1.9)) + .38
                m = 10
                for i in range(m):
                    u0, u1 = -1 + 2 * (i + .1) / m, -1 + 2 * (i + .9) / m; e = .08
                    s.add(BLADE[(i * 3 + k) % 4], _quad(f(u0 * W(h0), O(h0), h0 + e), f(u1 * W(h0), O(h0) + .12, h0 + e), f(u1 * W(h1), O(h1) + .12, h1 - e), f(u0 * W(h1), O(h1), h1 - e)), 6.)
                s.add(BRONZE, _quad(f(-W(h0), O(h0) - .06, h0), f(W(h0), O(h0) - .06, h0), f(W(h1), O(h1) - .06, h1), f(-W(h1), O(h1) - .06, h1)) + _quad(f(-W(h0), -1.5, h0), f(-W(h0), O(h0), h0), f(-W(h1), O(h1), h1), f(-W(h1), -1.5, h1)) + _quad(f(W(h0), O(h0), h0), f(W(h0), -1.5, h0), f(W(h1), -1.5, h1), f(W(h1), O(h1), h1)), 14.)
                s.add(EDGE, _beam(f(-W(h0), O(h0) + .06, h0), f(W(h0), O(h0) + .06, h0), .16), 8.)


def gate(s, p, n, name='KALLANG WAVE', wide=17., size=1.9):
    """A way in: dark glass doors under a steel canopy with pale panels, which carries the name in white letters."""
    n = np.array(n, float) / np.hypot(*n); t = np.array([-n[1], n[0]]); p = np.array(p, float); f = lambda u, out, h: (*(p + t * u + n * out), s.z + h); w = wide / 2
    s.add(0x2b3336, _quad(f(-w, .3, 0), f(w, .3, 0), f(w, .3, 4.4), f(-w, .3, 4.4)), 16.); s.add(0x9aa3a5, [v for i in range(9) for v in _beam(f(-w + wide * i / 8, .36, 0), f(-w + wide * i / 8, .36, 4.4), .12)] + _beam(f(-w, .36, 2.6), f(w, .36, 2.6), .12), 6.)
    top = lambda out: 5. + out * .16
    for i in range(6):
        for j in range(3): u0, u1, o0, o1 = -w - 1 + (wide + 2) * (i + .07) / 6, -w - 1 + (wide + 2) * (i + .93) / 6, .4 + 6.6 * (j + .07) / 3, .4 + 6.6 * (j + .93) / 3; s.add(0xd9d8d2, _quad(f(u0, o1, top(o1) - .32), f(u1, o1, top(o1) - .32), f(u1, o0, top(o0) - .32), f(u0, o0, top(o0) - .32)), 9.)
    s.add(0x4a4543, _quad(f(-w - 1, .2, top(.2)), f(w + 1, .2, top(.2)), f(w + 1, 7.1, top(7.1)), f(-w - 1, 7.1, top(7.1)))[::1], 24.); s.add(0x4a4543, _quad(f(-w - 1, 7.1, top(7.1) - .3), f(w + 1, 7.1, top(7.1) - .3), f(w + 1, .2, top(.2) - .3), f(-w - 1, .2, top(.2) - .3)) + _quad(f(-w - 1, 7.1, top(7.1) - .5), f(w + 1, 7.1, top(7.1) - .5), f(w + 1, 7.1, top(7.1) + .12), f(-w - 1, 7.1, top(7.1) + .12)), 24.)
    for u in (-w - 1, w + 1): s.add(0x4a4543, _beam(f(u, .2, top(.2) - .1), f(u, 7.1, top(7.1) - .1), .4), 20.)
    word(s, name, p + n * 7.1, n, top(7.1) + .2, size, WHITE, .05)


@mall('w288997556', 200., 10.9, floors=0, year=2014)
def kallang_wave(s, p):
    """Two halls of shops under a promenade, dressed in bronze louvres."""
    parts = {k[-3:]: clean(v, .3) for k, v in p.items()}; halls = [v for k, v in parts.items() if k in ('667', '668')] or [s.geom]
    low = clean(s.geom, .3); rest = shapely.difference(low, shapely.union_all([grow(h, .2) for h in halls]))
    for q in shapely.get_parts(rest):
        if q.area > 60: s.box(q, 0, 4.9, 0x8a847c, 0xb9b5ab, 30.); s.rail(q, 4.9, 0xa9c3c6)
    for h in halls: plinth(s, h, 10.9)
    gate(s, (32431., 31628.), (.303, -.953)); gate(s, (32466., 31640.), (.303, -.953), 'KALLANG WAVE', 15.); gate(s, (32408., 31654.), (-.94, -.34)); gate(s, (32341., 31806.), (-1., 0.))
    for q in shapely.get_parts(rest):                                                # trees in round beds on the open deck
        if q.area < 400: continue
        r = s.rng; b = q.bounds; n = 0
        for _ in range(200):
            x, y = r.uniform(b[0], b[2]), r.uniform(b[1], b[3])
            if n > 22 or not shapely.contains_xy(shapely.buffer(q, -4.), x, y): continue
            from ..kit.mall import bush
            n += 1; s.add(0x8d8880, [v for a in range(8) for v in _quad((x + 1.6 * math.cos(a * .785), y + 1.6 * math.sin(a * .785), s.z + 4.9), (x + 1.6 * math.cos(a * .785 + .785), y + 1.6 * math.sin(a * .785 + .785), s.z + 4.9), (x + 1.6 * math.cos(a * .785 + .785), y + 1.6 * math.sin(a * .785 + .785), s.z + 5.5), (x + 1.6 * math.cos(a * .785), y + 1.6 * math.sin(a * .785), s.z + 5.5))], 8.)
            s.add(0x5d4a3a, _beam((x, y, s.z + 5.3), (x, y, s.z + 8.2), .28), 8.); s.add(int(r.choice((0x4f7f3b, 0x5f8f45, 0x467236))), bush(x, y, s.z + 7.6, r.uniform(1.7, 2.6), r.uniform(2.6, 3.8), 7), 14.)


@mall('w288998497', 160., 10.9, floors=0, year=2014)
def stadium_arc(s, p):
    """The crescent of shops and ticket halls that faces Stadium station."""
    plinth(s, s.geom, 10.9); gate(s, (32601., 31681.), (.13, -.99), 'KALLANG WAVE', 15.)


@mall('w358462343', 250., 10.9, floors=0, year=2014)
def sports_museum(s, p):
    """The museum's hall by the water, in the same bronze."""
    plinth(s, s.geom, 10.9, open_=lambda m, n: True)


def sports_hall(s, H, skirt=5.4):
    """A big hall in the same dress: bronze louvres below, pale ribbed metal above under a light roof that folds up along the middle."""
    g = clean(s.geom, .3); plinth(s, g, skirt + 3., shops=True, every=34., front=4.2)
    for up in shrink(g, 3.):
        s.solid.append(up); s.box(up, skirt + 2., H, 0xc9ccc9, 0xd9dcda, 40.); s.band(up, H - 1.1, H + .3, .5, WHITE, 40.); s.band(up, skirt + 5.2, skirt + 6.6, .1, 0x7f9a9f, 30.)
        for a, b, o in s.run(up, 3.6): m = a + o * .12; s.add(0xaeb3b1, _beam((*m, s.z + skirt + 3.), (*m, s.z + H - 1.1), .2), 9.)
        s.hip(grow(up, -4.), H, 2.6, 0xe3e5e2, 0., .12)


@mall('w182827364', 90., 20., floors=0, year=2014)
def ocbc_arena(s, p):
    """OCBC Arena, the indoor courts."""
    sports_hall(s, 20.)


@mall('w182827362', 300., 20., floors=0, year=2014)
def aquatic_centre(s, p):
    """OCBC Aquatic Centre."""
    sports_hall(s, 20.)


@mall('w182827363', 45., 10.9, floors=0, year=2014)
def north_arc(s, p):
    """The north-east stretch of the ring."""
    plinth(s, s.geom, 10.9)


@mall('w182827368', 330., 10.9, floors=0, year=2014)
def north_west_arc(s, p):
    """The northern stretch of the ring."""
    plinth(s, s.geom, 10.9)


@mall('w358462344', 200., 10., floors=0, year=2014)
def sports_library(s, p):
    """Sports Hub Library: a low glass hall, bright green."""
    g = clean(s.geom, .3); s.lit(g, 0, 10., 0x63b36a, 11, 0x5aa861); s.band(g, 9.2, 10.4, .4, WHITE)
    for h in (3.3, 6.6): s.band(g, h, h + .35, .15, 0x2f8f3c)
    for a, b, o in s.run(g, 2.): m = a + o * .12; s.add(0x2f7f3a, _beam((*m, s.z + .2), (*m, s.z + 9.2), .12), 7.)


@mall('w358462353', 200., 14.5, floors=0, year=2014)
def ocbc_square(s, p):
    """The square between the mall and the Indoor Stadium, under white steel arches that carry a skin of clear air cushions."""
    g = clean(s.geom, .3); q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]; e = (q[1] - q[0], q[2] - q[1]); L, W = (np.hypot(*v) for v in e); u, v = e[0] / L, e[1] / W; o = q[0]
    if L < W: o, u, v, L, W = q[0], v, u, W, L
    P = lambda a, b, h: (*(o + u * a + v * b), s.z + h); rise = lambda b: 9.2 + 4.6 * (1 - (2 * b / W - 1) ** 2); N, M = max(3, round(L / 9.)), 12
    for i in range(N + 1):
        a = L * i / N
        for k in range(M): b0, b1 = W * k / M, W * (k + 1) / M; s.add(WHITE, _beam(P(a, b0, rise(b0)), P(a, b1, rise(b1)), .42) + _beam(P(a, b0, rise(b0) - 1.1), P(a, b1, rise(b1) - 1.1), .22) + _beam(P(a, b0, rise(b0) - 1.1), P(a, b1, rise(b1)), .16), 14.)
        for b in (0, W): s.add(WHITE, _beam(P(a, b, -.5), P(a, b, 9.3), .5), 20.)
    for i in range(N):
        a0, a1 = L * i / N + .3, L * (i + 1) / N - .3
        for k in range(M):
            b0, b1 = W * k / M + .1, W * (k + 1) / M - .1; m = .5 * (a0 + a1); t = [P(a0, b0, rise(b0)), P(m, b0, rise(b0) + .55), P(a1, b0, rise(b0)), P(a0, b1, rise(b1)), P(m, b1, rise(b1) + .55), P(a1, b1, rise(b1))]
            s.add(0xe4ebee, _quad(t[0], t[1], t[4], t[3]) + _quad(t[1], t[2], t[5], t[4]) + _quad(t[3], t[4], t[1], t[0]) + _quad(t[4], t[5], t[2], t[1]), 30.)
