"""One Fullerton, 14 m, 2000: a long low row of restaurants on the water, glass under curved silver-grey roofs that overlap like
shells, rounded at both ends, with a raised oval roof near the north end.
At night the glass front glows in mixed colours under lit eaves."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.tower import BANDS, CURTAIN, TEAL


@tower('w46595394', 110., 14., floors=3, year=2000)
def one_fullerton(s, p):
    metal, silver, panel = 0x9ea3a4, 0xb3b7b6, 0x3a4550
    g = clean(s.geom); s.clad(grow(g, -1.), -1, 8.5, metal, 2, CURTAIN, TEAL); s.band(grow(g, -.6), 4.2, 4.8, .5, silver, 12.)
    a, b = (np.array(p[k].centroid.coords[0]) for k in ('w407926371', 'w407926390')); e = (b - a) / np.linalg.norm(b - a)
    for k in ('w407926371', 'w407926374', 'w407926356', 'w407926390'):                  # each roof shell lifts towards the north
        q = clean(p[k]); t = shapely.get_coordinates(q.exterior) @ e; lo, hi = t.min(), t.max()
        s.slope(q, lambda x, y, lo=lo, hi=hi: 9. + 3. * float(np.clip((np.array([x, y]) @ e - lo) / (hi - lo), 0, 1)) ** .6, metal, 8.3, silver)
    oval = clean(shapely.union_all([grow(p[k], .1) for k in ('w407926351', 'w407926388', 'w407926353')]), .5)
    s.clad(grow(oval, -1.), 8.5, 12.4, metal, 3, BANDS, TEAL); s.slab(grow(oval, .6), 13.6, silver, 1.2)
    s.box(clean(grow(oval, -6.)), 13.6, 13.9, panel, fine=14.)
