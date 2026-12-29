"""Centre dividers and traffic islands: LTA draws each as a closed kerb outline, and what lies inside is not road."""
import numpy as np
import shapely

from roads.kerbs import fetch

SMALL, LARGE, THIN, WIDE = 1.5, 1500., .3, 14.      # areas and mean widths of an island
ROAD = 'service', 'minor', 'major', 'express'
SPARE = .5                                          # how far an island may reach into the lanes: the survey and the lines of the map differ by this much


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


def cut(NET, polys, level, junctions=()):
    """Takes the islands out of the paving between junctions, which are already fitted to the kerbs. One that a lane runs over stays paved, since cars would
    drive across it, and of the others what lies under a lane does."""
    isle = outlines(); drive = lanes(NET, level); D = shapely.STRtree(drive); i, j = D.query(isle, predicate='intersects'); over = np.zeros(len(isle))
    np.add.at(over, i, shapely.area(shapely.intersection(isle[i], drive[j]))); share = over / shapely.area(isle); free = isle[share < .12]; gone = 0.
    for keep in (drive, np.asarray(junctions, dtype=object)):
        if not len(keep): continue
        i, j = shapely.STRtree(keep).query(free, predicate='intersects')
        for x, y in zip(np.unique(i), np.split(j, np.flatnonzero(np.diff(i)) + 1) if len(i) else ()): free[x] = shapely.make_valid(shapely.difference(free[x], shapely.union_all(keep[y], grid_size=.01), grid_size=.01))
    parts = shapely.get_parts(free); parts = parts[(shapely.get_type_id(parts) == 3) & (shapely.area(parts) > SMALL)]; free = parts[2 * shapely.area(parts) / shapely.length(parts) > THIN]; tree = shapely.STRtree(free)
    for c in ROAD:
        p = shapely.make_valid(np.asarray(polys[c], dtype=object)); i, j = tree.query(p, predicate='intersects'); hit = np.unique(i); keep = np.ones(len(p), bool); keep[hit] = False; left = []
        for x, y in zip(hit, np.split(j, np.flatnonzero(np.diff(i)) + 1) if len(i) else ()):
            q = shapely.difference(p[x], shapely.union_all(free[y], grid_size=.01), grid_size=.01); gone += p[x].area - q.area; left += [g for g in shapely.get_parts(q) if g.geom_type == 'Polygon' and g.area > .02]
        polys[c] = [*p[keep], *left]
    print('islands', len(isle), 'left paved since a lane crosses them', int((share >= .12).sum()), 'pieces cut out', len(free), 'm2 of paving taken off', round(gone)); return free, isle, share          # for looking at what was done
