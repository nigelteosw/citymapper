"""Sri Thendayuthapani Temple."""
import math
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam
from ..kit.temples import PASTEL, wing

WHITEST = (0xe6dfd0, 0xd8cdb8, 0xefeae0, 0xcbbfa8, 0xf2eee6, 0xd9c79c)


@place_of_worship('w172748765', 118.)
def thendayuthapani(s):
    F = 118.; w = 0xe6cfc0; g = s.fit(.3); s.box(g, -1.5, 7.4, w, 0xb9ae9c); s.box(shapely.buffer(g, .4, join_style='mitre'), 6.7, 7.4, 0xe6dccb, 0xb9ae9c); s.windows(g, 1.4, 4.4, 1.8, 3.4, 0x6a5a50, 'arch')
    x0, y0, x1, y1 = g.bounds; a = math.radians(F); f = np.array([math.sin(a), math.cos(a)]); r = np.array([-f[1], f[0]])       # white beams over the prayer hall roof
    for u, v in ((f, r), (r, f)):
        for k in np.arange(-36, 37, 4.6):
            q = shapely.intersection(shapely.LineString([s.c + v * k - u * 60, s.c + v * k + u * 60]), g)
            for l in shapely.get_parts(q):
                if l.geom_type == 'LineString' and l.length > 2: m = shapely.get_coordinates(l); s.add(0xe9e4d8, _beam((*m[0], s.z + 7.6), (*m[-1], s.z + 7.6), .5), 8.)
    t = wing(s, 29101.6, 30742.4, 1, 1, F, dy=7.); t.gopuram(0, 0, 10., 6.6, 7., 23., 5, 0x9aa9b4, PASTEL)
    for x, y, ww, h in ((29071.5, 30748, 5.6, 14.), (29082.7, 30754, 5., 13.)): t = wing(s, x, y, 1, 1, F); t.vimana(0, 0, ww, 7.4, h, WHITEST)
