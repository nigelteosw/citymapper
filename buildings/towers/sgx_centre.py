"""SGX Centre (mapped as Unity Towers), two towers of 187 m, 2000 and 2001: each bows towards the bay in close white upright fins,
stands flat towards the town between two pale granite piers with sunshade shelves, and wears a dark flat hat with thin masts."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.shapes import _edges
from ..kit.tower import CURTAIN, DARK, FINS, GREEN, GREY


def _sgx(s):
    white, stone, dark = 0xbfc2c0, 0xa29e95, 0x3d4247
    g = clean(s.geom); body = grow(g, -1.5); s.clad(body, -1, 172, white, 33, FINS, GREY)
    s.band(g, 9, 10.5, -.4, stone, 20.)
    # the flat face: the longest straight wall that looks to the town
    a, b = max(((a, b) for a, b in _edges(shapely.simplify(body, 2.)) if np.array([(b - a)[1], -(b - a)[0]]) @ s.f > 0), key=lambda e: np.hypot(*(e[1] - e[0])))
    t = (b - a) / np.linalg.norm(b - a); n = np.array([t[1], -t[0]]); L = np.linalg.norm(b - a)
    Q = lambda u0, u1, v0, v1: shapely.Polygon([a + t * u + n * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    for u0, u1 in ((0, .22), (.72, .94)): s.box(Q(u0 * L, u1 * L, -1, 1.4), -1, 180, stone)
    s.clad(Q(.22 * L, .72 * L, -1, .5), -1, 168, 0x7e857f, 32, CURTAIN, GREEN)
    for h in np.arange(16, 168, 10.5): s.box(Q(.22 * L, .72 * L, .5, 1.9), h, h + .8, stone, fine=14.)
    s.box(Q(.22 * L, .72 * L, -.5, 1.), 178, 180, stone)
    s.clad(grow(body, -2.5), 172, 177, dark, 34, CURTAIN, DARK); s.slab(grow(g, .8), 179, dark, 1.8, 0x55595c)
    for u in (.06, .14): s.mast(a + t * u * L, 180, 187, .3)


@tower('w47345024', 302., 187., floors=30, year=2001)
def sgx_centre_two(s, p): _sgx(s)


@tower('w47345025', 302., 187., floors=30, year=2000)
def sgx_centre_one(s, p): _sgx(s)
