"""Punggol Joint Temple."""
import numpy as np
from ..catalogue import place_of_worship
from ..kit.site import DARK
from ..kit.temples import roofed

OTILE = 0xc8743a
RED = 0xa8433a


@place_of_worship('w173243165', 36)
def punggol_joint(s):
    F, c, wall = 36., (37144.5, 41576.5), 0xe9dcc0; s.box(s.fit(.4), -1.5, 4.2, 0xe2d6bc, 0xb5604a); s.windows(s.fit(.4), .8, 3.2, 2.2, 1.6, 0x6a4038, 'square')
    for d, dy, h, dr in ((11., -10., 6.6, False), (13.5, 1.5, 8.6, True)): roofed(s, *c, 35, d, F, h, OTILE, wall, 3.8, 1.2, 0xe0a860, RED, dr, False, dy=dy)
    t = roofed(s, *c, 35, 5.5, F, 5.4, OTILE, wall, 2., .9, 0xe0a860, RED, False, False, dy=12.); [t.lathe(t.at(u, 1.1), [(.35, -1.5), (.35, 5.2)], 0, RED, 8, 10.) for u in np.linspace(-.95, .95, 8)]; [t.face(0, 1, u, .2, 3.9, 3.2, DARK, 'square', .1) for u in (-12, -8, 0, 8, 12)]
