"""Ngee Ann City."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import MASONRY, clean, grow
from ..kit.shapes import _beam, _quad, _wall


@mall('w46515799', 28., 88., floors=0, year=1993)
def ngee_ann(s, p):
    """Red-brown granite all over: a five-storey podium with paler bands and a curved colonnade round the plaza, and two stepped towers with small square windows."""
    wall, base, pale, roof = 0xa07b6e, 0x7a574d, 0xb99a8e, 0x957263; m = wall | MASONRY; F = 24; pod = clean(p['w539763815'])
    s.lit(pod, 0, 20, m, F, 0xa28b82)
    for h in (5.1, 12.6): s.band(pod, h, h + 1., .3, pale)
    s.band(pod, 19., 20.6, .7, base); s.add(base, _wall(grow(pod, .12), s.z - 1, s.z + .9))
    for o in ('w539763816', 'w539763817'):                                             # one-storey colonnades that curve round the plaza
        g = clean(p[o]); s.box(grow(g, -2.6), 0, 5, base); s.slab(g, 6., wall, 1.5, 0xa8887c); s.cols(g, 0, 4.6, 5., .55, pale, .9); s.rail(g, 6., base, .9)
    mid = clean(p['w539763811']); s.lit(mid, 20, 28, m, F, 0xa28b82); s.band(mid, 27., 28.6, .5, base)
    for o in ('w539763809', 'w539763810'): g = clean(p[o]); s.box(g, 28, 30.5, wall); s.hip(g, 30.5, 4., roof, .5, .8)
    f = clean(p['w539763814']); s.box(f, 10., 22., wall); s.band(f, 21., 22.6, .4, base); c = np.array(f.centroid.coords[0]); w = 11.   # the bowed entrance with its glass screen above
    s.add(0x44605f, _quad(*[s.P(c, a, 5.2, h) for a, h in ((-w, 22.6), (w, 22.6), (w, 29.5), (-w, 29.5))])); s.add(base, _beam(s.P(c, -w - .6, 5.2, 30), s.P(c, w + .6, 5.2, 30), 1.4))
    for a in np.linspace(-w, w, 9): s.add(pale, _beam(s.P(c, a, 5.3, 22.6), s.P(c, a, 5.3, 29.5), .35), 6.)
    s.add(0x2f3337, _quad(*[s.P(c, a, 6.6, h) for a, h in ((-6, 0), (6, 0), (6, 8), (-6, 8))]))
    for body, step, crown, cap in (('w539763800', 'w539763804', 'w539763802', 'w539763801'), ('w539763808', 'w539763807', 'w539763806', 'w539763805')):
        g = clean(p[body], .3); s.lit(g, 20, 71, m, F, roof)
        for h in (30.4, 41.4, 52.4, 63.4): s.band(g, h, h + .9, .14, pale, 10.)
        s.band(g, 70.2, 71.4, .5, base); g = clean(p[step], .3); s.lit(g, 71, 78, m, F, roof); s.band(g, 77.2, 78.4, .4, base)
        g = clean(p[crown], .3); s.box(g, 78, 81, wall, roof); s.band(g, 80.4, 81.4, .3, base); g = clean(p[cap], .3); s.box(g, 81, 84, 0x6a4a42, roof); s.hip(g, 84, 4., roof, .8, .7)
