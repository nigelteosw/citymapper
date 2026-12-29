"""The Sail @ Marina Bay, 245 m and 215 m, 2008: two slim silver-green glass towers of flats that swell and then lean in as they rise. Marina Bay
Tower's two ends curve into one sharp point, a pale ribbed spine climbing its bay face. Central Park Tower has a gently sloping roof and, at its
north end, a thin blade rising to a higher point. At night a white line runs up each spine to the point."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam, _cap
from ..kit.tower import BALCONY, SILVER, stations

WALL, GLASS, PALE, SHADE = 0xa3b1ae, 0x8b9ea4, 0xd3d9d6, 0x76898a


def rings(s, ring, end, at, floors, h, step=1.4):
    """Upright storeys where the outline changes little, up to the share end of the height h: at(f) gives lo, hi and width there. A ring ends
    before the outline has moved step metres, so that no stair shows."""
    levels = [0.]
    for f in np.arange(.01, end + .005, .01).tolist():
        if f - levels[-1] > .1 or np.abs(ring(*at(f)) - ring(*at(levels[-1] + .005))).max() > step: levels.append(f - .01)
    levels = [*dict.fromkeys(levels), end] if end - levels[-1] > .005 else [*levels[:-1], end]
    for a, b in zip(levels[:-1], levels[1:]):
        s.clad(shapely.Polygon(ring(*at((a + b) / 2))), max(-1, a * h), b * h, WALL, max(1, round(b * floors)), BALCONY, SILVER, SHADE)


def point(s, ring, levels, at, h):
    """The leaning top, up to where the outline has closed."""
    for a, b in zip(levels[:-1], levels[1:]): s.banded(ring(*at(a)), ring(*at(b)), a * h, b * h, WALL, GLASS, 6.8)


def spine(s, ring, at, along, h, top, width=2.6):
    """A pale ribbed strip up the bay face, along metres in from the far end, from the ground to the share top of the height."""
    fs = np.linspace(0, top, 30); pts = []
    for f in fs:
        lo, hi, w = at(f); u = min(lo + along, hi - .5); face = ring(u - width / 2, u + width / 2, w)
        k = len(face) // 2; a, b = face[k], face[-1]; o = np.array((face[-1] - face[0])); o = o / np.hypot(*o) * .35
        pts.append(((*(b + o), s.z + max(-1, f * h)), (*(a + o), s.z + max(-1, f * h))))
    for i, ((p, q), (r, t)) in enumerate(zip(pts[:-1], pts[1:])):
        s.add(PALE if i % 2 else 0xbcc5c3, [(p, q, t), (p, t, r)])
    for i in (0, 1):
        for p, q in zip(pts[:-1], pts[1:]): s.add(PALE, _beam(p[i], q[i], .5), 9.)


@tower('w325793771', 40., 245., floors=70, year=2008)
def marina_bay_tower(s, p):
    g = clean(s.geom, .4); d = np.array((55., -33.)) / np.hypot(55, 33); ring = stations(g, d); u = shapely.get_coordinates(g) @ d; a, b = u.min(), u.max(); apex = b - 17
    F = (0, .3, .55, .68, .76, .84, .9, .95, 1)
    lo = lambda f: np.interp(f, F, (a + 4, a, a + 1, a + 3, a + 7, a + 15, a + 25, a + 37, apex))
    hi = lambda f: np.interp(f, F, (b - 6, b - 1, b, b - 2.5, b - 4.5, b - 7.5, b - 10.5, b - 13.5, apex))
    wide = lambda f: np.interp(f, F, (.94, 1, 1, .97, .93, .84, .7, .46, .02))
    at = lambda f: (lo(f), hi(f), wide(f))
    rings(s, ring, .76, at, 70, 245.)
    s.add(SHADE, _cap(shapely.Polygon(ring(*at(.76))), s.z + 186.1))
    point(s, ring, (.76, .8, .84, .87, .9, .925, .95, .975, 1.), at, 245.)
    spine(s, ring, at, 18., 245., .86, 3.4)


@tower('w325793747', 60., 215., floors=63, year=2008)
def central_park_tower(s, p):
    g = clean(s.geom, .4); d = np.array((20., 34.)) / np.hypot(20, 34); ring = stations(g, d); u = shapely.get_coordinates(g) @ d; a, b = u.min(), u.max(); H = 215.
    # the body, south of the blade
    F = (0, .3, .55, .7, .8, .86, .92)
    lo = lambda f: np.interp(f, F, (a + 3, a, a + .5, a + 1.5, a + 3, a + 5, a + 8.5))
    cut = lambda f: np.interp(f, (0, .5, .7, .86, .93, 1.), (b - 14, b - 12, b - 11.5, b - 11, b - 10.5, b - 9))
    body = lambda f: (lo(f), cut(f), 1.)
    rings(s, ring, .83, body, 63, H)
    low, top = ring(*body(.83)), ring(lo(.9), cut(.9), .96)
    v = top @ d; z = 188. + 14. * ((v - v.min()) / np.ptp(v)) ** .7                        # the roof climbs towards the blade
    s.banded(low, top, .83 * H, z, WALL, GLASS, 6.8)
    s.add(SHADE, _cap(shapely.Polygon(top), lambda x, y: s.z + 188. + 14. * min(1., max(0., (x * d[0] + y * d[1] - v.min()) / np.ptp(v))) ** .7))
    # the blade
    F2 = (0, .5, .7, .83, .9, .95, 1)
    far = lambda f: np.interp(f, F2, (b, b, b - 1.2, b - 3, b - 5, b - 7, b - 9))
    wide = lambda f: np.interp(f, F2, (.9, 1, .95, .82, .66, .45, .02))
    blade = lambda f: (cut(f), far(f), wide(f))
    rings(s, ring, .83, blade, 63, H)
    point(s, ring, (.83, .86, .9, .93, .95, .975, 1.), blade, H)
    for f, g2 in zip(np.linspace(0, .98, 15)[:-1], np.linspace(0, .98, 15)[1:]):        # the pale seam between them
        p0, p1 = ring(cut(f), far(f), wide(f))[-1], ring(cut(g2), far(g2), wide(g2))[-1]
        s.add(PALE, _beam((*p0, s.z + max(-1, f * H)), (*p1, s.z + g2 * H), 1.1), 9.)
