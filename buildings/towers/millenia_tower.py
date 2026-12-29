"""Millenia Tower, 223 m, 1996: a square pale granite shaft of small square windows, round glazed bays at its corners near the
top and a tall truncated pyramid roof of bronze-silver lattice.
At night the pyramid glows warm from inside."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam, _cap, _quad
from ..kit.tower import CURTAIN, DARK, GREY, PUNCHED


@tower('w48035153', 208., 223., floors=41, year=1996)
def millenia_tower(s, p):
    stone, pale, metal, rib = 0xaaa49a, 0xc0bcb2, 0x9a9484, 0xb9b4a4
    A, D = s.A, s.D
    R = lambda a, d: shapely.Polygon([s.c + s.r * u + s.f * v for u, v in ((-a, -d), (a, -d), (a, d), (-a, d))])
    body = shapely.difference(R(A - .5, D - .5), shapely.union_all([shapely.Point(s.c + s.r * u * A + s.f * v * D).buffer(3.5, quad_segs=1) for u in (-1, 1) for v in (-1, 1)]))
    s.clad(clean(body), -1, 192, stone, 41, PUNCHED, DARK); s.band(clean(body), 190.5, 193, .4, pale, 30.)
    for u in (-1, 1):
        for v in (-1, 1):                                                                # the round bays
            c = s.c + s.r * u * (A - 4.) + s.f * v * (D - 4.); q = shapely.Point(c).buffer(4.4, quad_segs=3)
            s.clad(q, 150, 190, pale, round(190 / 4.7), CURTAIN, GREY)
            for h in (150, 160, 170, 180, 189): s.band(q, h, h + 1.2, .25, pale, 12.)
    s.clad(R(A - 3, D - 3), 192, 198, stone, 42, CURTAIN, DARK)
    lo, hi = R(A - 2.2, D - 2.2), R(A * .36, D * .36); L, H = shapely.get_coordinates(lo.exterior)[:-1], shapely.get_coordinates(hi.exterior)[:-1]
    for i in range(4):
        j = (i + 1) % 4; a, b, c, d = (*L[i], s.z + 198), (*L[j], s.z + 198), (*H[j], s.z + 223), (*H[i], s.z + 223); s.add(metal, _quad(a, b, c, d))
        out = (L[i] + L[j]) / 2 - s.c; out = out / np.linalg.norm(out) * .25
        for k in range(8):
            t = k / 7; s.add(rib, _beam((*(L[i] + (L[j] - L[i]) * t + out), s.z + 198), (*(H[i] + (H[j] - H[i]) * t + out), s.z + 223), .35), 12.)
        for t in (0, .33, .66, 1.): s.add(rib, _beam((*(L[i] + (H[i] - L[i]) * t + out), s.z + 198 + 25 * t), (*(L[j] + (H[j] - L[j]) * t + out), s.z + 198 + 25 * t), .5), 14.)
    s.add(pale, _cap(hi, s.z + 223))
