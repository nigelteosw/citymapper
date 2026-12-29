"""Millenia Walk."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _cap, _quad


@mall('w747734200', 270., 47., floors=0, year=1995)
def millenia_walk(s, p):
    """A row of silver pyramids with flat tops along a red-brown granite arcade, with one great pyramid in the middle over a hall with small arched windows, and open square gateways at the ends."""
    gran, dark, silver = 0x8c6556, 0x75524a, 0xb9c4c9; hall = p['w747519712']; area = lambda q: clean(q, .2); g = clean(s.geom, .3); small = [k for k, q in p.items() if 100 < q.area < 330 and k != 'r10346754' and k != 'w742192183']
    s.lit(grow(g, -1.), 0, 5.4, 0x54483f, 4, 0xa58f84); s.box(g, 5., 17, gran, 0xa99a91); s.panels(g, 5.2, 16.8, 3., 1.9, (gran, 0x926a5b, 0x866052), .08, 1., .05, fine=14.); s.band(g, 16.4, 17.4, .3, dark); s.slab(grow(g, 1.8), 5.2, 0xd9d6d0, .5); s.cols(g, 0, 5, 7., .5, 0xd6d1c8, -.6)
    def pyramid(q, h0, h1, k):
        c = np.array(q.centroid.coords[0]); v = shapely.get_coordinates(shapely.geometry.polygon.orient(shapely.minimum_rotated_rectangle(q)))[:4]; u = c + (v - c) * k; n = 7
        for i in range(4):
            a, b, d, e = v[i], v[(i + 1) % 4], u[(i + 1) % 4], u[i]
            for j in range(n): f = lambda x, y, w: (*(x + (y - x) * w), s.z + h0 + (h1 - h0) * w); w0, w1 = j / n, (j + 1) / n; s.add(int(s.rng.choice((silver, 0xc6d0d4, 0xadb9bf))), _quad(f(a, e, w0), f(b, d, w0), f(b, d, w1), f(a, e, w1)))
        s.add(0xdbe1e3, _cap(shapely.Polygon(u), s.z + h1))
    ys = [p[k].centroid.y for k in small]
    for k in small:
        q = area(p[k]); end = p[k].centroid.y in (min(ys), max(ys))
        if end:                                                                          # an open gateway on four piers
            v = shapely.get_coordinates(q)[:-1]; c = np.array(q.centroid.coords[0]); [s.add(gran, _beam((*(c + (x - c) * .88), s.z), (*(c + (x - c) * .88), s.z + 18), 1.8)) for x in shapely.get_coordinates(shapely.minimum_rotated_rectangle(q))[:4]]; s.box(q, 15.5, 18, gran)
        else: s.box(q, 16, 18, gran)
        pyramid(grow(q, -.3), 18, 31, .3)
    h = area(hall); s.box(h, 0, 25, gran, 0xa99a91); s.panels(h, 5.2, 24.8, 3., 1.9, (gran, 0x926a5b, 0x866052), .08, 1., .05, fine=14.); s.band(h, 24.4, 25.4, .3, dark); pyramid(grow(h, -1), 25.4, 47, .22)
    for y in (8, 13.4, 18.8): s.windows(grow(h, .1), y, y + 3., 1.4, 3.4, 0x2e3438, 'arch', trim=dark)
    if 'w748352170' in p: s.lit(area(p['w748352170']), 0, 32, gran, 6, 0xa99a91)
