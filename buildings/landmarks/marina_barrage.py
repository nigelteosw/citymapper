"""Marina Barrage pump house."""
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _quad, _wall
from ..kit.site import Site

STEEL, GLASS, WHITE, GREEN, GREEN2, DARK, PATH = 0x9aa4aa, 0x3c535b, 0xfaf5ea, 0x86a862, 0x6f9a4c, 0x2f3236, 0xd9d2c4


@landmark('w150819013', high=11.1, year=2008, floors=2, solid=-1.0, judged=True)
def marina_barrage(geom, z):
    """Low sweeping concrete-and-glass pump house with a broad green lawn roof, white rim, skylight drum and a dark solar array."""
    s = Site(geom, z, 0., 61, True); g = s.fit(.35); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 6.6, STEEL, STEEL)
    # glazed band and slim white fins round the walls
    s.add(GLASS, _wall(grow(.08), z + 1.0, z + 4.7), 20.)
    for a, b in _edges(g):
        L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]])
        for k in np.arange(3., L, 7.5):
            p = a + t * k + n * .18; q = p + t * .32
            s.add(WHITE, _quad((*p, z + .9), (*q, z + .9), (*q, z + 5.0), (*p, z + 5.0)), 12.)
    s.add(WHITE, _wall(grow(.18), z + 6.45, z + 7.1), 16.)
    s.add(WHITE, _cap(grow(.18), z + 7.1), 24.)
    roof = shapely.buffer(g, -1.7, join_style='mitre')
    s.add(GREEN, _cap(roof, z + 7.18), 22.)
    # mown lawn patches and pale paths across the roof
    rng = np.random.default_rng(9); x0, y0, x1, y1 = roof.bounds
    path = shapely.intersection(roof, shapely.box(x0, (y0 + y1) / 2 - 2.3, x1, (y0 + y1) / 2 + 2.3))
    s.add(PATH, _cap(path, z + 7.24), 18.)
    for _ in range(5):
        c = shapely.Point(rng.uniform(x0, x1), rng.uniform(y0, y1))
        if roof.contains(c):
            q = shapely.intersection(roof, c.buffer(rng.uniform(10, 20), quad_segs=6))
            s.add(GREEN2, _cap(q, z + 7.22), 16.)
    c0 = np.array(g.representative_point().coords[0])
    # circular glass skylight / roof pavilion near the middle
    s.add(DARK, _lathe(c0[0], c0[1], [(9.5, 0), (9.5, 1.15), (8.5, 1.55), (0, 1.75)], z + 7.2, 16), 16.)
    s.add(WHITE, _lathe(c0[0], c0[1], [(10.2, 0), (10.2, .45)], z + 7.15, 16), 12.)
    # a dark solar panel array to one side and a small white tent canopy
    sp = s.c + s.r * 16 + s.f * 8
    panel = shapely.Polygon([sp + s.r * u + s.f * v for u, v in ((0, 0), (24, 0), (24, 15), (0, 15))])
    panel = shapely.intersection(roof, panel)
    if not panel.is_empty: s.add(DARK, _cap(panel, z + 7.32), 14.)
    tc = s.c + s.r * (-12) + s.f * 16
    a = tc + s.r * (-7); b = tc + s.r * 7; c = tc + s.r * (-5) - s.f * 4; d = tc + s.r * 5 - s.f * 4
    s.add(WHITE, _quad((*a, z + 7.2), (*b, z + 7.2), (*c, z + 10.6), (*d, z + 10.6)), 12.)
    s.add(WHITE, _quad((*a, z + 7.2), (*d, z + 7.2), (*c, z + 10.6), (*b, z + 10.6))[::-1], 12.)
    for p in (a, b): s.add(WHITE, _beam((*p, z + 7.2), (*tc, z + 11.0), .14), 8.)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]
