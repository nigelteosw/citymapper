"""18 Robinson, 180 m, 2019: a faceted silver glass tower held clear of its sloping glass base on a few struts, with a garden of
trees in the gap and a slanting underside.
At night the garden gap glows warm."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import bush, clean
from ..kit.shapes import _beam, _cap, _edges, _quad
from ..kit.tower import CURTAIN, DARK, DASHES, FINS, GREY, SILVER


@tower('w424896147', 300., 180., floors=28, year=2019)
def eighteen_robinson(s, p):
    grey, pale, soffit, leaf = 0x8f969a, 0xb4babd, 0x6c6a66, (0x55703f, 0x66803f)
    low = clean(p['w1566724026']); s.clad(low, -1, 7.5, 0x5d6063, 2, CURTAIN, DARK)
    mid = clean(p['w1566724028']); s.clad(mid, 7.5, 30, 0x6e747a, 6, FINS, DARK); s.slab(mid, 7.9, soffit)
    upper = clean(p['w1566724025']); s.clad(upper, 30, 40, 0x79828a, 8, CURTAIN, GREY)
    core = clean(p['w1566724022']); s.clad(core, 40, 56, soffit, 11, FINS, DARK)
    for q in shapely.get_coordinates(upper.buffer(-6).simplify(3).exterior)[:-1]:
        s.add(leaf[int(s.rng.integers(2))], bush(q[0], q[1], s.z + 40, s.rng.uniform(2.2, 3.4), s.rng.uniform(5, 9), 6))
    body = clean(p['w1566724027'], 1.)
    s.clad(body, 68, 176, pale, 28, DASHES, SILVER)
    # the underside slopes out from the core to the walls
    ring = shapely.get_coordinates(shapely.geometry.polygon.orient(body).exterior)[:-1]; c = np.array(core.centroid.coords[0])
    inner = [c + (q - c) * .55 for q in ring]
    for i in range(len(ring)):
        j = (i + 1) % len(ring); s.add(soffit, _quad((*inner[i], s.z + 56), (*inner[j], s.z + 56), (*ring[j], s.z + 68), (*ring[i], s.z + 68)))
    s.add(soffit, _cap(shapely.Polygon(inner), s.z + 56))
    for q in (inner[0], inner[len(ring) // 2]): s.add(grey, _beam((*(c + (q - c) * 1.3), s.z + 40), (*q, s.z + 57), 2.))
    top = lambda x, y: s.z + 176 + 4 * float(np.clip(((np.array([x, y]) - c) @ s.r + 20) / 40, 0, 1))
    for a, b in zip(ring, np.roll(ring, -1, 0)): s.add(grey, _quad((*a, s.z + 176), (*b, s.z + 176), (*b, top(*b)), (*a, top(*a))))
    # creases: long triangles of darker glass laid on the faces
    for a, b in _edges(shapely.simplify(body, 2.)):
        t = b - a; L = np.hypot(*t)
        if L < 18: continue
        o = np.array([t[1], -t[0]]) / L * .2; P = lambda u, h: (*(a + t * u + o), s.z + h)
        s.add(0x66727c, [(P(0, 68), P(1, 68), P(1, 86))], 30.); s.add(0x98a3aa, [(P(0, 176), P(0, 128), P(.6, 176))], 30.)
