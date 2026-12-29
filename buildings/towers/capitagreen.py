"""CapitaGreen, 242 m, 2014: a glass shaft with a second skin, planted openings part way up, an open glass crown and the red and white petals of the wind scoop.
No night photo seen."""
import math
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam, _cap, _edges, _quad
from ..kit.tower import FINS, TEAL

GLASSY, FRAME, RED, WHITE = 0xc6d6d0, 0xbcc6c6, 0xaf3b36, 0xdcdad4
#: the planted openings: ragged outlines, (share of the face, metres up)
SHAPES = [[(.04, 0), (.44, 0), (.44, 14), (.55, 14), (.55, 27), (.3, 27), (.3, 33), (.04, 33)],
          [(.5, 0), (.96, 0), (.96, 24), (.82, 24), (.82, 31), (.6, 31), (.6, 17), (.5, 17)]]


@tower('w393100853', 45., 242., floors=40, year=2014)
def capitagreen(s, p):
    g = clean(p['w1566865514']); s.clad(g, -1, 218, GLASSY, 40, FINS, TEAL, 0x6b8a5a)
    s.screen(g, 218, 242, FRAME, 4.5, .35, 4)
    nose = clean(p['w1566865513']); s.clad(nose, 20, 30, GLASSY, 6, FINS, TEAL)
    for key in ('w1566865509', 'w1566865510', 'w1566865511', 'w1566865512'): s.box(p[key].buffer(.3, quad_segs=2), -1, 20, FRAME, fine=8.)
    faces = sorted(_edges(g), key=lambda e: -np.hypot(*(e[1] - e[0])))[:4]
    for i, (a, b) in enumerate(faces):                                                  # planted openings: dark, with white columns and green along the sill
        L = np.hypot(*(b - a)); t = (b - a) / L; o = np.array([t[1], -t[0]])
        shape, h0 = SHAPES[i % 2], (58, 126, 84, 150)[i]
        P = lambda u, h, d: (*(a + t * L * u + o * d), s.z + h0 + h)
        s.add(0x39454a, [tuple(P(u, h, .2) for u, h in tri) for tri in _cap(shapely.Polygon(shape), 0) for tri in [[(x, y) for x, y, _ in tri]]])
        for u, top in ((shape[0][0] + .04, 24), (shape[0][0] + .17, 30), (shape[0][0] + .3, 20)): s.add(WHITE, _beam(P(u, 0, .35), P(u, top, .35), .7), 10.)
        for u, h, w, c in ((0, 0, .34, 0x4a7239), (.06, 11, .2, 0x5b8344), (.18, 21, .14, 0x4a7239)):
            s.add(c, _quad(P(shape[0][0] + u, h, .4), P(shape[0][0] + u + w, h, .4), P(shape[0][0] + u + w, h + 3.5, .4), P(shape[0][0] + u, h + 3.5, .4)), 12.)
    c = np.array(g.centroid.coords[0]); s.lathe(c, [(4, 0), (3, 24)], 218, WHITE, 10)
    for k in range(4):                                                                  # four petals flaring out of the stem, red and white in turn
        def P(i, j):
            a = k * math.pi / 2 + (j / 4 - .5) * 1.45 + .4; v = i / 4; r = 3 + 8 * v ** 1.6
            return (c[0] + r * math.cos(a), c[1] + r * math.sin(a), s.z + 241 + v * (20 + 3 * (j / 4)))
        for i in range(4):
            for j in range(4): s.add(RED if k % 2 == 0 else WHITE, _quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)))
