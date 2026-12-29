"""Al-Ansar Mosque."""
import numpy as np
import shapely
from ..catalogue import place_of_worship
from ..kit.shapes import _beam, _edges
from ..kit.site import DARK


@place_of_worship('w295367705', 177, 32.)
def al_ansar(s):
    c = 0xd6d6d0; g = s.fit(3.5); s.lit(g, -1, 14, 0xbfc0bc, 3); f = s.fit(.4); s.box(f, 5, 15.5, c, 0xb9b8b2); r = 1.75
    for a, b in _edges(shapely.simplify(f, .5)):                                   # lattice screen: diamonds of darker openings
        L = np.hypot(*(b - a)); n = int(L // r)
        if n < 2: continue
        t = (b - a) / L; o = np.array([t[1], -t[0]]) * .1
        for i in range(n):
            for j in range(6): m = a + t * L * (i + .5) / n + o; q = lambda u, h: (*(m + t * u), s.z + h); y = 6. + j * 1.65; w = .5; s.add(0x8b9290, [(q(-w, y + .6), q(0, y), q(w, y + .6)), (q(-w, y + .6), q(w, y + .6), q(0, y + 1.2))], 4.)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(shapely.buffer(f, -1).exterior, np.arange(0, f.exterior.length - 8, 7))): s.add(0x9a9c98, _beam((*p, s.z - 1), (*p, s.z + 5.2), .7), 10.)
    s.box(s.square(-.05, .1, 6.4), 14, 27, 0xe2dcbc); s.windows(s.square(-.05, .1, 6.4), 21, 25.6, 1.8, 2, DARK, 'arch'); s.dome(-.05, .1, 2.5, 27, 0x7fb0a8, 'round', H=2.4)
