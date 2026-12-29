import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _quad, _wall


@landmark('w182827369', high=82.5, year=2014, solid=-.3, pieces=12.)
def dome(geom, z):
    """National Stadium. A 300 m spherical cap, 82.5 m high, of white triangular trusses. Pale cladding covers the upper part; below it open louvres show
    between the trusses. A slot runs from the south-west rim over the crown and is closed by two sliding panels, leaving a mouth that looks to the city."""
    c = np.array(geom.centroid.coords[0]) + (-6, -1); R, rise, a0 = 196., 70., 149.; foot = 12.5; ax = math.radians(39.5); u = np.array([math.cos(ax), math.sin(ax)]); n = np.array([-u[1], u[0]])      # u points up the slot, away from the mouth
    hh = lambda r, d=0.: z + foot + math.sqrt(max((R + d) ** 2 - r * r, 0)) - (R - rise)
    P = lambda r, t, d=0.: (c[0] + r * math.cos(t), c[1] + r * math.sin(t), hh(r, d))
    S = lambda s, w, d=0.: (*(c + u * s + n * w), hh(math.hypot(s, w), d))                                # the same surface in slot coordinates
    slot = lambda r, t: r * math.cos(t - ax) < 64 and abs(r * math.sin(t - ax)) < 37
    part = {k: [] for k in ('clad', 'seam', 'truss', 'louvre', 'panel', 'edge', 'dark', 'base', 'red', 'white', 'turf', 'deck')}
    N, lo = 120, 127.; radii = [0, 14, 28, 42, 56, 70, 84, 98, 112, lo]
    def patch(k, r0, r1, t0, t1, d=0., deep=2):
        """A piece of shell, cut finer where it meets the slot so that the edge comes out straight."""
        q = [(r0, t0), (r1, t0), (r1, t1), (r0, t1)]; hit = [slot(*v) for v in q]
        if all(hit): return
        if any(hit) and deep:
            rm, tm = (r0 + r1) / 2, (t0 + t1) / 2
            for v in ((r0, rm, t0, tm), (rm, r1, t0, tm), (r0, rm, tm, t1), (rm, r1, tm, t1)): patch(k, *v, d, deep - 1)
            return
        if slot((r0 + r1) / 2, (t0 + t1) / 2): return
        part[k] += _quad(*[P(r, t, d) for r, t in q])
    T = [2 * math.pi * i / N for i in range(N + 1)]
    for r0, r1 in zip(radii[:-1], radii[1:]):
        for i in range(N): patch('clad', r0, r1, T[i], T[i + 1])
    # louvres: thin sloping blades with dark gaps between them, down to the rim
    for i in range(N):
        for k in range(7): r = lo + 1 + k * 3.1; patch('louvre', r, r + 2., T[i], T[i + 1], .2, 0)
        patch('dark', lo - 8, a0, T[i], T[i + 1], -4., 0)
    # two families of trusses wind up from the rim in opposite directions and cross, making the diamond pattern
    M, rs = 30, np.linspace(a0, 40, 19)
    for sg in (-1, 1):
        for j in range(M):
            t = lambda r: 2 * math.pi * (j + .25) / M + sg * .62 * (1 - (r - 40) / (a0 - 40)) ** .8
            for r0, r1 in zip(rs[:-1], rs[1:]):
                if slot(r0, t(r0)) or slot(r1, t(r1)): continue
                bare = r0 > lo; part['truss' if bare else 'seam'] += _beam(P(r0, t(r0), .6 if bare else -.1), P(r1, t(r1), .6 if bare else -.1), 1.7 if bare else .7)
    for i in range(N):
        if not slot(a0, T[i]): part['truss'] += _beam(P(a0, T[i], .3), P(a0, T[i + 1], .3), 1.6)
        if not slot(lo, T[i]): part['truss'] += _beam(P(lo, T[i], .2), P(lo, T[i + 1], .2), .9)
    # trussed arches along both sides of the slot
    ss = np.linspace(-144, 64, 27)
    for w in (-38.5, 38.5):
        for a, b in zip(ss[:-1], ss[1:]): part['truss'] += _beam(S(a, w, .4), S(b, w, .4), 1.6) + _beam(S(a, w * .96, -5), S(b, w * .96, -5), .8) + _beam(S(a, w, .4), S(b, w * .96, -5), .5)
    # the sliding panels ride 3 m above the fixed roof and meet over the middle of the slot
    s0, s1, wide = -112., 70., 49.; sv, wv = np.linspace(s0, s1, 16), np.linspace(.5, wide, 7); lift = 4.
    for sg in (-1, 1):
        for a, b in zip(sv[:-1], sv[1:]):
            for w0, w1 in zip(wv[:-1], wv[1:]): part['panel'] += _quad(S(a, sg * w0, lift), S(b, sg * w0, lift), S(b, sg * w1, lift), S(a, sg * w1, lift))
            part['edge'] += _quad(S(a, sg * wide, .3), S(b, sg * wide, .3), S(b, sg * wide, lift), S(a, sg * wide, lift)); part['seam'] += _beam(S(a, sg * 17, lift), S(b, sg * 17, lift), .5) + _beam(S(a, sg * 33, lift), S(b, sg * 33, lift), .5)
        for w0, w1 in zip(wv[:-1], wv[1:]):
            part['edge'] += _quad(S(s1, sg * w0, .3), S(s1, sg * w1, .3), S(s1, sg * w1, lift), S(s1, sg * w0, lift)) + _quad(S(s0, sg * w0, -1), S(s0, sg * w1, -1), S(s0, sg * w1, lift), S(s0, sg * w0, lift))
            part['truss'] += _beam(S(s0, sg * w0, -5), S(s0, sg * w1, -5), .7) + _beam(S(s0, sg * w0, 0), S(s0, sg * w1, -5), .4) + _beam(S(s0, sg * w0, lift - .4), S(s0, sg * w1, lift - .4), 1.)
    for a, b in zip(sv[:-1], sv[1:]): part['dark'] += _beam(S(a, 0, lift - .2), S(b, 0, lift - .2), .9)
    # seating bowl and pitch, seen through the mouth
    bowl = lambda r, t: (c[0] + r * math.cos(t), c[1] + r * math.sin(t)); K = 90; tv = [2 * math.pi * i / K for i in range(K + 1)]; rng = np.random.default_rng(4)
    for i in range(K):
        mouth = abs((tv[i] - ax - math.pi + math.pi) % (2 * math.pi) - math.pi) < .28
        for k in range(10):
            r0, r1 = 66 + 7 * k, 73 + 7 * k; h0, h1 = [z + 1.5 + (.32 * k + .035 * k * k) * 4. * (.35 if mouth else 1.) for k in (k, k + 1)]
            q = [(*bowl(r0, tv[i]), h0), (*bowl(r1, tv[i]), h1), (*bowl(r1, tv[i + 1]), h1), (*bowl(r0, tv[i + 1]), h0)]; part['red' if rng.random() > .3 - .02 * k else 'white'] += _quad(*q)
    disc = shapely.Point(c).buffer(67, quad_segs=16); part['turf'] += _cap(disc, z + 1.4)
    # podium: dark panelled wall with a terrace on top
    drum = shapely.difference(shapely.make_valid(geom), shapely.Point(c).buffer(136, quad_segs=24)); outer = shapely.Polygon([r for p in shapely.get_parts(geom) if p.area > 1e4 for r in p.exterior.coords])
    part['deck'] += _cap(drum, z + 10.); part['base'] += _wall(outer, z - 1, z + 11.1); part['dark'] += _wall(shapely.Point(c).buffer(a0 - 2, quad_segs=24), z + 10, z + foot)
    rgb = dict(clad=0xc9ced2, seam=0xf0f2f3, truss=0xf4f5f5, louvre=0xe3e6e8, panel=0xe2e6ea, edge=0xb7bdc2, dark=0x59626a, base=0x4a4b4e, red=0x9c3f3b, white=0xb9a9a2, turf=0x5f9a4c, deck=0xb9b6ae)
    return [(rgb[k], np.array(v), 8. if k in ('seam', 'louvre') else 14. if k == 'truss' else 30.) for k, v in part.items() if v]
