"""Centre dividers and traffic islands: LTA draws each as a closed kerb outline, and what lies inside is not road."""
import numpy as np
import shapely

from roads.kerbs import fetch

SMALL, LARGE, THIN, WIDE = 1.5, 1500., .3, 14.      # areas and mean widths of an island
ROAD = 'service', 'minor', 'major', 'express'
SPARE = .5                                          # how far an island may reach into the lanes: the survey and the lines of the map differ by this much


def flat(g):
    """Only the areas of a shape: cutting can leave lines and points behind, and the next cut refuses a mixture."""
    return shapely.MultiPolygon([p for p in shapely.get_parts(shapely.get_parts(shapely.make_valid(g))) if p.geom_type == 'Polygon' and p.area > 1e-4])


def join(shapes): return flat(shapely.union_all([flat(g) for g in shapes], grid_size=.01))


def outlines():
    a, b, level = fetch(); g = level == 0; p = shapely.make_valid(np.array(shapely.get_parts(shapely.polygonize(shapely.linestrings(np.round(np.stack([a[g], b[g]], 1), 2)))), dtype=object))      # an outline may cross itself
    area = shapely.area(p); wide = 2 * area / shapely.length(p); return p[(area > SMALL) & (area < LARGE) & (wide > THIN) & (wide < WIDE)]


def lanes(NET, level):
    """The ground that vehicles drive on: each carriageway between its edges, less a little on either side."""
    out = []
    for i in NET.K.ids:
        if NET.cls[i] not in ROAD or i in NET.under or i not in NET.ways: continue
        u, l, r = NET.K.carriageway(i)
        for a, b in level(i):
            v = np.unique(np.r_[a, b, u[(u > a + .2) & (u < b - .2)]])
            if len(v) < 2: continue
            q, n = NET.K.line(i, v); L, R = np.interp(v, u, l) - SPARE, np.interp(v, u, r) - SPARE; ok = L + R > .5; L, R = np.where(ok, L, 0), np.where(ok, R, 0)
            out += [shapely.make_valid(shapely.Polygon(np.r_[(q + n * L[:, None])[k:k + 7], (q - n * R[:, None])[k:k + 7][::-1]])) for k in range(0, len(v) - 1, 6)]
    return np.array(out, dtype=object)


def loops(NET, level):
    """What closes the slit in a small turning loop: two service roads between the same two points, drawn so close that no island fits between them."""
    pair = {}; out = []; isle = outlines(); tree = shapely.STRtree(isle)
    for i in NET.K.ids:
        if NET.cls[i] == 'service' and i not in NET.under and i in NET.ways and NET.nodes[i][0] != NET.nodes[i][-1]: pair.setdefault(frozenset((NET.nodes[i][0], NET.nodes[i][-1])), []).append(i)
    for v in pair.values():
        if len(v) != 2 or sum(NET.long[i][-1] for i in v) > 150: continue
        road = join([p for i in v for p in NET.K.strips(i, level(i))]); full = shapely.buffer(shapely.buffer(road, 2.5, quad_segs=4), -2.5, quad_segs=4)
        holes = [shapely.Polygon(h) for p in shapely.get_parts(full) if p.geom_type == 'Polygon' for h in p.interiors]
        full = join([full, *[h for h in holes if h.area < 40]]); add = flat(shapely.difference(full, road))
        if not add.is_empty and not len(tree.query(add, predicate='intersects')): out += [p for p in shapely.get_parts(add) if p.geom_type == 'Polygon' and p.area > .05]
    print('turning loops closed', len(out)); return out


def mend(NET, polys):
    """Closes breaks of up to 4 m in the paving where a service road's wide end hands on to a narrow one: each ends square, at its own width."""
    ends = {}
    for i in NET.K.ids:
        if NET.cls[i] not in ROAD or i in NET.under or i in NET.up or i not in NET.ways: continue
        u, l, r = NET.K.sides[i]
        for e in (0, -1): ends.setdefault(NET.nodes[i][e], []).append((i, float(max(l[e], r[e])), tuple(NET.xy[i][e][:2])))
    at = [v[0][2] for v in ends.values() if len(v) > 1 and any(NET.cls[i] == 'service' for i, *_ in v) and max(w for _, w, _ in v) - min(w for _, w, _ in v) > 2.5]
    if not at: return
    P = np.concatenate([np.asarray(polys[c], dtype=object) for c in ROAD if len(polys[c])]); tree = shapely.STRtree(P); isle = outlines(); I = shapely.STRtree(isle); disc = shapely.buffer(shapely.points(np.array(at)), 14, quad_segs=6); wide = shapely.buffer(disc, 4); new = []
    for d, w in zip(disc, wide):
        now = join(shapely.intersection(shapely.make_valid(P[tree.query(w, predicate='intersects')]), w)); add = flat(shapely.intersection(flat(shapely.difference(shapely.buffer(shapely.buffer(now, 2., quad_segs=4), -2., quad_segs=4), now)), d))
        k = I.query(d, predicate='intersects')
        if len(k): add = flat(shapely.difference(add, join(isle[k])))
        new += [p for p in shapely.get_parts(add) if p.geom_type == 'Polygon' and p.area > .3]
    polys['service'] = [*polys['service'], *new]; print('joins looked at', len(at), 'breaks in the paving closed', len(new), 'm2', round(sum(p.area for p in new)))


def cut(NET, polys, level, junctions=()):
    """Takes the islands out of the paving between junctions, which are already fitted to the kerbs. One that a lane runs over stays paved, since cars would
    drive across it, and of the others what lies under a lane does."""
    isle = outlines(); drive = lanes(NET, level); D = shapely.STRtree(drive); i, j = D.query(isle, predicate='intersects'); over = np.zeros(len(isle))
    np.add.at(over, i, shapely.area(shapely.intersection(isle[i], drive[j]))); share = over / shapely.area(isle); free = isle[share < .12]; gone = 0.
    for keep in (drive, np.asarray(junctions, dtype=object)):
        if not len(keep): continue
        i, j = shapely.STRtree(keep).query(free, predicate='intersects')
        for x, y in zip(np.unique(i), np.split(j, np.flatnonzero(np.diff(i)) + 1) if len(i) else ()): free[x] = flat(shapely.difference(flat(free[x]), join(keep[y]), grid_size=.01))
    parts = shapely.get_parts(free); parts = parts[(shapely.get_type_id(parts) == 3) & (shapely.area(parts) > SMALL)]; free = parts[2 * shapely.area(parts) / shapely.length(parts) > THIN]; tree = shapely.STRtree(free)
    for c in ROAD:
        p = shapely.make_valid(np.asarray(polys[c], dtype=object)); i, j = tree.query(p, predicate='intersects'); hit = np.unique(i); keep = np.ones(len(p), bool); keep[hit] = False; left = []
        for x, y in zip(hit, np.split(j, np.flatnonzero(np.diff(i)) + 1) if len(i) else ()):
            q = flat(shapely.difference(flat(p[x]), join(free[y]), grid_size=.01)); gone += p[x].area - q.area; left += [g for g in shapely.get_parts(q) if g.geom_type == 'Polygon' and g.area > .02]
        polys[c] = [*p[keep], *left]
    print('islands', len(isle), 'left paved since a lane crosses them', int((share >= .12).sum()), 'pieces cut out', len(free), 'm2 of paving taken off', round(gone)); return free, isle, share          # for looking at what was done
