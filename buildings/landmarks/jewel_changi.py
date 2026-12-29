import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _parts, _quad, _wall
from ..kit.shell import Shell


@landmark('w744520551', high=37., floors=10, year=2019, solid=-.5)
def jewel(geom, z):
    """A flattened glass doughnut, 200 by 150 m, that dips in the middle to the opening where the waterfall drops."""
    g = shapely.simplify(shapely.buffer(shapely.buffer(max(shapely.get_parts(geom), key=shapely.area), -14), 14), .3); top, c0, hole = 37., .52, .07; part = {k: [] for k in ('g0', 'g1', 'g2', 'steel', 'ring', 'water')}
    def lift(p):
        if p > c0: return z + 2 + (top - 2) * max(1 - ((p - c0) / (1 - c0)) ** 2.3, 0) ** .55
        return z + top - 15 * ((c0 - p) / (c0 - hole)) ** 1.9
    s = Shell(g, g.centroid.coords[0], lift); N = 84; u = np.linspace(0, 1, 23); rho = 1 - (1 - hole) * u ** 1.12; T = lambda i: 2 * math.pi * i / N; rng = np.random.default_rng(8)
    def strip(a, b, w):
        """A flat steel bar lying on the glass."""
        d = b - a; e = np.cross(d, s.out(.5, 0) if abs(d[2]) < 1e-6 else np.cross(np.cross(d, [0, 0, 1.]), d)); e = e / max(np.linalg.norm(e), 1e-9) * w / 2; return _quad(a - e, b - e, b + e, a + e)
    for k in range(len(rho) - 1):
        n = N if rho[k] > .3 else N // 2 if rho[k] > .14 else N // 4; f = N // n; sh = f * .5 * (k % 2); sh1 = f * .5 * ((k + 1) % 2)
        for i in range(0, N, f):                                                   # rows of triangles, each row shifted by half
            a, b = s.at(rho[k], T(i + sh)), s.at(rho[k], T(i + f + sh)); o = sh1 if sh1 else f; c, d = s.at(rho[k + 1], T(i + (f * .5 if not k % 2 else f))), s.at(rho[k + 1], T(i + (f * 1.5 if not k % 2 else 2 * f)))
            for t in ((a, b, c), (b, d, c)): part[f'g{rng.integers(3)}'].append(t)
            up = np.array([0, 0, .12])
            for p, q in ((a, b), (a, c), (b, c)): part['steel'] += strip(p + up, q + up, .42)
    for i in range(24): part['ring'] += _beam(s.at(hole, 2 * math.pi * i / 24), s.at(hole, 2 * math.pi * (i + 1) / 24), 1.3)
    for i in range(N): part['ring'] += _beam(s.at(1, T(i), -.6), s.at(1, T(i + 1), -.6), 1.8)
    eye = shapely.Polygon([s.at(hole, 2 * math.pi * i / 24)[:2] for i in range(24)]); part['water'] += _cap(eye, s.lift(hole) - .8); part['ring'] += _wall(g, z - 1.5, z + 2)
    return _parts(part, dict(g0=0x7894a1, g1=0x88a3ae, g2=0x6c8997, steel=0xe6eaeb, ring=0xdfe2e2, water=0xd6eef4), dict(steel=4.))
