"""Centre dividers and traffic islands: LTA draws each as a closed kerb outline, and what lies inside is not road."""
import numpy as np
import shapely

from roads.kerbs import fetch

SMALL, LARGE, THIN, WIDE = 1.5, 1500., .3, 14.      # areas and mean widths of an island


def flat(g):
    """Only the areas of a shape: cutting can leave lines and points behind, and the next cut refuses a mixture."""
    return shapely.MultiPolygon([p for p in shapely.get_parts(shapely.get_parts(shapely.make_valid(g))) if p.geom_type == 'Polygon' and p.area > 1e-4])


def join(shapes): return flat(shapely.union_all([flat(g) for g in shapes], grid_size=.01))


def outlines():
    a, b, level = fetch(); g = level == 0; p = shapely.make_valid(np.array(shapely.get_parts(shapely.polygonize(shapely.linestrings(np.round(np.stack([a[g], b[g]], 1), 2)))), dtype=object))      # an outline may cross itself
    area = shapely.area(p); wide = 2 * area / shapely.length(p); return p[(area > SMALL) & (area < LARGE) & (wide > THIN) & (wide < WIDE)]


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
