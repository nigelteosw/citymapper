"""The Star Vista."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam

WHITE = 0xecebe7


@mall('w104352121', 100., 49., floors=0, year=2012)
def star_vista(s, p):
    """Leaning silver volumes stacked at angles on raking white columns, with green glass between them and a wedge roof that points out at the top."""
    g = {k[-3:]: clean(v, .3) for k, v in p.items()}; silver, glass = 0xd3d8d5, 0x55736d; pod = clean(s.geom, .3); s.lit(grow(clean(g['791'], .5), -.4), 0, 5, 0xcfd3d0, 11); s.slab(pod, 5.8, WHITE, .8, 0xc9c7bd); s.solid.append(g['791']); s.cols(pod, 0, 5, 9., .45, WHITE, 1.4)
    for o in ('789', '790', '788'): s.lit(grow(g[o], -.4), 0, 5, 0xcfd3d0, 11)
    for o in ('786', '787'): s.lit(g[o], 5.8, 15., 0x8fa3a0, 11); [s.band(g[o], h, h + .9, .3, WHITE) for h in (6., 9., 12., 14.6)]
    for o in ('784', '785'): s.tilt(g[o], 5.8, 16, .72, 1.05, silver)
    s.lit(g['783'], 11, 19., 0x8fa3a0, 11); s.band(g['783'], 10.4, 11.6, .8, WHITE)
    hall = g['782']; c = np.array(hall.centroid.coords[0]); q = shapely.get_coordinates(shapely.segmentize(grow(hall, -4).exterior, 13.))
    for i, a in enumerate(q[:-1]): b = a + (c - a) / np.hypot(*(c - a)) * (4. if i % 2 else -1.5); s.add(WHITE, _beam((*b, s.z + 5.5), (*a, s.z + 18.5), 1.5))
    s.lit(grow(clean(shapely.union(hall, g['780'])), -1.6), 17.5, 32, glass, 11); s.tilt(g['780'], 18, 30.5, .82, .97, glass); s.tilt(hall, 17.5, 24.5, .9, 1., silver); s.tilt(hall, 25.6, 31, .97, 1.04, silver)
    s.lit(grow(g['781'], -2.2), 30.5, 40, glass, 11); s.slab(grow(g['781'], .8), 32., WHITE, 1.); s.tilt(g['781'], 33., 40., .97, 1.02, silver, 0xc6cbc8)
    for o, up in (('793', 5.), ('792', 7.)):
        b = g[o].bounds; f = lambda x, y, b=b, up=up: 42. + up * max(0., (x - b[0]) / (b[2] - b[0])) ** 1.6; s.lit(grow(g[o], -2.5), 40, 42.5, glass, 11); s.tilt(g[o], 41.5, 47., .95, 1.03, silver, 0xc6cbc8, f)
