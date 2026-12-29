import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _parts, _post, _quad, _solid, _wall


@landmark('w45098520', high=29., floors=1, year=1894, solid=-4, pieces=0.)
def lau_pa_sat(geom, z):
    """1894 market hall: a ring of tiled roof on an octagon, eight gabled wings running in to a raised lantern, a gabled porch on each side, and a clock tower."""
    v = shapely.get_coordinates(shapely.geometry.polygon.orient(shapely.simplify(max(shapely.get_parts(geom), key=shapely.area), 1.)))[:-1]; c = v.mean(0); n = len(v); part = {k: [] for k in ('tile', 'ridge', 'sky', 'white', 'iron', 'wall', 'fan', 'clock', 'dark')}
    R = lambda f, h: [(*(c + (p - c) * f), z + h) for p in v]; eave, ridge, low = 4.6, 9.8, 6.4
    outer, crown, inner = R(1.04, eave), R(.77, ridge), R(.58, low)
    for i in range(n):
        j = (i + 1) % n; part['tile'] += _quad(outer[i], outer[j], crown[j], crown[i]) + _quad(crown[i], crown[j], inner[j], inner[i]); part['ridge'] += _beam(crown[i], crown[j], .55); part['white'] += _beam(outer[i], outer[j], .35)
        a, b = v[i], v[j]; m = (a + b) / 2 - c; L = np.hypot(*m); d = m / L; s = np.array([-d[1], d[0]]); X = lambda r, u, h: (*(c + d * r + s * u), z + h)
        r0, r1, w = 9., L * .77, 5.2                                               # wing from the lantern to the ring
        for e in (-1, 1): part['tile'] += _quad(X(r0, 0, ridge), X(r1, 0, ridge), X(r1, e * w, low), X(r0, e * w, low))
        part['ridge'] += _beam(X(r0, 0, ridge), X(r1, 0, ridge), .55)
        r2, w2, h2 = L * 1.12, 6., ridge - .7                                      # porch
        for e in (-1, 1): part['tile'] += _quad(X(r1, 0, h2), X(r2, 0, h2), X(r2, e * w2, eave + .3), X(r1, e * w2, eave + .3)); part['white'] += _beam(X(r2, 0, h2), X(r2, e * w2, eave + .3), .45); part['iron'] += _post(c + d * (r2 - .6) + s * e * (w2 - .8), .22, z, z + eave + .4)
        part['ridge'] += _beam(X(r1, 0, h2), X(r2, 0, h2), .4); f = r2 - .5; part['fan'].append((X(f, -w2 + .5, eave + .3), X(f, w2 - .5, eave + .3), X(f, 0, h2 - .3)))
        for k in range(1, 8): t = math.pi * k / 8; g = 3.4; part['white'] += _beam(X(f + .1, 0, eave + .4), X(f + .1, g * math.cos(t), eave + .4 + g * .95 * math.sin(t)), .14)
        for k in range(1, 9): part['iron'] += _post(c + (a + (b - a) * k / 9 - c) * 1.0, .18, z, z + eave + .3, 6)
    hub = shapely.Polygon([p[:2] for p in R(.6, 0)]); part['sky'] += _cap(hub, z + low - .3); hall = shapely.Polygon([p[:2] for p in R(.9, 0)]); part['wall'] += _wall(hall, z - .5, z + eave + 1.4); part['dark'] += _wall(shapely.buffer(hall, .05), z + .9, z + 3.2)
    ring = lambda r, h: [(*(c + (p - c) / np.hypot(*(p - c)) * r), z + h) for p in v]; A, B, C, D = ring(9.4, low - .5), ring(9.4, 12.2), ring(10.4, 12.), ring(3.4, 15.6)
    for i in range(n): j = (i + 1) % n; part['white'] += _quad(A[i], A[j], B[j], B[i]); part['tile'] += _quad(C[i], C[j], D[j], D[i]); part['ridge'] += _beam(C[i], C[j], .3)
    sq = lambda r: shapely.Polygon([c + r * np.array([math.cos(t), math.sin(t)]) for t in (np.arange(4) + .5) * math.pi / 2 + math.radians(20)])
    for r, h0, h1 in ((4.6, 14.4, 16.), (3.5, 16., 21.4), (4.1, 21.4, 21.9), (2.7, 21.9, 25.), (3.2, 25., 25.4)): part['white'] += _solid(sq(r), z + h0, z + h1)
    for a, b in _edges(sq(3.5)):
        o = np.array([(b - a)[1], -(b - a)[0]]) / np.hypot(*(b - a)) * .08
        for u in (.2, .55): p, q = a + (b - a) * u + o, a + (b - a) * (u + .25) + o; part['dark'] += _quad((*p, z + 16.8), (*q, z + 16.8), (*q, z + 20.4), (*p, z + 20.4))
    for a, b in _edges(sq(2.7)):
        t = (b - a) / np.hypot(*(b - a)); o = np.array([t[1], -t[0]]) * .1; m = (a + b) / 2 + o; ring_ = [(*(m + t * 1.25 * math.cos(k * math.pi / 8)), z + 23.5 + 1.25 * math.sin(k * math.pi / 8)) for k in range(17)]; part['clock'] += [((*m, z + 23.5), p, q) for p, q in zip(ring_[:-1], ring_[1:])]
    part['white'] += _lathe(*c, [(2.3, 0), (2., 1.1), (1., 2.4), (.8, 3.), (.35, 3.6), (.12, 4.), (.12, 6.), (0, 6.1)], z + 25.4, 8)
    return _parts(part, dict(tile=0xbb7156, ridge=0xe9e6de, sky=0x8c9a9f, white=0xf0ede4, iron=0x3f5f4c, wall=0xe6dcc0, fan=0xb9b48f, clock=0x46525c, dark=0x5a5a4e), dict(ridge=8., white=6., iron=4., clock=4., dark=6.))
