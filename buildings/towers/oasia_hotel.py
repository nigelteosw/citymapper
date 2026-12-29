"""Oasia Hotel Downtown, 193 m, 2016: a red mesh tower overgrown with creepers. Green rounded corners, red screens between them,
great open sky terraces one can see into, and a red open cap that curves in at the top.
At night the terraces and the cap glow warm."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import bush, clean
from ..kit.shapes import _beam, _quad
from ..kit.tower import DARK, PUNCHED

GREENS = (0x55703f, 0x66803f, 0x47602f, 0x747c40)


@tower('w393100847', 9., 193., floors=30, year=2016)
def oasia_hotel(s, p):
    red, rose, core, deck = 0xa9534e, 0xbd6d68, 0x55585a, 0x8a877e
    g = clean(s.geom); A, D = s.A, s.D
    R = lambda u0, u1, v0, v1: shapely.Polygon([s.c + s.r * u + s.f * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    for u in (-1, 1):
        for v in (-1, 1):                                                               # the four green corners
            q = clean(shapely.intersection(g, R(*sorted((u * (A - 13), u * (A + 1))), *sorted((v * (D - 13), v * (D + 1))))))
            s.box(q, -1, 166, GREENS[(u > 0) + (v > 0)], deck)
            for a, b, n in s.run(q, 5., lambda m, n: n @ (s.r * u + s.f * v) > .3):        # patches of other greens, and bare mesh
                t = b - a
                for h in np.arange(4, 160, 11.):
                    y = h + s.rng.uniform(-3, 3); c = [a + n * .12 + t * .05, b + n * .12 - t * .05]; rgb = int(s.rng.choice((*GREENS, *GREENS, red)))
                    s.add(rgb, _quad((*c[0], s.z + y), (*c[1], s.z + y), (*c[1], s.z + y + s.rng.uniform(3, 8)), (*c[0], s.z + y + s.rng.uniform(3, 8))), 9.)
    s.box(R(-8, 8, -8, 8), -1, 166, core)
    for axis, ranges in ((0, ((-1, 23), (67, 110), (138, 166))), (1, ((-1, 38), (38, 74), (108, 166)))):
        for e in (-1, 1):                                                               # red screens, with the terraces left open
            E, half = (D, A - 12.5) if axis == 0 else (A, D - 12.5); r = ranges if e > 0 else tuple((a + 7 if a > 0 else a, b + 7 if b < 160 else b) for a, b in ranges)
            f = lambda u0, u1, d0, d1: R(u0, u1, *sorted((e * d0, e * d1))) if axis == 0 else R(*sorted((e * d0, e * d1)), u0, u1)
            for h0, h1 in r:
                s.clad(f(-half, half, E - 5, E - 1), h0, h1, red, round(h1 / 3.6), PUNCHED, DARK, deck)
                for u in np.linspace(-half + 1.5, half - 1.5, 6):
                    q = f(u - .25, u + .25, E - 1, E - .3); s.box(q, max(h0, 4), h1, rose, fine=8.)
            for h0, h1 in zip(r[:-1], r[1:]):
                q = f(-half, half, 8, E - 1.5); s.slab(q, h0[1] + .3, deck, 1.)
                for u in np.linspace(-half + 3, half - 3, 4):
                    c = s.c + (s.r * u + s.f * e * (E - 4) if axis == 0 else s.f * u + s.r * e * (E - 4)); s.add(GREENS[int(s.rng.integers(3))], bush(c[0], c[1], s.z + h0[1] + .3, s.rng.uniform(1.8, 3.), s.rng.uniform(3, 6), 6), 12.)
    # the cap: red mesh petals that curve in, parted over the middle of each face
    ring = shapely.get_coordinates(shapely.segmentize(shapely.geometry.polygon.orient(shapely.simplify(g, 1.)).exterior, 6.)); c = s.c
    at = lambda q, t: (*(c + (q - c) * (1 - .42 * t ** 2.2)), s.z + 165 + 28 * t)
    for a, b in zip(ring[:-1], ring[1:]):
        m = (a + b) / 2 - c; along = min(abs(m @ s.r), abs(m @ s.f))                     # distance from the middle of this face
        for t0, t1 in ((0, .25), (.25, .5), (.5, .75), (.75, 1.)):
            if along < 8. * (1 - t0) - 1: continue
            s.add(red, _quad(at(a, t0), at(b, t0), at(b, t1), at(a, t1)))
        s.add(rose, _beam(at(a, .5), at(b, .5), .6) + _beam(at(a, 1.), at(b, 1.), 1.), 14.)
    for q in ring[:-1:2]:
        for t0, t1 in ((0, .5), (.5, 1.)): s.add(rose, _beam(at(q, t0), at(q, t1), .5), 14.)
    s.slab(R(-A + 5, A - 5, -D + 5, D - 5), 167, deck)
