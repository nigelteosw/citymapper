"""Singapore Land Tower, 190 m, 1980, re-clad by 2025: a square shaft in smooth clear blue glass, cut by a slanting grey line that peaks at the corner facing Raffles Place.
No night photo seen."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam, _edges, _quad
from ..kit.tower import BLUE, CURTAIN


@tower('w46595418', 232., 190., floors=48, year=1980)
def singapore_land_tower(s, p):
    g = clean(s.geom); s.clad(g, -1, 190, 0x93a7b8, 48, CURTAIN, BLUE)
    c = np.array(g.centroid.coords[0])
    peak = lambda q: 128. if abs(q[0] - c[0]) > abs(q[1] - c[1]) else 94.               # high at the west and east corners, low at north and south
    for a, b in _edges(g):
        t = (b - a) / np.hypot(*(b - a)); o = np.array([t[1], -t[0]]) * .2; u, v = a + o, b + o
        s.add(0xaab0b4, _quad((*u, s.z + peak(a) - 3), (*v, s.z + peak(b) - 3), (*v, s.z + peak(b) + 3), (*u, s.z + peak(a) + 3)))
    west, north = min(shapely.get_coordinates(g), key=lambda q: q[0]), max(shapely.get_coordinates(g), key=lambda q: q[1])
    o = np.array([-(north - west)[1], (north - west)[0]]) / np.hypot(*(north - west))     # the folded metal canopy over the north-west entrance
    a, b = west + (north - west) * .1, west + (north - west) * .9
    s.add(0x8c9194, _quad((*a, s.z + 16), (*b, s.z + 13), (*(b + o * 5), s.z + 11), (*(a + o * 7), s.z + 16)), 14.)
    s.add(0x767c80, _beam((*(a + o * 7), s.z + 16), (*(b + o * 5), s.z + 11), .8), 8.)
