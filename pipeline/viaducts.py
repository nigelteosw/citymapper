"""An above-ground station: its mapped footprint is not a building to be drawn solid, but a concourse on columns, open platforms and a roof
over the tracks. Heights and the roof's shape are judged from the track's own height; nothing here is surveyed."""
import pickle

import numpy as np
import shapely
import shapely.ops
from common import WORK
from roads import passages

NEAR, SPAN, CONCOURSE, EAVE = 15., 5., 4.4, 5.                      # how far from a track the station reaches, roof past the outer track, concourse floor, eaves over the rail
CREAM, GREY, ROOFING = 0xd8d2c4, 0x9a9b98, 0x8c969c
_rail = _road = _spans = None
DOOR = 2.6                              # height of a doorway from a footbridge


def bridges(g, g0):
    """Footbridges that reach outline g: (centre line from the bridge into the station, height, half width)."""
    global _spans
    if _spans is None:
        S = pickle.load(open(f'{WORK}/street.pkl', 'rb'))['spans']; _spans = (S, shapely.STRtree([shapely.linestrings(q) for q, _, _ in S]))
    S, tree = _spans; out = []
    for k in tree.query(g, predicate='dwithin', distance=9):
        q, z, half = S[k]
        for end, h in ((q[0], z[0]), (q[-1], z[-1])):
            p = shapely.Point(end)
            if not 3 < h - g0 < 8.5 or p.distance(g) > 9 or g.buffer(-4).contains(p): continue
            on = shapely.ops.nearest_points(g.buffer(-1.5), p)[0] if not g.buffer(-1.5).is_empty else g.representative_point()
            away = np.array(on.coords[0]) - end; away /= max(np.hypot(*away), 1e-6)
            out.append((np.array([end - away * 1.5, end, np.array(on.coords[0]) + away * .5]), float(h), max(half, 1.2)))
    return out


def clear_of_roads(g, z0, z1):
    """g without the lanes of any road that would run into something standing there from z0 to z1."""
    global _road
    if _road is None:
        R = passages.roads(); _road = (R, shapely.STRtree([r[0] for r in R]))
    R, tree = _road
    cut = [shapely.buffer(line, R[k][1] + 1.2, cap_style='flat') for k in tree.query(g.buffer(12), predicate='intersects')
           for line in (R[k][0], R[k][4]) if not R[k][3] and R[k][2][:, 2].min() + .5 < z1 and R[k][2][:, 2].max() + 4.8 > z0]
    return shapely.make_valid(shapely.difference(g, shapely.union_all(cut))) if cut else g


def tracks(g, g0):
    """The viaduct tracks that run a station's length through outline g, as points [x, y, z] every 2 m."""
    global _rail
    if _rail is None:
        W = [w for w in pickle.load(open(f'{WORK}/network.pkl', 'rb')).values() if w['cls'] == 'rail' and len(w['xy']) > 1]
        _rail = (W, shapely.STRtree([shapely.linestrings(w['xy']) for w in W]))
    W, tree = _rail; out = []
    for k in tree.query(g.buffer(2), predicate='intersects'):
        w = W[k]; at = np.r_[0, np.cumsum(np.hypot(*np.diff(w['xy'], axis=0).T))]; u = np.arange(0, at[-1] + 1e-3, 2.)
        p = np.c_[[np.interp(u, at, v) for v in (*w['xy'].T, w['z'])]].T; p = p[shapely.contains_xy(g.buffer(2), p[:, 0], p[:, 1])]
        if len(p) and 5 < np.median(p[:, 2]) - g0 < 16: out.append(p)
    return np.concatenate(out) if out and sum(map(len, out)) > 20 else None


def box(x, y, half, z0, z1):
    """The four sides of a column."""
    c = np.array([[x - half, y - half], [x + half, y - half], [x + half, y + half], [x - half, y + half]])
    return [t for a, b in zip(c, np.roll(c, -1, 0)) for t in (((*a, z0), (*b, z0), (*b, z1)), ((*a, z0), (*b, z1), (*a, z1)))]


def both(quads):
    """Triangles for quads that are seen from above and from below."""
    return [t for a, b, c, d in quads for t in ((a, b, c), (a, c, d), (a, c, b), (a, d, c))]


def build(g, g0, gmin, high, vault, tri2d, rings):
    """None if no viaduct runs through. Else (walls [(line, from, to)], parts [(colour, triangles, size of detail)], floors one can walk on)."""
    P = tracks(g, g0)
    if P is None: return None
    rail = float(np.median(P[:, 2])); deck = rail - 1.3
    line = shapely.union_all(shapely.buffer(shapely.points(P[:, :2]), NEAR, quad_segs=4))
    near = shapely.make_valid(shapely.simplify(shapely.intersection(g, line), .3)); rest = shapely.make_valid(shapely.difference(g, line))
    walls, slabs, posts, roof, trim = [], [], [], [], []
    low = max(g0 + CONCOURSE, gmin + 3.)
    links = bridges(near, g0)
    if links: low = min(max(float(np.median([h for _, h, _ in links])), low - .6), deck - 2.2)      # the concourse floor is where the footbridges arrive
    doors = shapely.union_all([shapely.buffer(shapely.linestrings(q), half, cap_style='flat') for q, h, half in links]) if links else shapely.Polygon()
    floor = []
    for q, h, half in links:                                          # a short ramp from each bridge's end to the concourse floor
        for (a, za), (b, zb) in (((q[0], h), (q[1], h)), ((q[1], h), (q[2], low))):
            d = b - a; n = np.array([-d[1], d[0]]) / max(np.hypot(*d), 1e-6) * half
            floor += [((*(a - n), za + .02), (*(b - n), zb + .02), (*(b + n), zb + .02)), ((*(a - n), za + .02), (*(b + n), zb + .02), (*(a + n), za + .02))]
    top = min(g0 + high, deck)
    for p in shapely.get_parts(clear_of_roads(rest, gmin, top)):      # what stands away from the tracks stays a building, no higher than the concourse
        if p.geom_type != 'Polygon' or p.area < 60: continue
        walls += [(q, gmin - .5, top) for q in rings(p)]
        v, f = tri2d(p); slabs += list(np.dstack([v[f], np.full(f.shape, top)]))
    for p in shapely.get_parts(clear_of_roads(near, low, deck)):
        if p.geom_type != 'Polygon' or p.area < 60: continue
        if deck - low > 1.5:                                          # the concourse, over an open street level with its entrance set well back
            for q in rings(p):
                if not links or not shapely.linestrings(q).intersects(doors): walls.append((q, low, deck)); continue
                for piece in shapely.get_parts(shapely.difference(shapely.linestrings(q), doors)): walls.append((shapely.get_coordinates(piece), low, deck))
                if deck - low > DOOR + .3:
                    for piece in shapely.get_parts(shapely.intersection(shapely.linestrings(q), doors)):
                        if piece.geom_type == 'LineString': walls.append((shapely.get_coordinates(piece), low + DOOR, deck))
            v, f = tri2d(p); slabs += list(np.dstack([v[f[:, ::-1]], np.full(f.shape, low)])) + list(np.dstack([v[f], np.full(f.shape, deck)]))
            floor += list(np.dstack([v[f], np.full(f.shape, low + .02)]))
            for core in shapely.get_parts(clear_of_roads(p.buffer(-5, join_style='mitre'), gmin, low)):
                if core.geom_type == 'Polygon' and core.area > 40: walls += [(q, gmin - .5, low) for q in rings(shapely.simplify(core, 1.))]
        edge = shapely.simplify(p, 1.).exterior
        for u in np.arange(4, edge.length, 9.):
            c = edge.interpolate(u); d = np.array(c.coords[0]); d += (np.array(p.representative_point().coords[0]) - d) / max(c.distance(p.representative_point()), 1e-6) * .9
            if not clear_of_roads(shapely.Point(d).buffer(.5), gmin, low).area < .7: posts += box(*d, .4, gmin - .5, min(low, deck))
    # The roof follows the tracks: cut them into lengths along their main direction and span each from the outer track on one side to the other.
    c = P[:, :2].mean(0); axis = np.linalg.svd(P[:, :2] - c, full_matrices=False)[2][0]; side = np.array([-axis[1], axis[0]])
    u, v = (P[:, :2] - c) @ axis, (P[:, :2] - c) @ side; n = max(1, round(np.ptp(u) / 9)); cut = np.linspace(u.min(), u.max(), n + 1)
    lo, hi, mid = [], [], []
    for a, b in zip(cut[:-1], cut[1:]):
        k = (u >= a - 2) & (u <= b + 2)
        if k.any(): mid.append((a, b)); lo.append(v[k].min() - SPAN); hi.append(v[k].max() + SPAN)
    ends = np.r_[[m[0] for m in mid], mid[-1][1]]; lo = np.convolve(np.r_[lo[0], lo, lo[-1]], [.5, .5], 'valid'); hi = np.convolve(np.r_[hi[0], hi, hi[-1]], [.5, .5], 'valid')
    eave, rise = rail + EAVE, 3.2 if vault else 1.1
    at = lambda s, t, z: (*(c + axis * s + side * t), z)
    for i, (a, b) in enumerate(mid):
        gap = .7 if vault else 0.; t = np.linspace(0, 1, 9 if vault else 3)
        arc = np.sin(np.pi * t) if vault else 1 - abs(2 * t - 1)
        S, L, H = (a + gap / 2, b - gap / 2), (lo[i], lo[i + 1]), (hi[i], hi[i + 1])
        for j in range(len(t) - 1):
            q = [at(S[e], L[e] + (H[e] - L[e]) * t[k], eave + rise * arc[k]) for e, k in ((0, j), (1, j), (1, j + 1), (0, j + 1))]
            roof += both([q])
        for e in (0, 1):                                              # a rib at each end of a length, and the posts that carry it
            for j in range(len(t) - 1):
                p0, p1 = [at(S[e], L[e] + (H[e] - L[e]) * t[k], eave + rise * arc[k]) for k in (j, j + 1)]
                trim += both([(p0, p1, (p1[0], p1[1], p1[2] - .35), (p0[0], p0[1], p0[2] - .35))])
        for y in (lo[i] + .4, hi[i] - .4):
            x = at(a + .6, y, 0)[:2]
            posts += box(*x, .18, deck, eave)
    for s, sign in ((ends, lo), (ends, hi)):                          # a low wall along each long side of the platforms
        for i in range(len(s) - 1): trim += both([(at(s[i], sign[i], deck), at(s[i + 1], sign[i + 1], deck), at(s[i + 1], sign[i + 1], rail + 2.1), at(s[i], sign[i], rail + 2.1))])
    parts = [(rgb, np.array(t), lod) for rgb, t, lod in ((GREY, slabs, 40.), (GREY, posts, 3.), (ROOFING, roof, 40.), (CREAM, trim, 12.)) if len(t)]
    return walls, parts, np.array(floor, float).reshape(-1, 3, 3)
