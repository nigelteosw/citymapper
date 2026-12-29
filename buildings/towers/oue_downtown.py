"""OUE Downtown Tower 1 (the old DBS Tower One), 201 m, 1975, re-clad 2016: a square dark glass tower cut into four stacked boxes by
deep open slots, with dark upright fins running through them, over a long glass shopping gallery.
At night the slots and the top are lit."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam, _edges
from ..kit.tower import CURTAIN, DARK, DEEP_BLUE, FINS, GREY


@tower('w510901696', 302., 201., floors=50, year=2016)
def oue_downtown(s, p):
    frame, pale = 0x454b52, 0x7b848b
    base = clean(s.geom); s.clad(base, -1, 26, 0x767c7e, 5, FINS, GREY); s.slab(base, 26.6, 0x8d8f89, 1.2)
    g = clean(p['w510804030']); s.clad(g, 26, 39, 0x6a747c, 10, CURTAIN, DARK)
    core = clean(g.buffer(-3.5, join_style='mitre'))
    for h0, h1 in ((39, 80), (84, 123), (127, 166), (170, 194)):
        s.clad(g, h0, h1, 0x56636f, round(h1 / 4), CURTAIN, DEEP_BLUE, 0x6d7074); s.slab(g, h0 + .6, frame, 1.2)
        if h1 < 190: s.clad(core, h1, h1 + 4, frame, round((h1 + 4) / 4), CURTAIN, DARK)
    for a, b in _edges(shapely.simplify(g, 2.5)):                                        # the fins, and the open frame on top
        t = b - a; L = np.hypot(*t)
        if L < 12: continue
        o = np.array([t[1], -t[0]]) / L * .35
        for k in range(4):
            q = a + t * (.04 + .92 * k / 3) + o; s.add(frame, _beam((*q, s.z + 39), (*q, s.z + 201), .8))
        for h in (197.5, 201): s.add(pale, _beam((*(a + o), s.z + h), (*(b + o), s.z + h), .6), 14.)
