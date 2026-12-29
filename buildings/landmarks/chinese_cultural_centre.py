"""Singapore Chinese Cultural Centre."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _parts, _quad

RED, RED2, RED3, GLASS_B, TRIM, GLASS, STONE = 0x9b3f32, 0x7a2f27, 0xad5546, 0x6f93aa, 0xfaf5ea, 0x3c535b, 0xd9d2c4


@landmark('w1080516770', high=40.4, year=2017, floors=11, solid=-1.0)
def sccc(geom, z):
    """Red-brown slatted podium with folded recessed corners and a floating blue glass crown."""
    g = shapely.buffer(geom, -.5); c = np.array(g.centroid.coords[0])
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u); d = np.array([u[1], -u[0]])
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    part = {k: [] for k in ('red', 'red2', 'red3', 'glassb', 'glass', 'trim', 'stone')}
    def box(k, a0, a1, v0, v1, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(a0, v1, h0), P(a1, v1, h0), P(a1, v1, h1), P(a0, v1, h1)))
        if 'b' not in skip: part[k].extend(_quad(P(a1, v0, h0), P(a0, v0, h0), P(a0, v0, h1), P(a1, v0, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(a1, v0, h0), P(a1, v0, h1), P(a1, v1, h1), P(a1, v1, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(a0, v1, h0), P(a0, v1, h1), P(a0, v0, h1), P(a0, v0, h0)))
        if 't' not in skip: part[k].extend(_quad(P(a0, v1, h1), P(a1, v1, h1), P(a1, v0, h1), P(a0, v0, h1)))
        if 'u' not in skip: part[k].extend(_quad(P(a0, v0, h0), P(a1, v0, h0), P(a1, v1, h0), P(a0, v1, h0)))
    # recessed glazed base under the red podium
    box('stone', -30.5, 30.5, -22.5, 22.5, 0, 1.2)
    box('glass', -29.2, 29.2, -21.2, 21.2, 1.2, 4.6)
    for a in np.arange(-27, 28, 4.0): box('trim', a - .16, a + .16, 21.2, 21.35, 1.2, 4.6)
    # folded red-brown timber podium, two tiers with an open terrace slot
    box('red', -33.2, 33.2, -24.6, 24.6, 4.4, 12.2)
    box('red2', -31.5, 31.5, -23.1, 22.4, 12.2, 15.2)
    box('red', -32.8, 32.8, -24.2, 24.0, 15.2, 23.0)
    box('red3', -33.4, 33.4, -24.8, 24.8, 22.7, 23.6)
    box('red2', -32.4, 32.4, -23.8, 23.8, 23.6, 24.2)
    # shadowed cut-out notches and slit windows on the red faces
    for s, vv in ((1, 24.65), (-1, -24.65)):
        a0, a1 = sorted((s * 14.5, s * 22.0))
        part['red2'].extend(_quad(P(a0, vv, 8.2), P(a1, vv, 8.2), P(a1, vv, 18.8), P(a0, vv, 18.8))) if s < 0 else part['red2'].extend(_quad(P(a1, vv, 8.2), P(a0, vv, 8.2), P(a0, vv, 18.8), P(a1, vv, 18.8)))
    for vv, s in ((24.65, 1), (-24.65, -1)):
        for a in np.arange(-28, 29, 4.2):
            if abs(a) > 13 and a < 15 and a > -15: continue
            part['red3'].extend(_quad(P(a - .14, vv * 1.0, 5.6), P(a + .14, vv * 1.0, 5.6), P(a + .14, vv * 1.0, 22.3), P(a - .14, vv * 1.0, 22.3)))
    # glazed terrace strip and railing between the two red tiers
    box('glass', -31.4, 31.4, 22.45, 22.55, 12.35, 15.15)
    for a in np.arange(-30, 31, 3.2): box('red3', a - .10, a + .10, 22.5, 22.62, 12.3, 15.2)
    # floating blue glass crown
    box('glassb', -27.8, 27.8, -19.6, 19.6, 24.2, 40.4)
    box('trim', -28.0, 28.0, -19.8, 19.8, 40.15, 40.45)
    # vertical mullion lines on the crown
    for vv, s in ((19.65, 1), (-19.65, -1)):
        for a in np.arange(-26.4, 27.0, 2.8):
            part['trim'].extend(_quad(P(a - .09, vv, 24.3), P(a + .09, vv, 24.3), P(a + .09, vv, 40.15), P(a - .09, vv, 40.15)))
    for aa, s in ((27.85, 1), (-27.85, -1)):
        for v in np.arange(-18.2, 19.0, 2.8):
            part['trim'].extend(_quad(P(aa, v - .09, 24.3), P(aa, v + .09, 24.3), P(aa, v + .09, 40.15), P(aa, v - .09, 40.15)))
    rgb = dict(red=RED, red2=RED2, red3=RED3, glassb=GLASS_B, glass=GLASS, trim=TRIM, stone=STONE)
    return _parts(part, rgb, dict(red=25., red2=22., red3=12., glassb=24., glass=8., trim=10., stone=20.))
