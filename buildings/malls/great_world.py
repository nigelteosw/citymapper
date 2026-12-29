"""Great World City."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import clean, grow, oriented, word
from ..kit.shapes import _beam, _cap, _quad, _solid


@mall('w161136289', 60., 18., floors=0, year=0, whole=True)
def great_world(s, p):
    """Pale concrete panels between dark upright rods, and a deep funnel of timber round the glass entrance with the name in teal."""
    g = clean(s.geom, .4); pale = (0xd3d4d2, 0xc9cac8, 0xdcdddb); s.lit(grow(g, -1.), 0, 5.6, 0x4d565b, 5, 0xc3c4c0); s.box(grow(g, -.3), 5, 17, 0xbfc0be, 0xc3c4c0); s.panels(g, 5, 17, 5.2, 12, pale, .1, .72, .5, fine=16.); s.band(g, 16.6, 18, .25, 0x5b6063); s.slab(grow(g, 1.6), 5, 0x4a4f52, .4)
    for a, b, n in s.run(g, 1.3): s.add(0x4a4f52, _beam((*(a + n * .05), s.z + 5.4 + s.rng.uniform(0, 2.6)), (*(a + n * .05), s.z + 16.6), .28), 7.)
    a, b, n = min((r for r in s.run(g, 24., lambda m, n: n[0] > .7)), key=lambda r: np.hypot(*((r[0] + r[1]) / 2 - (27862, 30728)))); m = (a + b) / 2; t = np.array([-n[1], n[0]]); f = lambda u, v, h: (*(m + t * u + n * v), s.z + h); wood = 0x9a5a34
    out = [(-15, 6), (15, 6), (15, 18.4), (-15, 18.4)]; inn = [(-3, 6), (12, 6), (12, 12.6), (-3, 12.6)]; [s.add(wood if i != 2 else 0x86492a, _quad(f(*(out[i][0], 2.4, out[i][1])), f(out[(i + 1) % 4][0], 2.4, out[(i + 1) % 4][1]), f(inn[(i + 1) % 4][0], .5, inn[(i + 1) % 4][1]), f(inn[i][0], .5, inn[i][1])), 24.) for i in range(4)]
    s.add(0x5e7f86, _quad(f(-3, .5, 6), f(12, .5, 6), f(12, .5, 12.6), f(-3, .5, 12.6)), 20.); [s.add(0x3f4447, _beam(f(*u), f(*v), .7), 24.) for u, v in (((-15, 2.2, 5.6), (-15, 2.2, 18.8)), ((15, 2.2, 5.6), (15, 2.2, 18.8)), ((-15, 2.2, 18.6), (15, 2.2, 18.6)))]
    s.add(0x4a4f52, _solid(oriented(m - t * 21, m + t * 21, m + t * 21 + n * 7, m - t * 21 + n * 7), s.z + 4.8, s.z + 5.4) + _cap(oriented(m - t * 21, m + t * 21, m + t * 21 + n * 7, m - t * 21 + n * 7), s.z + 4.8), 20.); word(s, 'GREAT', m + t * 4.5, n, 9.6, 2.3, 0x35c1b5, .9); word(s, 'WORLD', m + t * 4.5, n, 6.8, 2.3, 0x35c1b5, .9)
