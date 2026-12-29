"""NTUC Centre, One Marina Boulevard, 163 m, 2004: a dark blue-green glass tower with an open white frame round its top, a pale sign fin on the bay face and a
big square opening a third of the way up. At night the sign on the fin lights red and white."""
import numpy as np
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _quad
from ..kit.tower import CURTAIN, TEAL

WALL, WHITE = 0x55737a, 0xd5d9d6


@tower('w172915350', 122., 163., floors=31, year=2004)
def ntuc_centre(s, p):
    g = clean(p['w463857957'], .6); s.clad(g, -1, 149., WALL, 29, CURTAIN, TEAL, 0x8b918d)
    s.clad(clean(grow(g, -4.)), 149., 154., 0x66756f, 30, CURTAIN, TEAL)
    s.screen(clean(grow(g, -.3)), 149., 163., WHITE, 4.5, .5, 2)
    s.clad(clean(p['w463857955']), -1, 30.2, WALL, 6, CURTAIN, TEAL)
    a, b = np.array((30169.3, 29383.3)), np.array((30191.9, 29418.2)); t = (b - a) / np.hypot(*(b - a)); o = np.array((t[1], -t[0]))
    at = lambda u, out, h: (*(a + (b - a) * u + o * out), s.z + h)
    s.add(0x22302c, _quad(at(.27, .4, 45), at(.73, .4, 45), at(.73, .4, 66), at(.27, .4, 66)))     # the sky garden
    for u in (.27, .42, .58, .73): s.add(WHITE, _beam(at(u, .5, 45), at(u, .5, 66), .6), 9.)
    for h in (45, 66): s.add(WHITE, _beam(at(.27, .5, h), at(.73, .5, h), .9))
    s.add(0x9aa6a3, _quad(at(.42, .6, 133), at(.58, .6, 133), at(.58, .6, 163), at(.42, .6, 163)) + _quad(at(.58, .2, 133), at(.42, .2, 133), at(.42, .2, 163), at(.58, .2, 163)))
    for u in (.42, .58): s.add(WHITE, _beam(at(u, .4, 133), at(u, .4, 163), .7))
