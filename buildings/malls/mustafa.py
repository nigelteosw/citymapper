"""Mustafa Centre."""
import numpy as np
from ..catalogue import mall
from ..kit.mall import clean
from ..kit.shapes import _beam, _quad


@mall('w47198841', 225., 21.8, floors=0, year=0)
@mall('w178437069', 225., 21.8, floors=0, year=0)
def mustafa(s, p):
    """Cream walls with rows of arched green windows over dark granite bays, and a green awning along the street."""
    g = clean(s.geom, .2); cream, stone, green = 0xe6dfcc, 0x4a4645, 0x1f6b52; s.box(g, 0, 21, cream, 0xb9b5aa); street = lambda m, n: abs(n @ s.f) > .7
    for a, b, n in s.run(g, 5., street):
        t = (b - a) / np.hypot(*(b - a)); m = (a + b) / 2; f = lambda u, h, o=.2: (*(m + t * u + n * o), s.z + h); w = np.hypot(*(b - a)) / 2
        s.add(0x33434f, _quad(f(-w + .4, 4.8), f(w - .4, 4.8), f(w - .4, 12), f(-w + .4, 12))); s.add(stone, _beam(f(-w, 0, .3), f(-w, 12.4, .3), 1.)); s.add(0x5b6e78, _quad(f(-w + .4, .3), f(w - .4, .3), f(w - .4, 3.6), f(-w + .4, 3.6)))
        for h in (13.6, 17.2): s.add(green, s._opening(lambda u, y: f(u, y), .75, h, h + 2.6, 'arch'), 8.)
        s.add(green, _quad(f(-w, 3.4, 3.), f(w, 3.4, 3.), f(w, 4.8, .2), f(-w, 4.8, .2)) + _quad(f(-w, 2.8, 3.), f(w, 2.8, 3.), f(w, 3.4, 3.), f(-w, 3.4, 3.)), 24.)
    s.band(g, 12.2, 13., .7, stone); s.band(g, 16.4, 16.8, .15, 0xd5cdb8); s.band(g, 20.6, 21.8, .7, cream)
