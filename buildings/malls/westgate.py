"""Westgate."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _cap, _edges, _quad, _wall


@mall('w158234014', 150., 98., floors=0, year=2013)
def westgate(s, p):
    """Shops round a tall open court under a dome of glass and steel, in projecting boxes of patterned silver and dark frames with strips of planting, and a blue glass office tower at the back."""
    g = clean(s.geom, .3); tw = clean(p['w679781363'], .3); full = clean(shapely.union(tw, p['w679781364']), .3); court = shapely.geometry.polygon.orient(grow(shapely.intersection(shapely.box(17893, 35128, 17976, 35182), grow(g, -20)), -.5)); ring = shapely.difference(g, court); ring = max(shapely.get_parts(ring), key=shapely.area); wall = 0x8b8179
    s.lit(grow(g, -.8), 0, 7, 0x6f8087, 6, 0xb7b4ad); e = [(*a, *b) for a, b in _edges(g)]; s.walls.append((wall, np.array(e), np.full(len(e), s.z + 6.), np.full(len(e), s.z + 30.), 6)); s.add(0xb7b4ad, _cap(ring, s.z + 29.8)); s.band(g, 29.4, 31., .4, 0x9d948b)
    s.add(0x9aa3a3, _wall(shapely.geometry.polygon.orient(court), s.z + 7, s.z + 30)); s.add(0x7f9468, _cap(court, s.z + 7.1))
    for i, (a, b, n) in enumerate(q for q in s.run(g, 15.) if np.hypot(*(q[1] - q[0])) > 9):
        t = (b - a); lo, hi, o = ((9, 21, 3.2), (15, 30.5, 2.2), (8, 28, 1.6), (17, 27, 3.6))[i % 4]; x, y = a + t * .06, b - t * .06; bx = shapely.geometry.polygon.orient(shapely.Polygon([x, y, y + n * o, x + n * o]))
        if i % 4 == 2: s.box(bx, lo, hi, 0x5b8145); continue                                # a wall of plants
        s.box(bx, lo, hi, 0xc4c9cc if i % 4 != 1 else 0x3e4144); s.panels(bx, lo + .4, hi - .4, 2.2, 2.2, (0xcfd4d6, 0xbcc2c5, 0xdadddf) if i % 4 != 1 else (0x6f8792, 0x7d95a0), .1, .92, .16, tri=i % 4 != 1)
    c = np.array(court.centroid.coords[0]); q = shapely.get_coordinates(shapely.segmentize(grow(court, 2), 5.))[:-1]; N = len(q); R = [(1., 0.), (.86, 5.), (.62, 9.2), (.32, 11.6), (0., 12.4)]; at = lambda i, k: (*(c + (q[i % N] - c) * R[k][0]), s.z + 30 + R[k][1])        # the dome
    for k in range(4):
        for i in range(N):
            f = _quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)) if k < 3 else [(at(i, 3), at(i + 1, 3), at(0, 4))]; s.add(0x6f929f if (i + k) % 3 else 0x83a5b0, f); s.add(0xd3d8d9, _beam(at(i, k), at(i + 1, k), .3) + _beam(at(i, k), at(i + (k < 3), k + 1), .28), 9.)
    s.lit(tw, 28, 98, 0x5f7f9f, 17, 0xb4b8ba); s.lit(full, 28, 94, 0x5f7f9f, 16, 0xb4b8ba); s.panels(full, 31, 94, 3., 4., (0x6889aa, 0x5a7a9a, 0x7797b5), .08, .6, .14); s.band(tw, 97.6, 99.2, .2, 0xc3cace)
