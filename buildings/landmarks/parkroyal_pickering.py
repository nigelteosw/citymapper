"""PARKROYAL Collection Pickering."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.mall import bush
from ..kit.shapes import _cap, _edges, _lathe, _quad, _wall
from ..kit.site import Site

GLASS, TRIM, WHITE, DARK, GREEN, GREEN2, LEAF = 0x6f93aa, 0xfaf5ea, 0xf2eadb, 0x3c535b, 0x86a862, 0x79a85a, 0x5f8a45


@landmark('w172271707', high=89.1, year=2013, floors=16, solid=-1.0)
def parkroyal_pickering(geom, z):
    """Hotel in a garden: five blue glass towers rising behind four storeys of flowing white sky-garden terraces thick with planting."""
    s = Site(geom, z, 29., 41, True); g = s.fit(.3); A, D = s.A, s.D
    L = lambda x, y: s.c + s.r * x + s.f * y
    # glazed ground floor with white columns
    s.box(shapely.buffer(g, -1.2, join_style='mitre'), 0, 5.4, DARK, DARK, 16.)
    for a, b in _edges(g):
        l = np.hypot(*(b - a)); t = (b - a) / l; n = np.array([t[1], -t[0]])
        for k in np.arange(4, l, 13.0):
            p = a + t * k - n * .6
            s.add(WHITE, _lathe(p[0], p[1], [(.55, 0), (.42, 5.2)], z, 6), 10.)
    # flowing wavy sky-garden terraces: white concrete bands, thick green tops and spilling plants
    rng = np.random.default_rng(7); xs = np.linspace(-A + 3.0, A - 3.0, 37)
    levels = [6.0, 14.5, 23.0, 31.5, 40.0, 48.5, 57.0, 65.0, 72.5]
    for i, h in enumerate(levels):
        amp = 2.1 + .35 * (i % 3); ph = i * .55
        yf = D + .8 + amp * np.sin(xs * .105 + ph) + .55 * np.sin(xs * .31 + i)
        front = [L(x, y) for x, y in zip(xs, yf)]
        back = [L(x, -D + 1.4) for x in xs[::-1]]
        slab = shapely.make_valid(shapely.Polygon([*front, *back]))
        if slab.is_empty or slab.area < 100: continue
        s.add(TRIM, _wall(slab, z + h, z + h + .8) + _cap(slab, z + h + .8), 16.)
        green = shapely.buffer(slab, -.9, join_style='round')
        s.add(GREEN if i % 2 else GREEN2, _cap(green, z + h + .92), 14.)
        # green planting band over the white balcony edge
        for j in range(len(xs) - 1):
            p0, p1 = front[j], front[j + 1]
            q0 = np.array([p0[0], p0[1], z + h + .72]); q1 = np.array([p1[0], p1[1], z + h + .72])
            out = (q1 - q0)[:2]; out = np.array([out[1], -out[0]]); out = out / max(np.hypot(*out), 1e-6) * .12
            top0, top1 = q0 + [out[0], out[1], 0], q1 + [out[0], out[1], 0]
            col = (GREEN, GREEN2, LEAF)[(j + i) % 3]
            s.add(col, _quad(tuple(q0), tuple(q1), (top1[0], top1[1], z + h + 1.9), (top0[0], top0[1], z + h + 1.9)), 12.)
        # a few clumps of shrubs on each garden level
        for j in range(7):
            k = int(rng.integers(2, len(xs) - 2)); p = front[k] - s.f * rng.uniform(1.2, 4.5)
            r = rng.uniform(1.2, 2.2); s.add(int(rng.choice((GREEN, GREEN2, LEAF))), bush(p[0], p[1], z + h + .85, r, r * 1.55, 5), 12.)
    # five blue glass towers; the outer and central towers reach 89 m, the other two 78.6 m
    for x, H, W, Dp in ((-49., 89., 21., 25.5), (-29., 78.6, 16., 23.), (-1., 89., 23., 26.), (16., 78.6, 15., 23.), (45., 89., 21., 25.5)):
        y = D - 1.0 - Dp / 2
        c = L(x, y)
        q = shapely.Polygon([c + s.r * u + s.f * v for u, v in ((-W / 2, -Dp / 2), (W / 2, -Dp / 2), (W / 2, Dp / 2), (-W / 2, Dp / 2))])
        s.box(q, 0, H, GLASS, GLASS, 24.)
        for u in (-W / 2, W / 2):
            for v in (-Dp / 2, Dp / 2):
                p = c + s.r * u + s.f * v
                s.add(WHITE, _lathe(p[0], p[1], [(.38, 0), (.34, H)], z, 6), 16.)
        s.add(WHITE, _cap(shapely.buffer(q, .2, join_style='mitre'), z + H + .1), 16.)
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]
