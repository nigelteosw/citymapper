"""One Raffles Place. Tower 1 (280 m, 1986): a near-white metal triangular prism on a raised base, one half stopping lower, each broad face with three or four tall
panels of small square windows between plain bands, under a blank head. Tower 2 (209 m, 2012): dark blue glass with sloping tops.
The shopping podium carries a big green glass triangle. No night photo seen."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _cap, _edges, _quad
from ..kit.tower import BANDS, CURTAIN, DARK, DEEP_BLUE, GREEN, PUNCHED

METAL, BLUE_WALL = 0xd6d8d8, 0x39465e


@tower('w171999293', 270., 283., floors=62, year=1986)
def one_raffles_place(s, p):
    for key, top, rows in (('w325793773', 283, ((40, 90), (96, 146), (152, 202), (208, 254))), ('w325793737', 215, ((40, 88), (94, 142), (148, 196)))):
        g = clean(p[key]); s.add(0xb9bcbc, _cap(g, s.z + top))
        s.add(METAL, [t for a, b in _edges(g) for t in _quad((*a, s.z + 28), (*b, s.z + 28), (*b, s.z + top), (*a, s.z + top))]); s.add(0x8a8e8f, _cap(g, s.z + 28))
        s.box(clean(g.buffer(-5, join_style='mitre')), -1, 28, 0x9a9e9f)                        # the raised base: a set back core and legs at the corners
        for x, y in shapely.get_coordinates(g)[:-1]:
            leg = shapely.intersection(g, shapely.box(x - 3, y - 3, x + 3, y + 3))
            if leg.area > 4: s.box(clean(leg), -1, 28, METAL)
        for a, b in _edges(g):
            L = np.hypot(*(b - a)); t = (b - a) / L; o = np.array([t[1], -t[0]])
            if L < 22:                                                                          # a narrow face: one column of slits
                m = (a + b) / 2 + o * .15; s.add(0x3b4247, _quad((*(m - t * .6), s.z + 40), (*(m + t * .6), s.z + 40), (*(m + t * .6), s.z + top - 24), (*(m - t * .6), s.z + top - 24)), 9.)
                continue
            u, v = a + t * L * .1, b - t * L * .1
            panel = clean(shapely.Polygon([u - o * .2, u + o * .25, v + o * .25, v - o * .2]), .01)
            for h0, h1 in rows: s.clad(panel, h0, h1, METAL, round(h1 / 4.5), PUNCHED, DARK, METAL)
    pod = clean(p['w407705492']); s.clad(pod, -1, 20, 0x9aa3a3, 4, BANDS, GREEN)
    a, b = max((e for e in _edges(pod) if e[1][1] < e[0][1]), key=lambda e: np.hypot(*(e[1] - e[0])))     # the triangle, on the long face to Raffles Place
    L = np.hypot(*(b - a)); t = (b - a) / L; o = np.array([t[1], -t[0]]) * .3
    s.add(0x2f7a4c, [tuple((*(a + t * L * u + o), s.z + h) for u, h in ((.2, 19), (.8, 19), (.5, 1)))], 8.)


@tower('w407705559', 270., 209., floors=38, year=2012)
def one_raffles_place_tower_2_east(s, p): _wedge(s, 209., .6)


@tower('w407705505', 270., 179., floors=33, year=2012)
def one_raffles_place_tower_2_west(s, p): _wedge(s, 180., .55)


def _wedge(s, peak, fall):
    """Glass walls up to the low side, then a plain wedge that rises towards the east."""
    g = clean(s.geom); v = shapely.get_coordinates(g); hi = float(v[:, 0].max()); low = peak - fall * (hi - float(v[:, 0].min()))
    s.clad(g, -1, low, BLUE_WALL, round(low / 5.4), CURTAIN, DEEP_BLUE)
    s.slope(g, lambda x, y: peak - fall * (hi - x), 0x35517a, low, 0x6f8199)
