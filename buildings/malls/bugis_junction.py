"""Bugis Junction."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import MASONRY, clean, grow
from ..kit.shapes import _beam


@mall('w172364977', 318., 62., floors=0, year=1995)
def bugis_junction(s, p):
    """Warm grey stone with green windows: a stepped office block whose top is a row of open gables, over a low arcade with a pergola."""
    g = clean(s.geom, .3); stone, pale, teal = 0xc9c1b1, 0xe8e2d6, 0x4f7c72; s.lit(grow(g, -.3), 0, 14, stone, 6, 0xb5afa3); s.band(g, 4.6, 5.6, .5, pale); s.band(g, 9.2, 9.55, .22, pale); s.band(g, 13., 14.4, .6, pale); s.windows(g, 7.4, 11.6, 2.6, 2.4, teal, 'square', trim=pale)
    for a, b, n in s.run(g, 9.5): s.add(0x6e6558, _beam((*(a + n * .55), s.z), (*(a + n * .55), s.z + 4.2), 1.1), 12.)
    for a, b, n in s.run(g, 5.): s.add(pale, _beam((*(a + n * .4), s.z), (*(a + n * .4), s.z + 13), .9))
    for o, h in (('w427133450', 62), ('w427133463', 55)):
        t = clean(p[o], .3); s.lit(t, 13, h, stone | MASONRY, (h - 13) // 4, 0xb5afa3); s.band(t, h - .8, h + .5, .5, pale)
        for a, b, n in s.run(t, 7.):
            L = np.hypot(*(b - a)); s.add(pale, _beam((*(a + n * .2), s.z + 14), (*(a + n * .2), s.z + h), .8))
            if L > 5: m = (a + b) / 2; q = lambda x, y: (*(x + n * .5), s.z + y); s.add(pale, _beam(q(a, h), q(a, h + 3), .6) + _beam(q(b, h), q(b, h + 3), .6) + _beam(q(a, h + 3), q(m, h + 5.4), .6) + _beam(q(m, h + 5.4), q(b, h + 3), .6))
    if 'w474829915' in p: e = clean(p['w474829915'], .2); s.box(e, 0, 12, stone); s.hip(e, 12, 3, 0xb8664a)
