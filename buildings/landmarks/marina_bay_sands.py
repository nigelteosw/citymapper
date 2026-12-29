import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import Walls, _cap, _lathe, _parts, _quad, _solid, _wall

SANDS = {'w116801004': 52., 'w172307472': 50., 'w172307471': 42.}      # depth of each tower at the ground: the garden side sweeps outwards


def sands(depth):
    """Two slabs 15 m thick. The bay side is a sheer glass wall; the garden side curves in to meet it, with a white ledge at every floor."""
    def model(geom, z):
        q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]; k = min(range(4), key=lambda i: (q[i] + q[(i + 1) % 4])[0] if np.hypot(*(q[(i + 1) % 4] - q[i])) > 0 else 1e9); a, b = q[k], q[(k + 1) % 4]
        if a[1] > b[1]: a, b = b, a
        d = (b - a) / np.hypot(*(b - a)); o = np.array([d[1], -d[0]]); H, top, th, F = 193., 31., 15., 55; fh = H / F      # a to b runs north along the bay side; o points to the gardens
        w = lambda h: top + (depth - top) * max(1 - h / 150., 0) ** 2; inner = lambda h: w(h) - th; P = lambda s, u, h: (*(a + d * s + o * u), z + h); L = np.hypot(*(b - a))
        part = {k: [] for k in ('end', 'ledge', 'fin', 'atrium', 'roof')}; seg, lo, hi = [], [], []
        def wall(s0, u0, s1, u1, h0, h1): seg.append([*(a + d * s0 + o * u0), *(a + d * s1 + o * u1)]); lo.append(z + h0); hi.append(z + h1)
        wall(L, 0, 0, 0, -1, H)                                                    # bay side
        for s in np.arange(4.3, L - 1, 4.3): part['fin'] += _quad(P(s, 0, 3), P(s, -.45, 3), P(s, -.45, H), P(s, 0, H))
        for f in range(F):
            h0, h1 = f * fh, (f + 1) * fh; u = w(h0); wall(.8, u - 1.3, L - .8, u - 1.3, h0 - (f == 0), h1 + .3)
            part['ledge'] += _quad(P(0, u, h0 + .2), P(L, u, h0 + .2), P(L, u, h0 + 1.6), P(0, u, h0 + 1.6)) + _quad(P(0, u - 1.4, h0 + .2), P(L, u - 1.4, h0 + .2), P(L, u, h0 + .2), P(0, u, h0 + .2))
        hs = np.r_[np.linspace(0, 150, 16), H]
        for h0, h1 in zip(hs[:-1], hs[1:]):
            for s in np.linspace(0, L, 13): part['fin'] += _quad(P(s, w(h0) - 1.4, h0), P(s, w(h0), h0), P(s, w(h1), h1), P(s, w(h1) - 1.4, h1))
            for s, e in ((0, 1), (L, -1)):
                part['end'] += _quad(P(s, 0, h0), P(s, th, h0), P(s, th, h1), P(s, 0, h1)) + _quad(P(s, max(inner(h0), th), h0), P(s, w(h0), h0), P(s, w(h1), h1), P(s, max(inner(h1), th), h1))
                if inner(h0) > th + .5:                                            # the atrium between the slabs is glazed, well back from the ends
                    part['atrium'] += _quad(P(s + e * 5, th, h0), P(s + e * 5, inner(h0), h0), P(s + e * 5, inner(h1), h1), P(s + e * 5, th, h1))
                    part['end'] += _quad(P(s, th, h0), P(s + e * 5, th, h0), P(s + e * 5, th, h1), P(s, th, h1)) + _quad(P(s, inner(h0), h0), P(s + e * 5, inner(h0), h0), P(s + e * 5, inner(h1), h1), P(s, inner(h1), h1))
        part['roof'] += _quad(P(0, 0, H), P(L, 0, H), P(L, top, H), P(0, top, H))
        return [Walls(0x4f6f82, np.array(seg), np.array(lo), np.array(hi), F)] + _parts(part, dict(end=0xdfe1e0, ledge=0xdad9d3, fin=0xcfd2d2, atrium=0x4b5d68, roof=0xb9b9b4), dict(ledge=5., fin=3.))
    return model


@landmark('w116800998', high=207., floors=57, year=2010, base=193.)
def skypark(geom, z):
    """The 340 m deck across the three towers: a pale hull like a ship's, with a pool along the bay side and gardens along the other."""
    g = shapely.simplify(geom, .3); q = shapely.get_coordinates(shapely.segmentize(g.exterior, 6))[:-1]; ys = np.linspace(g.bounds[1] + 19, g.bounds[3] - 19, 24); mid = []
    for y in ys: x0, _, x1, _ = shapely.intersection(g, shapely.box(g.bounds[0] - 9, y - .1, g.bounds[2] + 9, y + .1)).bounds; mid.append(((x0 + x1) / 2, y))
    line = shapely.LineString(mid); near = np.array([line.interpolate(line.project(shapely.Point(p))).coords[0] for p in q]); part = {k: [] for k in ('hull', 'deck', 'rim', 'pool', 'lawn', 'tree', 'hut', 'glass')}
    levels = [(0., 204.2), (0., 201.5), (.08, 199.), (.26, 196.4), (.55, 194.4), (.98, 193.2)]; ring = lambda f, h: np.c_[q + (near - q) * f, np.full(len(q), z + h)]; n = len(q)
    for (f0, h0), (f1, h1) in zip(levels[:-1], levels[1:]):
        A, B = ring(f0, h0), ring(f1, h1)
        for i in range(n): j = (i + 1) % n; part['rim' if f1 == 0 else 'hull'] += _quad(B[i], B[j], A[j], A[i])
    deck = 203.; part['deck'] += _cap(g, z + deck); D = line.length; at = lambda s: (np.array(line.interpolate(s).coords[0]), np.array(line.interpolate(min(s + 1, D)).coords[0]) - np.array(line.interpolate(min(s, D - 1)).coords[0]))
    def spot(s, u): c, t = at(s); t = t / np.hypot(*t); return c + np.array([t[1], -t[0]]) * u                  # u is metres towards the gardens
    def band(s0, s1, u0, u1): S = np.linspace(s0, s1, 14); return shapely.Polygon([spot(s, u0) for s in S] + [spot(s, u1) for s in S[::-1]])
    part['pool'] += _cap(band(.2 * D, .68 * D, -16.5, -9.5), z + deck + .5); part['hut'] += _wall(band(.2 * D, .68 * D, -16.9, -9.1), z + deck, z + deck + .5)
    part['lawn'] += _cap(band(.1 * D, .74 * D, 6, 15), z + deck + .15)
    for s0, s1, u0, u1, h in ((.03, .1, -8, 9, 4.6), (.31, .37, -5, 6, 4.2), (.55, .61, -5, 6, 4.2), (.73, .79, -9, 8, 4.8)):
        b = band(s0 * D, s1 * D, u0, u1); part['glass'] += _wall(b, z + deck, z + deck + h - .7); part['hut'] += _solid(shapely.buffer(b, 1.2, join_style='mitre'), z + deck + h - .7, z + deck + h)
    rng = np.random.default_rng(5)
    for s in np.arange(.08 * D, .74 * D, 5.2):
        for u in ((8, 13.) if rng.random() > .35 else (11.,)):
            x, y = spot(s + rng.uniform(-1.5, 1.5), u + rng.uniform(-1, 1)); r = rng.uniform(1.9, 3.); part['tree'] += _lathe(x, y, [(.2, 0), (.2, 2.), (r, 3.), (r * .8, 4.8), (0, 5.8)], z + deck, 6)
    return _parts(part, dict(hull=0xd9dbda, deck=0xc6beb0, rim=0xe9eae8, pool=0x57bcd8, lawn=0x86a862, tree=0x5c8444, hut=0xe5e3dd, glass=0x5b7380), dict(tree=8.))


for osm, depth in SANDS.items(): landmark(osm, high=193., floors=55, year=2010, solid=-1.)(sands(depth))
