"""nex."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import MASONRY, bush, clean, cut, grow, hanging, oriented, word
from ..kit.shapes import _beam, _quad


def garden(s, poly, h, n, inset=3., big=2.6, keep=None):
    """Bushes on a roof."""
    e = grow(poly, -inset); x0, y0, x1, y1 = e.bounds; shapely.prepare(e)
    for _ in range(n):
        q = (s.rng.uniform(x0, x1), s.rng.uniform(y0, y1))
        if shapely.contains_xy(e, *q) and (keep is None or not shapely.contains_xy(keep, *q)): s.add(0x5f8a45 if s.rng.random() < .7 else 0x74994f, bush(*q, s.z + h, s.rng.uniform(big * .5, big), s.rng.uniform(big * .6, big * 1.4), 6), 16.)


@mall('w174035941', 52., 41., floors=0, year=2010)
def nex(s, p):
    """Grey panels in three shades over teal glass: a box with a sloping shoulder at the south end, ending in a frame hung with creepers, terraces in the middle, a box raised on columns over lime green walls, and a car park at the back."""
    g = clean(s.geom, .3); grey = (0x8d9193, 0x9da1a2, 0x7f8486, 0xb2b5b5); teal, pale = 0x4f8186, 0xb9bcbc; d = np.array([.617, -.787]); n = np.array([.787, .617]); N = np.array([32359., 37043.])
    strip = lambda u0, u1, v0, v1: clean(shapely.intersection(g, oriented(N + d * u0 - n * v0, N + d * u1 - n * v0, N + d * u1 - n * v1, N + d * u0 - n * v1)), .2)
    south, raised = strip(90, 200, -4, 60), strip(-6, 42, -2, 34); west = cut(g, 32200, 36890, 32300, 37030); rest = clean(shapely.difference(g, shapely.union_all([south, west]).buffer(.05)), .3)
    s.lit(grow(rest, -.6), 0, 21, teal, 5, 0xb9bbb6); s.panels(rest, 5.4, 9.6, 3., 2.1, grey, .3, 1., .06, fine=14.); s.band(rest, 14.6, 15.4, .8, pale); s.band(rest, 20.4, 21.6, .8, pale); s.rail(rest, 21.6); garden(s, rest, 21, 40, 5., 2., raised)
    s.lit(grow(west, -.4), 0, 36, 0x8f9496 | MASONRY, 6, 0xb0b3b2); s.box(cut(west, 32232, 36925, 32282, 36995), 35, 41, 0xa3a7a8, 0xb5b8b7)
    for h in np.arange(6, 34, 4.4): s.band(west, h, h + 1.5, .5, 0xc3c6c5, 26.)
    s.panels(west, 5, 36.4, 5., 4.4, grey, .7, 1., .06, lambda m, o: o[1] > .3 or m[0] < 32234, fine=16.)
    s.lit(grow(south, -.5), 0, 32, teal, 5, 0xb0b3b2)                                                     # the south box; the panels climb towards the end
    for a, b, o in s.run(south, 2.4):
        u = ((a + b) / 2 - N) @ d; hi = 33. if u > 112 or o @ n < .5 else 13 + (u - 92)
        for h in np.arange(5, hi, 4.): s.add(int(s.rng.choice(grey)), _quad((*(a + o * .3), s.z + h), (*(b + o * .3), s.z + h), (*(b + o * .3), s.z + min(h + 3.95, hi)), (*(a + o * .3), s.z + min(h + 3.95, hi))), 14.)
    s.band(south, 32.4, 33.6, .5, pale); s.box(grow(south, -9), 32, 38, 0x9da1a2, 0xb5b8b7)
    s.lit(grow(raised, -.6), 22, 34, teal, 5, 0xb0b3b2); s.slab(grow(raised, 1.6), 22.4, 0x74797b, 1.4); s.panels(grow(raised, 1.2), 22, 30, 3., 2.7, grey, .3, 1., .06, fine=14.); s.band(raised, 33.6, 35, 1.4, pale); s.panels(grow(raised, -3), 9.6, 21.4, 2.6, 11.8, (0x9dba2f, 0xb7c94a, 0x7fa32a, 0xc9d46a), 3.4, 1., .05, lambda m, o: o @ n > .6)
    s.cols(raised, 0, 22, 11., .7, 0xa9adae, -.9, lambda m, o: o @ n > .6)
    e = np.array([32455., 36884.]); q = clean(shapely.intersection(g, shapely.Point(e).buffer(19)), .4); f = grow(q, 1.4)                       # the creepers
    for a, b, o in s.run(f, 3., lambda m, o: shapely.distance(shapely.Point(m), g.exterior) < 2.2 and not g.contains(shapely.Point(m))): s.add(0x8c9091, _beam((*a, s.z + 5), (*a, s.z + 35), .35), 12.)
    for h in (35, 27, 19, 11): hanging(s, f, h, 1.6, (5., 9.), lambda m, o: not g.contains(shapely.Point(m)), .3)
    face = max(((a, b, o) for a, b, o in s.run(south, 60., lambda m, o: o @ n < -.6)), key=lambda r: np.hypot(*(r[1] - r[0]))); m = face[1] - (face[1] - face[0]) * .3
    for c, o in ((m, face[2]), (N + d * 21, n)): word(s, 'nex', c, o, 26, 6.5, (0x3b6fb0, 0x57b04a, 0xd6403f), 2.2)
