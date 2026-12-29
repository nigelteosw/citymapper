"""Singapore Marriott Tang Plaza Hotel."""
import math
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.shapes import _beam, _cap, _quad, _wall

WHITE = 0xecebe7


@mall('w160969934', 242., 89., floors=0, year=1982, name='Singapore Marriott Tang Plaza Hotel', mapped=True)
def marriott(s, p):
    """The hotel above Tangs: a white eight-sided tower ringed by window bands, under a flared pagoda roof."""
    a = np.arange(8) * math.pi / 4 + math.pi / 8; c = np.array(s.geom.centroid.coords[0]); R = math.sqrt(s.geom.area / 2.83); oct_ = lambda r: shapely.Polygon([c + r * np.array([math.cos(t), math.sin(t)]) for t in a])
    s.box(oct_(R + 2), 17, 25, 0xe3e1d9); s.lit(oct_(R - .5), 24, 75, 0x59666e, 30)
    for k in range(17): h = 25 + k * 2.95; g = oct_(R); s.add(WHITE, _wall(g, s.z + h, s.z + h + 1.25) + _cap(g, s.z + h + 1.25) + _cap(g, s.z + h), 40.)
    for t in a: q = c + R * np.array([math.cos(t), math.sin(t)]); s.add(WHITE, _beam((*q, s.z + 24), (*q, s.z + 75), 1.5))
    s.box(oct_(R - .8), 75, 78, 0x9a3f36); prof = [(1.3, 76.6), (1.06, 79.2), (.78, 81.6), (.5, 84.), (.24, 87.), (.06, 89.)]; N = 8; tile, red = 0x62a08f, 0x97392f
    def pt(k, r, h, m): t = a[k % N] + m * math.pi / 4; d = 1 / math.cos(abs(m - .0) * math.pi / 4) if m else 1.; q0, q1 = [np.array([math.cos(a[j % N]), math.sin(a[j % N])]) for j in (k, k + 1)]; lift = (abs(2 * m - 1) ** 2.2) * 3.4 * max(r - .9, 0) / .4; return (*(c + R * r * (1 + .1 * abs(2 * m - 1) ** 2 * (r > 1.2)) * (q0 * (1 - m) + q1 * m)), s.z + h + lift)
    M = np.linspace(0, 1, 7)
    for k in range(N):
        for (r0, h0), (r1, h1) in zip(prof[:-1], prof[1:]):
            for m0, m1 in zip(M[:-1], M[1:]): s.add(tile if r1 < 1.05 else red, _quad(pt(k, r0, h0, m0), pt(k, r0, h0, m1), pt(k, r1, h1, m1), pt(k, r1, h1, m0)))
        for m0, m1 in zip(M[:-1], M[1:]): s.add(red, _quad(pt(k, 1.3, 76.2, m0), pt(k, 1.3, 76.2, m1), pt(k, .9, 77.6, m1), pt(k, .9, 77.6, m0)) + _quad(pt(k, 1.3, 76., m0), pt(k, 1.3, 76., m1), pt(k, 1.3, 76.7, m1), pt(k, 1.3, 76.7, m0)))
        for (r0, h0), (r1, h1) in zip(prof[:-1], prof[1:]): s.add(red, _beam(pt(k, r0, h0 + .2, 0), pt(k, r1, h1 + .2, 0), .7), 14.)
