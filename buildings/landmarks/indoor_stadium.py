import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _edges, _lathe, _quad, _solid


@landmark('w530727666', high=45.5, year=1989, solid=lambda g: shapely.affinity.scale(shapely.minimum_rotated_rectangle(g), .84, .84))
def stadium(geom, z):
    """The corners of the hall point roughly along the compass; each is cut open where a stair comes up."""
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]; c = q.mean(0); q = c + (q - c) * 1.03
    if shapely.Polygon(q).exterior.is_ccw is False: q = q[::-1]
    eave, peak, N, K = 9.5, 45.5, 20, 14
    def rim(side, u):
        """Edge of the roof. Close to a corner it draws back, leaving an open notch between two upturned points."""
        a, b = q[side], q[(side + 1) % 4]; e = .062
        return a + (b - a) * (e + (1 - 2 * e) * u)
    def height(t, u):
        """t runs from the peak (0) to the eaves (1). Steep at the top, nearly flat at the rim, with the middle of each side sagging lowest."""
        hang = (1 - t) ** 1.75; lift = (2 * u - 1) ** 2
        return eave + (peak - eave) * hang + 3.6 * lift * t ** 1.5 - 1.6 * (1 - lift) * math.sin(t * math.pi) + 2.2 * max(abs(2 * u - 1) - .86, 0) / .14 * t ** 6
    sheet, under, ridge = [], [], []
    P = lambda s, t, u, d=0.: (*(c + (rim(s, u) - c) * t), z + height(t, u) - d)
    for s in range(4):
        for i in range(N):
            u0, u1 = i / N, (i + 1) / N
            for k in range(K):
                t0, t1 = (k / K) ** 1.3 + .008, ((k + 1) / K) ** 1.3 + .008 * (k < K - 1)
                sheet += _quad(P(s, t0, u0), P(s, t1, u0), P(s, t1, u1), P(s, t0, u1))
            ridge += _quad(P(s, 1, u0, 1.3), P(s, 1, u1, 1.3), P(s, 1, u1), P(s, 1, u0)); under += _quad(P(s, 1, u0, 1.3), P(s, .82, u0, 2.2), P(s, .82, u1, 2.2), P(s, 1, u1, 1.3))
        # paired ridges run down either side of each corner, with a recessed valley of glass between them
        n = (s + 1) % 4; ts = np.linspace(.02, 1, 15)
        for t0, t1 in zip(ts[:-1], ts[1:]):
            for a, u in ((s, 1.), (n, 0.)): ridge += _beam((*P(a, t0, u)[:2], P(a, t0, u)[2] + .35), (*P(a, t1, u)[:2], P(a, t1, u)[2] + .35), .9)
            if t1 < .84: under += _quad(P(s, t0, 1, 1.4), P(s, t1, 1, 1.4), P(n, t1, 0, 1.4), P(n, t0, 0, 1.4))
    ridge += _lathe(*c, [(2.6, 0), (2.1, 1.6), (.5, 2.6), (.18, 3.), (.18, 8), (0, 8.2)], z + peak - .6, 8)
    hall = shapely.Polygon(c + (q - c) * .84); foot = shapely.Polygon(c + (q - c) * 1.04); wall, glass, cols = [], [], []
    base = _solid(foot, z - 1, z + 1.4)
    for a, b in _edges(hall):
        n = 14
        for i in range(n):
            u0, u1 = i / n, (i + 1) / n; p0, p1 = a + (b - a) * u0, a + (b - a) * u1; m = max(abs(u0 + u1 - 1) - .74, 0)
            top = z + height(.84, (u0 + u1) / 2) - .8
            glass += _quad((*p0, z + 1.4), (*p1, z + 1.4), (*p1, z + 5.6), (*p0, z + 5.6)); wall += _quad((*p0, z + 5.6), (*p1, z + 5.6), (*p1, top + 1), (*p0, top + 1))
            d = p1 - p0; o = np.array([d[1], -d[0]]) / np.hypot(*d); cols += _beam((*(p0 + o * .5), z + 1), (*(p0 + o * 4.2), top - .6), .9)      # raking buttresses carry the eaves
    for s in range(4):        # stair and gateway at every corner
        d = q[s] - c; L = np.hypot(*d); d = d / L; n = np.array([-d[1], d[0]]); at = c + d * L * .93
        for k in range(7): o = at + d * (1.1 * k); base += _solid(shapely.Polygon([o - n * 7, o + d * 1.2 - n * 7, o + d * 1.2 + n * 7, o + n * 7]), z - 1, z + 2.9 - .4 * k)
        for e in (-1, 1): wall += _solid(shapely.Polygon([c + d * L * .8 + n * e * 7.2, at + d * 7 + n * e * 7.2, at + d * 7 + n * e * 8.2, c + d * L * .8 + n * e * 8.2]), z - 1, z + 7.5)
    return [(0xc9cdcb, np.array(sheet)), (0xe6e8e4, np.array(ridge)), (0x8d9190, np.array(under)), (0xd9d2c2, np.array(wall)), (0x3f4c54, np.array(glass)), (0xe3ddcf, np.array(cols), 8.), (0xb9b2a5, np.array(base))]
