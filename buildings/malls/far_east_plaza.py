"""Far East Plaza."""
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _quad


@mall('r4131188', 295., 27., floors=0, year=0)
def far_east_plaza(s, p):
    """White tiled shopping block with long dark window slots and a yellow sign. The flats above it are mapped as a building of their own."""
    parts = sorted((clean(q, .3) for q in shapely.get_parts(shapely.buffer(shapely.buffer(s.geom, -4, join_style='mitre'), 4, join_style='mitre')) if q.area > 300), key=lambda q: -q.area); white, slot = 0xdedfdd, 0x4c585e; g = parts[0]
    for q, h in zip(parts, (27, 24)):
        s.lit(grow(q, -.6), 0, 10, 0x5d6a70, h // 4, 0xb5b6b3); s.box(q, 9.4, h, white, 0xb5b6b3); s.panels(q, 9.5, h - .2, 3., 2.2, (0xe2e3e1, 0xd8dad8, 0xe8e9e7), .06, 1., .08); s.cols(q, 0, 9.6, 8., .7, white, .2, n=4); s.slab(grow(q, 1.4), 5.6, 0xcfd1cf, .6)
        for a, b, n in s.run(q, 12.):
            for y in (12.6, 17., 21.4): s.add(slot, _quad((*(a + n * .14), s.z + y), (*(b + n * .14), s.z + y), (*(b + n * .14), s.z + y + 1.4), (*(a + n * .14), s.z + y + 1.4)))
    s.slab(clean(shapely.LineString([(28076, 32176), (28104, 32165)]).buffer(2.4, cap_style='flat'), .01), 13, white, 3.)
    r = [q for q in s.run(g, 3.6, lambda m, n: n @ s.f > .8)]; [s.add(0xe3bb22, _beam((*((a + b) / 2 + n * .3 - (b - a) * .25), s.z + 18.4), (*((a + b) / 2 + n * .3 + (b - a) * .2), s.z + (21 if i % 2 else 18.6)), .9)) for i, (a, b, n) in enumerate(r[2:9])]
