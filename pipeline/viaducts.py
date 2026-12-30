"""An above-ground station: its mapped footprint is not a building to be drawn solid, but a concourse on columns, open platforms and a roof
over the tracks. Heights and the roof's shape are judged from the track's own height; nothing here is surveyed."""
import pickle

import geopandas as gpd
import numpy as np
import shapely
import shapely.ops
from common import CRS, RAW, WORK
from roads import passages

NEAR, SPAN, CONCOURSE, EAVE = 15., 5., 4.4, 5.                      # how far from a track the station reaches, roof past the outer track, concourse floor, eaves over the rail
CREAM, GREY, ROOFING = 0xd8d2c4, 0x9a9b98, 0x8c969c
_rail = _road = _spans = _names = None

# Roof designs of the above-ground East-West line stations, from published descriptions and photographs; shapes, sizes and colours are judged
# by eye. `profile` is half the cross-section, from the eave (across 0) to the middle (.5), with heights as parts of `rise`.
ARCH = tuple((k / 8, float(np.sin(np.pi * k / 8))) for k in range(5))
PLAIN = dict(profile=((0, 0), (.5, 1)), rise=1.1, bay=9., gap=0., over=0., sweep=0., sag=0., roof=ROOFING, trim=CREAM, post=GREY, wall=CREAM, skirt=0.)
CATERPILLAR = dict(PLAIN, profile=ARCH, rise=6., bay=6.5, gap=.35, roof=0xc9cbc8, trim=0xe8e6e0, wall=0xd8d4ca, post=0xa9a59c)
CHINESE = dict(PLAIN, profile=((0, .22), (.1, .1), (.3, .42), (.5, 1)), rise=5., over=2., sweep=.25, roof=0xb8404a, trim=0x7e2a2e)
FLAT = dict(PLAIN, profile=((0, 0), (.1, 1), (.5, 1)), rise=.8, roof=0x4a4744, skirt=1.5)
TUAS = dict(PLAIN, profile=((0, 0), (.08, .45), (.2, .74), (.35, .92), (.5, 1)), rise=7.5, roof=0xb9c0c6, trim=0x3f7f5f)
STYLES = {
    **{n: CATERPILLAR for n in ('Kallang', 'Aljunied', 'Paya Lebar', 'Kembangan', 'Bedok', 'Simei', 'Tampines', 'Pasir Ris')},
    'Eunos': dict(PLAIN, profile=((0, 0), (.14, .3), (.3, .52), (.5, 1)), rise=6., over=2.5, sweep=.12, sag=.06, roof=0xc4672f, trim=0x5a2a22, post=0x1f4e8c, wall=0xe5e0d5),
    'Chinese Garden': dict(CHINESE, post=0xd98e32), 'Lakeside': dict(CHINESE, post=0xc9ad7e),
    'Boon Lay': dict(PLAIN, rise=5., over=2., roof=0x9e4a34, trim=0xb23a30, post=0x2a5a9a, wall=0xc9c7c0),
    'Redhill': dict(FLAT, trim=0xd99ab0, wall=0xc98e98), 'Queenstown': dict(FLAT, trim=0x5b93c9, wall=0x5b93c9),
    'Commonwealth': dict(FLAT, trim=0xc8a860, wall=0xc8a860), 'Clementi': dict(FLAT, trim=0x7fb4cc, wall=0x7fb4cc),
    'Buona Vista': dict(FLAT, skirt=.6, trim=0x5e8c8a, wall=0x8fa0a4),
    'Dover': dict(PLAIN, profile=ARCH, rise=2., over=2.5, roof=0x8e9490, trim=0xe6e6e2, post=0xe6e6e2),
    'Jurong East': dict(PLAIN, rise=2., lanes=3, roof=0xc9cccb, trim=0x9c2f32, post=0xd9b36a, wall=0xd8d2c4),
    'Pioneer': dict(PLAIN, profile=ARCH, rise=5., bay=8.5, roof=0x9a9c9a, trim=0xc9b48a), 'Joo Koon': dict(PLAIN, profile=ARCH, rise=5., bay=8.5, roof=0x9a9c9a, trim=0xb9bbb8),
    'Gul Circle': dict(TUAS, trim=0x2f5fa8), 'Tuas Crescent': dict(TUAS, trim=0xf0c419), 'Tuas West Road': dict(TUAS, trim=0xb5522e), 'Tuas Link': TUAS,
}


def style(g):
    """The design of the station standing on outline g, named by LTA's nearest exit."""
    global _names
    if _names is None:
        ex = gpd.read_file(f'{RAW}/mrt_exits.geojson').to_crs(CRS); _names = ([n.replace(' MRT STATION', '').replace(' LRT STATION', '').title() for n in ex.STATION_NA], shapely.STRtree(ex.geometry.values))
    return STYLES.get(_names[0][_names[1].nearest(g.centroid)], PLAIN)
DOOR = 2.6                              # height of a doorway from a footbridge


def bridges(g, g0):
    """Footbridges that reach outline g: (centre line from the bridge into the station, height, half width)."""
    global _spans
    if _spans is None:
        S = pickle.load(open(f'{WORK}/street.pkl', 'rb')).get('spans', []); _spans = (S, shapely.STRtree([shapely.linestrings(q) for q, _, _ in S]) if S else None)
    S, tree = _spans
    if tree is None: return []
    out = []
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


def build(g, g0, gmin, high, tri2d, rings):
    """None if no viaduct runs through. Else (walls [(line, from, to)], parts [(colour, triangles, size of detail)], floors one can walk on,
    colour of the walls)."""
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
            v, f = tri2d(p); slabs += list(np.dstack([v[f[:, ::-1]], np.full(f.shape, low)]))
            floor += list(np.dstack([v[f], np.full(f.shape, low + .02)]))
            for core in shapely.get_parts(clear_of_roads(p.buffer(-5, join_style='mitre'), gmin, low)):
                if core.geom_type == 'Polygon' and core.area > 40: walls += [(q, gmin - .5, low) for q in rings(shapely.simplify(core, 1.))]
        edge = shapely.simplify(p, 1.).exterior
        for u in np.arange(4, edge.length, 9.):
            c = edge.interpolate(u); d = np.array(c.coords[0]); d += (np.array(p.representative_point().coords[0]) - d) / max(c.distance(p.representative_point()), 1e-6) * .9
            if not clear_of_roads(shapely.Point(d).buffer(.5), gmin, low).area < .7: posts += box(*d, .4, gmin - .5, min(low, deck))
    # The roof follows the tracks: cut them into lengths along their main direction and span each from the outer track on one side to the other.
    c = P[:, :2].mean(0); axis = np.linalg.svd(P[:, :2] - c, full_matrices=False)[2][0]; side = np.array([-axis[1], axis[0]])
    u, v = (P[:, :2] - c) @ axis, (P[:, :2] - c) @ side; D = style(g); n = max(1, round(np.ptp(u) / D['bay'])); cut = np.linspace(u.min(), u.max(), n + 1)
    lo, hi, mid = [], [], []
    for a, b in zip(cut[:-1], cut[1:]):
        k = (u >= a - 2) & (u <= b + 2)
        if k.any(): mid.append((a, b)); lo.append(v[k].min() - SPAN); hi.append(v[k].max() + SPAN)
    ends = np.r_[[m[0] for m in mid], mid[-1][1]]; lo = np.convolve(np.r_[lo[0], lo, lo[-1]], [.5, .5], 'valid'); hi = np.convolve(np.r_[hi[0], hi, hi[-1]], [.5, .5], 'valid')
    eave, rise = rail + EAVE, D['rise']; lo, hi = lo - D['over'], hi + D['over']
    half = D['profile']; prof = [*half, *[(1 - t, h) for t, h in half[-2::-1]]]; lanes = D.get('lanes', 1)
    first, span = mid[0][0], mid[-1][1] - mid[0][0]
    # the whole roof sweeps up toward both ends, the ridge more than the eaves, and sags between
    lift = lambda s, h: rise * (D['sweep'] * abs(2 * (s - first) / span - 1) ** 6 * (.35 + h) - D['sag'] * h * (1 - (2 * (s - first) / span - 1) ** 2))
    at = lambda s, t, z: (*(c + axis * s + side * t), z)
    for i, (a, b) in enumerate(mid):
        gap = D['gap']; S, L, H = (a + gap / 2, b - gap / 2), (lo[i], lo[i + 1]), (hi[i], hi[i + 1])
        point = lambda e, k, m: at(S[e], L[e] + (H[e] - L[e]) * (m + prof[k][0]) / lanes, eave + rise * prof[k][1] + lift(S[e], prof[k][1]))
        for m in range(lanes):
            for j in range(len(prof) - 1): roof += both([[point(0, j, m), point(1, j, m), point(1, j + 1, m), point(0, j + 1, m)]])
            for e in (0, 1):                                          # a rib at each end of a length
                for j in range(len(prof) - 1):
                    p0, p1 = point(e, j, m), point(e, j + 1, m)
                    trim += both([(p0, p1, (p1[0], p1[1], p1[2] - .35), (p0[0], p0[1], p0[2] - .35))])
        for y in (lo[i] + D['over'] + .4, hi[i] - D['over'] - .4): posts += box(*at(a + .6, y, 0)[:2], .18, deck, eave)
        k = len(prof) // 2
        for m in range(lanes):                                        # the ridge
            p0, p1 = point(0, k, m), point(1, k, m); trim += both([(p0, p1, (p1[0], p1[1], p1[2] + .3), (p0[0], p0[1], p0[2] + .3))])
        if D['skirt']:                                                # a deep fascia along the flat roofs, and plant on top
            for y in (L, H): trim += both([(at(S[0], y[0], eave), at(S[1], y[1], eave), at(S[1], y[1], eave - D['skirt']), at(S[0], y[0], eave - D['skirt']))])
            if i % 4 == 2:
                x = at((a + b) / 2, (L[0] + H[0]) / 2, 0)[:2]; trim += box(*x, 1.8, eave + rise, eave + rise + 1.4) + both([[at((a + b) / 2 + q, (L[0] + H[0]) / 2 + w, eave + rise + 1.4) for q, w in ((-1.8, -1.8), (1.8, -1.8), (1.8, 1.8), (-1.8, 1.8))]])
    for s, sign in ((ends, lo), (ends, hi)):                          # a low wall along each long side of the platforms
        for i in range(len(s) - 1): slabs += both([(at(s[i], sign[i], deck), at(s[i + 1], sign[i + 1], deck), at(s[i + 1], sign[i + 1], rail + 2.1), at(s[i], sign[i], rail + 2.1))])
    parts = [(rgb, np.array(t), lod) for rgb, t, lod in ((GREY, slabs, 40.), (D['post'], posts, 3.), (D['roof'], roof, 40.), (D['trim'], trim, 12.)) if len(t)]
    return walls, parts, np.array(floor, float).reshape(-1, 3, 3), D['wall']
