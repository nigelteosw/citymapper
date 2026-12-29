import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _parts, _quad, _wall
from ..kit.shell import Shell


@landmark('w256163011', high=35., year=2002, solid=-4.5)
@landmark('w256163012', high=35., year=2002, solid=-4.5)
def esplanade(geom, z):
    """Two glass shells under hooded aluminium sunshades, each on a white ring carried by V-shaped legs."""
    g = shapely.simplify(shapely.buffer(shapely.buffer(geom, -8), 8), .3); ring, top = 9., 35.; part = {k: [] for k in ('glass', 'fin', 'white', 'lobby')}
    s = Shell(g, g.centroid.coords[0], lambda p: z + ring + (top - ring) * (1 - p ** 2.2) ** .6, spine=.5); N, M = 92, 20
    rho = [math.sin(math.pi / 2 * (1 - k / M)) ** .8 for k in range(M + 1)]; T = lambda i: 2 * math.pi * i / N
    for k in range(M):
        for i in range(0, N, 2): part['glass'] += _quad(s.at(rho[k], T(i), -.2), s.at(rho[k], T(i + 2), -.2), s.at(rho[k + 1], T(i + 2), -.2), s.at(rho[k + 1], T(i), -.2))
    for k in range(M - 1):                                                         # hoods in staggered rows, folded along the middle, open below
        for i in range(N):
            m = i + .5 * (k % 2); a, b, t = s.at(rho[k], T(m - .5)), s.at(rho[k], T(m + .5)), s.at(rho[k + 2], T(m), .15); n = s.out(max(rho[k], .1), T(m)); base = (a + b) / 2
            p = base + n * min(np.linalg.norm(b - a) * .6, 1.9) - (t - base) * .1; part['fin'] += [(t, a, p), (t, p, b)]
    for i in range(N): part['white'] += _beam(s.at(1, T(i)), s.at(1, T(i + 1)), 1.1)
    P = 26
    for i in range(P):
        a, b, m = 2 * math.pi * i / P, 2 * math.pi * (i + 1) / P, 2 * math.pi * (i + .5) / P; f = s.at(.95, m); f[2] = z - .5
        for q in (a, b): part['white'] += _beam(f, s.at(1, q, -.3), .7)
    part['lobby'] += _wall(shapely.buffer(g, -4.5), z - .5, z + ring + 2)
    return _parts(part, dict(glass=0x3f5a59, fin=0xb9b5a4, white=0xe9e8e2, lobby=0x4a5f66), dict(fin=5., white=8.))
