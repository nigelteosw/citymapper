"""Office and apartment towers. Most of what tells them apart is the skin, so walls carry a facade and a glass tint that the renderer draws;
geometry is spent on outline, setbacks and crown."""
import numpy as np
import shapely
import shapely.affinity
from .mall import Mall
from .shapes import _beam, _cap, _edges, _quad

#: facades, by the number the renderer knows them by. The wall colour is that of the solid part
PLAIN, CURTAIN, BANDS, FINS, PUNCHED, GRID, BALCONY, LEDGE, PIERS, DASHES = range(10)
#   0 PLAIN    whatever the renderer gives this kind of building
#   1 CURTAIN  smooth glass from edge to edge, floors only hinted at
#   2 BANDS    unbroken strips of window between solid bands
#   3 FINS     close upright fins the full height, glass between
#   4 PUNCHED  square windows, one by one, in stone or tile
#   5 GRID     deep square concrete frame, windows well back
#   6 BALCONY  flats: glass with slab edges and balconies
#   7 LEDGE    glass with a thin sunshade standing out at every floor
#   8 PIERS    broad upright piers, glass and dark panels set back between
#   9 DASHES   glass with pale panels scattered over it
#: glass tints
CLEAR, BLUE, DEEP_BLUE, GREEN, TEAL, GREY, BRONZE, DARK, SILVER, SKY = range(10)
TINT = (0x64788a, 0x3f6f9c, 0x254d7d, 0x3f7a68, 0x3d8088, 0x59646c, 0x5e5044, 0x2b3238, 0x93a5b0, 0x7fa9c8)


class Tower(Mall):
    """A Site with skins. s.P, s.at, s.square and the rest come from Site, s.band, s.slab, s.rail and s.run from Mall."""
    def clad(s, poly, h0, h1, rgb, floors, facade=CURTAIN, glass=CLEAR, roof=0xb8b6b0):
        """Upright walls from h0 to h1 with a facade, and a roof. floors counts from the ground to h1, so storeys of stacked pieces line up when floors / h1 is the same."""
        s.lit(poly, h0, h1, rgb, floors, roof); s.walls[-1] = (*s.walls[-1], facade, glass)
    def taper(s, shape, h0, h1, rgb, floors, facade=CURTAIN, glass=CLEAR, step=1, roof=0xb8b6b0):
        """A tower whose outline changes with height: shape(h) gives the outline. It is built of upright rings, step storeys each."""
        fh = h1 / floors; n = max(1, round((h1 - h0) / (fh * step))); hs = np.linspace(h0, h1, n + 1).tolist()
        for a, b in zip(hs[:-1], hs[1:]): s.clad(shape((a + b) / 2), a, b, rgb, max(1, round(b / fh)), facade, glass, roof)
    def slope(s, poly, top, rgb, base=0., roof=None):
        """Plain walls up to a sloping top: top(x, y) is the height there. For crowns; windows are only drawn on clad()."""
        for a, b in _edges(shapely.segmentize(poly, 4.)): s.add(rgb, _quad((*a, s.z + base), (*b, s.z + base), (*b, s.z + top(*b)), (*a, s.z + top(*a))))
        s.add(roof or rgb, _cap(poly, lambda x, y: s.z + top(x, y)))
    def screen(s, poly, h0, h1, rgb, step=3., thick=.35, rails=2):
        """An open frame round a roof: posts and rails with sky between."""
        pts = [np.array(p) for a, b, _ in s.run(poly, step) for p in (a,)]
        for p in pts: s.add(rgb, _beam((*p, s.z + h0), (*p, s.z + h1), thick), 8.)
        for h in np.linspace(h0, h1, rails + 1)[1:]:
            for a, b in _edges(poly): s.add(rgb, _beam((*a, s.z + h), (*b, s.z + h), thick), 8.)
    def banded(s, lo, hi, za, zb, wall, glass, storey=3.5, share=.45):
        """A leaning skin striped like storeys: from ring lo at heights za to ring hi at heights zb, both with the same number of points. A height is one
        number or one for each point. Each storey is wall colour below (share of it) and glass colour above. It carries no windows."""
        lo, hi = np.asarray(lo), np.asarray(hi); za, zb = np.broadcast_to(za, len(lo)).astype(float), np.broadcast_to(zb, len(lo)).astype(float)
        k = max(1, int(np.ceil((zb - za).max() / storey)))
        for j in range(k):
            for m0, m1, rgb in ((j / k, (j + share) / k, wall), ((j + share) / k, (j + 1) / k, glass)):
                p, q = lo + (hi - lo) * m0, lo + (hi - lo) * m1; u, v = s.z + za + (zb - za) * m0, s.z + za + (zb - za) * m1
                for i in range(len(lo)):
                    n = (i + 1) % len(lo); t = _quad((*p[i], u[i]), (*p[n], u[n]), (*q[n], v[n]), (*q[i], v[i]))
                    s.add(rgb, [x for x in t if len(set(x)) == 3])
    def mast(s, p, h0, h1, r=.35, rgb=0xd5d8d9): s.lathe(p, [(r, 0), (r * .4, h1 - h0), (0, h1 - h0 + .1)], h0, rgb, 6, 12.)


def scaled(poly, kx, ky=None, about=None): return shapely.affinity.scale(poly, kx, ky or kx, origin=about or 'centroid')


def strip(g, d, lo, hi):
    """The part of g between lo and hi metres along the unit direction d, metres being x * d[0] + y * d[1]."""
    n = np.array((-d[1], d[0])); m = np.array(g.centroid.coords[0]) @ n
    cut = shapely.intersection(g, shapely.Polygon([d * u + n * (m + v) for u, v in ((lo, -300), (hi, -300), (hi, 300), (lo, 300))]))
    return shapely.simplify(max(shapely.get_parts(shapely.make_valid(cut)), key=shapely.area), .1)


def stations(g, d, count=8):
    """For an outline that changes with height and keeps its number of points, to loft between: ring(lo, hi, wide) is g between lo and hi along
    the unit direction d, its width across scaled by wide, as 2 * count points anticlockwise. When lo is hi the ring closes to a ridge or point."""
    d = np.asarray(d, float); n = np.array((-d[1], d[0])); v = shapely.get_coordinates(g); u0, u1 = (v @ d).min(), (v @ d).max(); m = np.array(g.centroid.coords[0]) @ n
    def side(u):
        u = min(max(u, u0 + .3), u1 - .3); hit = shapely.get_coordinates(shapely.LineString([d * u + n * (m - 300), d * u + n * (m + 300)]).intersection(g)) @ n
        return hit.min(), hit.max()
    def ring(lo, hi, wide=1.):
        us = np.linspace(lo, hi, count); e = [side(u) for u in us]
        at = lambda u, t, c: d * u + n * (c + (t - c) * wide)
        return np.array([at(u, a, (a + b) / 2) for u, (a, b) in zip(us, e)] + [at(u, b, (a + b) / 2) for u, (a, b) in list(zip(us, e))[::-1]])
    return ring
