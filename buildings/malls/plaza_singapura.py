"""Plaza Singapura."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _cap, _edges, _quad, _wall


@mall('w539767937', 200., 42.5, floors=0, year=1974)
def plaza_singapura(s, p):
    """White ribbons that wave across a dark glass front and pinch it into eye shapes, a cream block behind, a spiral car ramp, and the banded green glass wing in front."""
    old, wing = clean(p['w372072125'], .2), clean(p['w372072104'], .2); cream, white = 0xe6e0d0, 0xeeeeea; R = np.array([29298., 31481.]); ramp = shapely.Point(R).buffer(12.5, quad_segs=6); body = clean(shapely.difference(old, ramp.buffer(1.5)), .2)
    e = max(((a, b) for a, b in _edges(body)), key=lambda q: (q[1] - q[0]) @ np.array([.94, -.33]) if 40 < np.hypot(*(q[1] - q[0])) < 90 else -1e9); L = np.hypot(*(e[1] - e[0])); t = (e[1] - e[0]) / L; n = np.array([t[1], -t[0]])
    s.lit(body, 0, 32, cream, 8, 0xbdb9ae); s.band(body, 6., 7.4, .3, 0xb98973)
    for a, b, o in s.run(body, 7.5, lambda m, k: k @ n < .7): s.add(cream, _beam((*(a + o * .3), s.z + 7), (*(a + o * .3), s.z + 32), 1.1), 14.)
    f = lambda u, h, o: (*(e[0] + t * u + n * o), s.z + h); N = 48; U = np.linspace(-1.5, L + 1.5, N + 1); s.add(0x55636f, _quad(f(0, 7, .8), f(L, 7, .8), f(L, 33, .8), f(0, 33, .8)))
    for u in np.arange(2., L, 2.4): s.add(0x74838e, _beam(f(u, 7, .85), f(u, 33, .85), .16), 6.)
    for h in np.arange(9., 33, 2.4): s.add(0x74838e, _beam(f(0, h, .85), f(L, h, .85), .16), 6.)
    wave = lambda u, k: 9. + 6.6 * k + 2.9 * math.sin(2 * math.pi * u / 34 + math.pi * k + .6)
    for k in range(4):                                                                 # ribbons, thicker where two of them meet
        for a, b in zip(U[:-1], U[1:]): s.add(white, _quad(f(a, wave(a, k) - .9, 2.6), f(b, wave(b, k) - .9, 2.6), f(b, wave(b, k) + .9, 2.6), f(a, wave(a, k) + .9, 2.6)) + _quad(f(a, wave(a, k) + .9, 2.6), f(b, wave(b, k) + .9, 2.6), f(b, wave(b, k) + .9, .8), f(a, wave(a, k) + .9, .8)) + _quad(f(a, wave(a, k) - .9, .8), f(b, wave(b, k) - .9, .8), f(b, wave(b, k) - .9, 2.6), f(a, wave(a, k) - .9, 2.6)), 26.)
    for a, b in zip(U[:-1], U[1:]): s.add(white, _quad(f(a, wave(a, 3), 2.5), f(b, wave(b, 3), 2.5), f(b, 35.5, 2.5), f(a, 35.5, 2.5)) + _quad(f(a, 35.5, 2.5), f(b, 35.5, 2.5), f(b, 35.5, -3), f(a, 35.5, -3)) + _quad(f(b, 31.8, -3), f(a, 31.8, -3), f(a, 35.5, -3), f(b, 35.5, -3)))
    s.add(white, _quad(f(-1, 6.6, 0), f(L + 1, 6.6, 0), f(L + 1, 6.9, 6), f(-1, 6.9, 6)) + _quad(f(-1, 6.1, 6), f(L + 1, 6.1, 6), f(L + 1, 6.9, 6), f(-1, 6.9, 6)))
    s.box(shapely.Point(R).buffer(8), 0, 30, 0x6f7173)                                         # the ramp
    for k in range(8): h = 3.4 * k; s.add(0xd2d1cb, _wall(ramp, s.z + h, s.z + h + 1.5) + _cap(ramp, s.z + h + 1.5) + _cap(ramp, s.z + h), 40.)
    s.box(ramp, 27, 31, 0xc4b3a2, 0xb0aea6); s.add(0xe4e4df, _wall(ramp, s.z + 32, s.z + 32.6) + _wall(ramp, s.z + 33.2, s.z + 33.8), 14.)
    s.lit(grow(wing, -.7), 0, 41, 0x55807a, 10, 0xb9b8ae)
    for k in range(10): h = 4 + 4 * k; s.band(wing, h - .5, h + .5, .2, 0xe2dcca, 30.)
    s.band(wing, 38., 42.5, -.2, 0xd9d3c2)
