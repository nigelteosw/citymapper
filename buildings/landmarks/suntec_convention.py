"""Suntec Singapore Convention & Exhibition Centre."""
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _cap, _edges, _quad
from ..kit.site import Site

SILVER, GLASS_B, DARK = 0x9aa4aa, 0x6f93aa, 0x3c535b
#: centres of the roof pyramids, in metres from the outline centre (right, front)
CENTRES = [
    (-66.4, -8.5), (0.1, 46.9), (27.7, -57.3), (-37.7, 28.6), (-57.0, -27.4), (9.1, -18.9), (-38.2, -18.3), (-9.2, 65.9),
    (-28.5, 9.7), (-47.8, -46.3), (-36.8, 76.0), (8.6, -66.5), (-47.4, 0.5), (9.9, 75.2), (76.3, 36.8), (-19.3, -9.1),
    (-0.8, -47.1), (-0.2, 0.1), (17.8, -85.8), (-56.7, 19.5), (66.8, 55.3), (56.1, -19.7), (47.7, 46.4), (36.9, -76.3),
    (-46.8, 47.6), (28.4, 37.1), (27.7, -9.9), (-9.3, 18.9), (66.2, 8.6), (46.1, -48.3), (18.3, -37.9), (18.5, 9.1),
    (9.3, 27.9), (-18.5, 37.9), (-18.5, 85.5), (37.6, 18.3), (19.2, 56.1), (46.8, -0.6), (-19.7, -56.3), (38.4, 65.3),
    (37.0, -28.9), (-10.1, -28.1), (-27.8, 56.9), (-29.0, -37.2), (56.8, 27.6), (-76.4, -36.4), (23.7, -98.5), (42.4, -88.5),
    (70.8, -8.8), (80.8, 19.4), (89.5, 42.9), (55.8, 69.5), (79.6, 61.1), (27.6, 79.8), (-1.0, 89.9), (-24.6, 98.8),
    (-50.9, 65.0), (-61.2, 36.8), (-70.9, 8.9), (-81.1, -19.2), (-79.4, -61.0), (60.4, -37.2), (50.7, -65.7), (0.5, -90.5),
    (-27.5, -79.9), (-55.9, -69.6), (-42.6, 89.0), (-89.4, -42.2), (-66.8, -55.3), (-38.5, -65.3), (-10.3, -75.7),
]


@landmark('w393090489', high=33., year=1995, floors=4, solid=-1.0, judged=True)
def suntec_convention(geom, z):
    """Great low silver exhibition hall with blue glass fins and a roof of many square sloping pyramids."""
    s = Site(geom, z, 230., 31, True); g = s.fit(.25); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 28.0, SILVER, SILVER)
    s.box(grow(.12), 0, 5.4, DARK, DARK, 16.)
    # blue vertical glass fins round the upper walls
    for a, b in _edges(g):
        L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]])
        for k in np.arange(1.7, L, 5.3):
            p = a + t * k + n * .18; q = p + t * .36
            s.add(GLASS_B, _quad((*p, z + 5.4), (*q, z + 5.4), (*q, z + 27.6), (*p, z + 27.6)), 10.)
    for h in (5.4, 13.8, 22.2, 27.5):
        s.add(SILVER, [t for a, b in _edges(grow(.28)) for t in _quad((*a, z + h), (*b, z + h), (*b, z + h + .35), (*a, z + h + .35))], 12.)
    s.add(SILVER, _cap(g, z + 28.05), 25.)
    # roof pyramids from the original roof grid, clipped to the hall outline
    e1, e2 = np.array([.903, .430]), np.array([-.430, .903]); half = 10.52
    for x, y in CENTRES:
        c = s.c + s.r * x + s.f * y
        base = shapely.Polygon([s.c + s.r * (x + u * .903 - v * .430) + s.f * (y + u * .430 + v * .903) for u, v in ((-half, -half), (half, -half), (half, half), (-half, half))])
        p = shapely.intersection(base, g)
        if p.is_empty or p.area < 5: continue
        for part in shapely.get_parts(p):
            if part.geom_type != 'Polygon' or part.area < 5: continue
            ring = shapely.get_coordinates(part.exterior)[:-1]
            apex = np.array([c[0], c[1], z + 33.0])
            pts = np.array([[q[0], q[1], z + 28.0] for q in ring])
            tris = [(pts[i], pts[(i + 1) % len(pts)], apex) for i in range(len(pts))]
            s.add(SILVER, tris, 12.)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]
