"""South Beach, 2015: towers of dark chequered glass stacked in blocks with open garden floors between, pale louvred fins up their
sides and slanting lattice canopies on top, over a long ribbed canopy that waves above the old army buildings."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam
from ..kit.tower import CURTAIN, DARK, DASHES, GREY

FIN, LATTICE, GLASS = 0xb4b8b8, 0xaeb2b0, 0x66737e


def _block_tower(s, q, H, rise):
    """One tower on outline q, H metres to the tip of its canopy, which slopes up by rise."""
    g = clean(q); c = np.array(g.centroid.coords[0]); top = H - rise - 3; F = lambda h: round(h / 4.2); edge = np.array(g.minimum_rotated_rectangle.exterior.coords)[:4]
    e = max((edge[1] - edge[0], edge[2] - edge[1]), key=lambda v: np.hypot(*v)); e = e / np.linalg.norm(e); n = np.array([-e[1], e[0]])
    a = max((edge - c) @ e); b = max((edge - c) @ n); a, b = abs(a), abs(b)
    R = lambda u, v, du=0.: shapely.Polygon([c + e * (i * u + du) + n * j * v for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    cuts = [-1, top * .3, top * .53, top * .76, top]
    for k, (h0, h1) in enumerate(zip(cuts[:-1], cuts[1:])):                              # blocks, each a little out of line
        s.clad(R(a - .8, b - .8, (-.8, .8, -.8, .8)[k]), h0, h1 - 5 if k < 3 else h1, GLASS, F(h1), DASHES, GREY)
        if k < 3: s.clad(R(a - 4, b - 4), h1 - 5, h1, 0x50564f, F(h1), CURTAIN, DARK)
    P = lambda u, v, h: (*(c + e * u + n * v), s.z + h)
    roof = lambda u: top + 3 + rise * (u + a) / (2 * a)
    for v in (-b - .3, b + .3):
        for u in np.linspace(-a, a, 6): s.add(FIN, _beam(P(u * (1.04 if u else 1), v, 14), P(u, v, roof(u)), .55), 14.)
        s.add(FIN, _beam(P(-a, v, roof(-a)), P(a, v, roof(a)), 1.), 30.)
    for u in np.linspace(-a, a, 8): s.add(LATTICE, _beam(P(u, -b - .3, roof(u)), P(u, b + .3, roof(u)), .7), 14.)
    for v in np.linspace(-b, b, 5)[1:-1]: s.add(LATTICE, _beam(P(-a, v, roof(-a)), P(a, v, roof(a)), .7), 14.)


@tower('w380512075', 300., 153., floors=34, year=2015)
def south_beach_avenue(s, p):
    roof, rib = 0x8f8a7e, 0xb6b0a0
    g = clean(s.geom, 1.5); s.slab(g, 11.4, roof, 1.2)
    for q in shapely.get_coordinates(shapely.segmentize(g.exterior, 16.))[:-1]:
        s.add(FIN, _beam((*q, s.z), (*q, s.z + 10.3), .5), 10.)
    x = shapely.get_coordinates(g.exterior) @ s.r; y = shapely.get_coordinates(g.exterior) @ s.f
    long, across, t, o = (s.r, s.f, x, y) if np.ptp(x) > np.ptp(y) else (s.f, s.r, y, x)
    for u in np.arange(t.min() + 4, t.max() - 2, 12.):                                  # ribs that wave over the roof
        cut = shapely.intersection(g, shapely.LineString([long * u + across * (o.min() - 5), long * u + across * (o.max() + 5)]))
        for line in shapely.get_parts(cut):
            if line.geom_type != 'LineString' or line.length < 8: continue
            a, b = (np.array(q) for q in (line.coords[0], line.coords[-1])); lift = 2.5 + 2. * np.sin(u / 23.)
            pts = [(*(a + (b - a) * k / 6), s.z + 11.4 + lift * np.sin(np.pi * k / 6)) for k in range(7)]
            for i in range(6): s.add(rib, _beam(pts[i], pts[i + 1], 1.1), 14.)
    _block_tower(s, p['w1078525998'], 119., 8.); _block_tower(s, p['w1078526002'], 153., 11.)


@tower('w427064883', 300., 158., floors=45, year=2015)
def south_beach_residences(s, p):
    low = clean(p['w1078525994']); s.clad(low, -1, 21.7, GLASS, 5, DASHES, GREY)
    _block_tower(s, p['w1078526001'], 158., 11.)
    for k in ('w1078526000', 'w1078526003'):
        q = clean(p[k]); h = 71.4 if k.endswith('000') else 105.4; s.clad(q, h, h + 8.1, 0x8f9698, round((h + 8.1) / 4.2), CURTAIN, GREY)
