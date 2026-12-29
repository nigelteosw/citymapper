"""OUE Bayfront, 100 m, 2011: a dark glass block framed like a picture, with a recessed loggia under its roof and a tall opening at the foot where
white columns lean. Beside it the OUE Tower, the old revolving restaurant: a white drum with a folded rim on a stem. At night office floors, the sign
and the foot of the block are lit."""
import math
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.shapes import _beam
from ..kit.tower import BANDS, CLEAR, CURTAIN, DARK, strip

WALL, WHITE = 0x46444a, 0xd9d8d2


@tower('w679032154', 82., 100., floors=19, year=2011)
def oue_bayfront(s, p):
    g = clean(s.geom, .5); d = np.array((.12, 1.)) / np.hypot(.12, 1); v = shapely.get_coordinates(g) @ d
    core = clean(grow(g, -5.))
    s.clad(g, 22., 84., WALL, 16, BANDS, DARK, 0x5c5b5c)
    s.clad(core, -1, 22., 0x2f3033, 4, CURTAIN, DARK)
    s.clad(core, 84., 97.5, 0x2f3033, 18, CURTAIN, DARK)
    for lo, hi in ((v.min(), v.min() + 4.5), (v.max() - 4.5, v.max())):                 # the sides of the frame
        end = strip(g, d, lo, hi); s.clad(end, -1, 22., WALL, 4, BANDS, DARK); s.clad(end, 84., 97.5, WALL, 18, BANDS, DARK)
    s.slab(g, 100., WALL, 2.5, 0x6a696a); s.slab(g, 22., WALL, .8)
    mid = np.array(g.centroid.coords[0])
    for a, b, o in s.run(grow(g, -1.), 9., lambda m, n: abs(n @ d) < .5 and abs((m - mid) @ d) < np.ptp(v) / 2 - 7):
        s.add(WHITE, _beam((*a, s.z + 84), (*a, s.z + 97.5), .9), 9.)
        lean = d * (3.5 if (a - mid) @ d < 0 else -3.5) if o[0] > 0 else d * 0
        s.add(WHITE, _beam((*(a - lean), s.z - 1), (*(a + lean * .3), s.z + 21.5), 1.3), 9.)


def ring(c, r, n=20): return shapely.Polygon([(c[0] + r * math.cos(k * math.tau / n), c[1] + r * math.sin(k * math.tau / n)) for k in range(n)])


@tower('w986973996', 90., 30., floors=8, year=1973)
def oue_tower(s, p):
    c = (30194.5, 29546.2)
    s.lathe(c, [(5.5, 17), (12.5, 20), (12.5, 21.2), (9.5, 21.4), (9.5, 22), (16, 23.6)], 0, WHITE, 20)
    s.clad(ring(c, 15.6), 23.6, 26.6, WHITE, 8, CURTAIN, CLEAR, WHITE)
    s.lathe(c, [(15.6, 26.6), (16.6, 27.4), (7.5, 29.2), (7.5, 29.3)], 0, 0xcfd0cb, 20)
    for k in range(24):                                                                 # the folds of the rim
        a, b = k * math.tau / 24, (k + .5) * math.tau / 24; at = lambda t, r, h: (c[0] + r * math.cos(t), c[1] + r * math.sin(t), s.z + h)
        s.add(WHITE, _beam(at(a, 15.9, 23.6), at(b, 16.3, 27.2), .6), 4.)


@tower('w407926380', 90., 30., floors=2, year=1973)
def oue_tower_stem(s, p):
    c = s.geom.centroid.coords[0]
    s.lathe(c, [(5, -1), (5, 18)], 0, 0xc4c3bd, 12)
    for k in range(12): s.add(0x3a4248, _beam((c[0] + 5.05 * math.cos(k * math.tau / 12), c[1] + 5.05 * math.sin(k * math.tau / 12), s.z + 2), (c[0] + 5.05 * math.cos(k * math.tau / 12), c[1] + 5.05 * math.sin(k * math.tau / 12), s.z + 17), 1.), 5.)
    s.lathe(c, [(6.5, 29), (6.5, 30.2), (3, 31.4), (0, 31.6)], 0, WHITE, 16)
