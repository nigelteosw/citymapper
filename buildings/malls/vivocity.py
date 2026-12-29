"""VivoCity."""
import math
import numpy as np
import shapely
import shapely.affinity
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _cap, _quad, _wall

WHITE = 0xecebe7
GREEN = 0x7fa25a


@mall('w46671408', 180., 28., floors=0, year=2006, name='VivoCity')
def vivocity(s, p):
    """Toyo Ito's white waves: a car park wrapped in a sheet with bone-like holes, plain and textured boxes behind it, and rippling terraces towards the sea."""
    car, box, mid, sky = (clean(p[o], .25) for o in ('w469423364', 'w469423348', 'w469423343', 'w469423362'))
    def bones(n, slant=.35):
        def f(U, H):
            r = np.random.default_rng(n); out = []; u = 4.
            while u < U - 3:
                w, h = r.uniform(1.6, 3.2), r.uniform(4., 8.); lo = r.random() < .5; y = r.uniform(1., 6.) if lo else r.uniform(H - 9, H - 5); e = shapely.affinity.scale(shapely.Point(0, 0).buffer(1, quad_segs=5), w, h)
                out.append(shapely.affinity.translate(shapely.affinity.skew(e, xs=math.degrees(slant) * r.uniform(.3, 1.4)), u, y)); u += w * 2 + r.uniform(-.6, 2.2)
            return out
        return f
    wave = lambda H, k: lambda u: H + 1.4 * math.sin(u * .31 + k) + .9 * math.sin(u * .13 + 2 * k)
    s.box(grow(car, -1.4), 0, 25, 0x4a4f53, 0xb4b6b4); s.skin(car, 0, 27, bones(3), WHITE, 0., top=wave(26, 1.)); c = s.at(0, 0); e = max(shapely.get_coordinates(car), key=lambda q: q[0]); q = e + (-13, 0)
    s.add(0x5c6165, _wall(shapely.Point(q).buffer(9), s.z + 25, s.z + 28)); s.add(0x8c9092, _cap(shapely.Point(q).buffer(9).difference(shapely.Point(q).buffer(4)), s.z + 27.6))     # head of the spiral ramp
    r = car.centroid; s.box(shapely.box(r.x - 38, r.y - 7, r.x - 18, r.y + 5), 25, 28, 0x6a6f73, 0x9ea2a3)
    s.box(box, 0, 22, 0xb7babb, 0xc6c7c4); s.panels(box, 1, 21, 5., 3.6, (0xc3c6c7, 0xbabdbf, 0xcbcdcd), .1); s.box(grow(mid, -.2), 0, 17, 0x737779, 0xc9cac6)
    s.lit(grow(sky, -4.5), 0, 11.4, 0xd9dad6, 6, 0xc2bba9); s.solid.append(grow(sky, -4.5)); s.slab(sky, 6.2, WHITE, 1.1); s.slab(sky, 12., WHITE, 1.5, 0xcfc9b8); s.rail(sky, 12.); s.rail(sky, 6.2)
    g = clean(shapely.intersection(shapely.buffer(sky, -16), shapely.box(*sky.bounds)), .3); pool = clean(shapely.buffer(shapely.buffer(g, -17), 8), .4); s.add(0x86b9c2, _cap(pool, s.z + 12.12)); s.add(GREEN, _cap(shapely.difference(g, shapely.buffer(pool, 3)), s.z + 12.08))
    s.cols(sky, 0, 11., 11., .6, WHITE, 2.2)
    for o, h in (('w469423331', 17.), ('w172360767', 17.), ('w172360768', 17.), ('w469423336', 17.), ('w469423340', 12.)):      # restaurants under overhanging lids
        if o in p: g = clean(p[o], .25); s.lit(grow(g, -2.4), 0, h - 1, 0xd9dad6, 6); s.slab(g, 6.2, WHITE, 1.1); s.slab(g, 11.8, WHITE, 1.2); s.rail(g, 11.8); s.slab(shapely.buffer(g, 1.5), h, WHITE, 1.2, 0xdedcd4); s.cols(g, 0, h - 1, 9., .5, WHITE, 1.4)
    for o in ('w469423354', 'w469423365', 'w469423350'): g = clean(p[o], .25); s.lit(grow(g, -2), 0, 5, 0xd9dad6, 6); s.slab(g, 6., WHITE, 1.1, 0x9fb08a)
    b = mid.bounds; n = np.array([-.17, .985]); a = np.array([b[0] + 14, mid.bounds[3] - 34])                                    # the rolled sign over the plaza
    s.add(WHITE, [t for k in range(10) for t in _quad(*[(*(a + np.array([x, 0]) + n * (6 * math.cos(v))), s.z + 14 + 7.5 * math.sin(v)) for x, v in ((0, k * .4 - .6), (30, k * .4 - .6), (30, k * .4 - .2), (0, k * .4 - .2))])])
