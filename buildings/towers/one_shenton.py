"""One Shenton, two towers of flats, 214 and 178 m, 2011: bronze-gold glass with stacked pale balconies, slanting open lattice
crowns, a glazed bridge between them and a louvred podium."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam, _edges
from ..kit.tower import BALCONY, BANDS, BRONZE, CURTAIN, DARK


@tower('w47345021', 122., 214., floors=50, year=2011)
def one_shenton(s, p):
    gold, pale, lattice = 0x9d8f72, 0xc2bdb0, 0x9b9c96
    pod = clean(s.geom); s.clad(pod, -1, 31, 0x8f877a, 7, BANDS, DARK)
    for h in (12, 17, 22, 27, 31.4): s.band(pod, h - .7, h, .5, 0x77705f, 14.)
    for name, H, lean in (('w325793774', 214, 1), ('w325793778', 178, -1)):
        g = clean(p[name]); top = H - 17; s.clad(g, 31, top, gold, round(top / 4.3), BALCONY, BRONZE)
        for h in np.arange(48, top, 17.2): s.band(g, h, h + .9, .5, pale, 14.)
        hull = shapely.geometry.polygon.orient(shapely.simplify(g, 3.))
        x = shapely.get_coordinates(hull.exterior) @ s.r; lo, hi = x.min(), x.max()
        roof = lambda q: top + 3 + (H - top - 3) * float(np.clip((q @ s.r - lo) / (hi - lo) if lean > 0 else (hi - q @ s.r) / (hi - lo), 0, 1))
        for a, b in _edges(hull):
            n = max(1, round(np.hypot(*(b - a)) / 5)); pts = [a + (b - a) * i / n for i in range(n + 1)]
            for q, w in zip(pts[:-1], pts[1:]):
                s.add(lattice, _beam((*q, s.z + top), (*q, s.z + roof(q)), .45) + _beam((*q, s.z + roof(q)), (*w, s.z + roof(w)), .7), 14.)
                s.add(lattice, _beam((*q, s.z + top), (*w, s.z + roof(w)), .25), 8.)
        s.clad(clean(g.buffer(-3.5, join_style='mitre')), top, top + 4, gold, round((top + 4) / 4.3), CURTAIN, BRONZE)
    a, b = (np.array(p[k].centroid.coords[0]) for k in ('w325793778', 'w325793774')); t = (b - a) / np.linalg.norm(b - a); n = np.array([-t[1], t[0]])
    link = shapely.Polygon([a + t * 12 + n * 5, a + t * 12 - n * 5, b - t * 6 - n * 5, b - t * 6 + n * 5]); s.clad(link, 112, 121, pale, 28, CURTAIN, BRONZE); s.slab(link, 112, 0x77705f)
