import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _parts, _quad
from ..kit.shell import Shell


def conservatory(high, west, first, last):
    """A glasshouse of dark glass hung under white arches, which fan out from its landward side and stand clear of the glass."""
    def model(geom, z):
        g = shapely.simplify(shapely.buffer(shapely.buffer(max(shapely.get_parts(geom), key=shapely.area), -6), 6), .3); c = np.array(g.centroid.coords[0]); q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
        e = q[1] - q[0] if np.hypot(*(q[1] - q[0])) > np.hypot(*(q[2] - q[1])) else q[2] - q[1]; L = np.hypot(*e); e = e / L * (1 if e[0] > 0 else -1); n = np.array([-e[1], e[0]])      # e points east, n to the bay
        s = Shell(g, c + e * L * west + n * 3, lambda p: z + high * max(1 - p ** 1.9, 0) ** .72); part = {k: [] for k in ('g0', 'g1', 'bar', 'rib')}; N, M = 72, 14; rho = np.linspace(0, 1, M + 1) ** .8; T = lambda i: 2 * math.pi * i / N; turn = math.atan2(e[1], e[0])
        for k in range(M):
            for i in range(N):
                a, b, c1, d = s.at(rho[k], T(i)), s.at(rho[k + 1], T(i)), s.at(rho[k + 1], T(i + 1)), s.at(rho[k], T(i + 1)); part['g0' if (i + k) % 2 else 'g1'] += _quad(a, b, c1, d)
        own = Shell(g, c, s.lift); R = 17
        for i in range(R):
            t = i / (R - 1); near, far = [math.radians(a + (b - a) * t) + turn for a, b in (first, last)]
            a, b = own.at(1, near)[:2], own.at(1, far)[:2]; K = 26; pts = []
            for k in range(K + 1):
                u = k / K; x, y = a + (b - a) * u; p = s.over(x, y); pts.append(p + np.array([0, 0, 1]) * (1. + 3.2 * math.sin(math.pi * u) ** .7) + np.r_[(b - a) / np.hypot(*(b - a)) * 2.2 * max(u - .75, 0) * 4, 0])
            for p, q in zip(pts[:-1], pts[1:]): part['rib'] += _beam(p, q, 1.25)
            for k in range(3, K, 4): part['bar'] += _beam(pts[k], s.over(*pts[k][:2]), .3)
        return _parts(part, dict(g0=0x587f8a, g1=0x4b727e, bar=0xdfe4e4, rib=0xf1f2f0), dict(bar=3., rib=12.))
    return model


landmark('w171142595', high=38., year=2012, solid=-.5)(conservatory(38., .1, (-8, -78), (28, 206)))        # Flower Dome
landmark('w171142597', high=58., year=2012, solid=-.5)(conservatory(58., .1, (-20, -92), (22, 196)))        # Cloud Forest
