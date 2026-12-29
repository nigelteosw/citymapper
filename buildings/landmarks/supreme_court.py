"""Supreme Court of Singapore (2005)."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _cap, _lathe, _parts, _quad, _wall

STONE, STONE2, TRIM, GLASS, GLASS_B, STEEL, ROOF, GREEN = 0xf2eadb, 0xd9d2c4, 0xfaf5ea, 0x3c535b, 0x6f93aa, 0x9aa4aa, 0x7c8288, 0x86a862


@landmark('w46594825', high=34., year=2005, floors=5, solid=-1.2, pieces=0., judged=True)
def supreme_court(geom, z):
    """Pale stone-and-glass courts on a louvred podium, with a tall glazed block and the great metal disc of the Court of Appeal floating above."""
    g = shapely.buffer(geom, -1.2); c = np.array(g.centroid.coords[0])
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u); d = np.array([u[1], -u[0]])
    f = np.array([math.sin(math.radians(119.)), math.cos(math.radians(119.))])
    if d @ f < 0: u, d = -u, -d
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    part = {k: [] for k in ('wall', 'base', 'trim', 'roof', 'glass', 'glassb', 'steel', 'green', 'dark')}
    def box(k, x0, x1, v0, v1, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(x0, v1, h0), P(x1, v1, h0), P(x1, v1, h1), P(x0, v1, h1)))
        if 'b' not in skip: part[k].extend(_quad(P(x1, v0, h0), P(x0, v0, h0), P(x0, v0, h1), P(x1, v0, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(x1, v0, h0), P(x1, v0, h1), P(x1, v1, h1), P(x1, v1, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(x0, v1, h0), P(x0, v1, h1), P(x0, v0, h1), P(x0, v0, h0)))
        if 't' not in skip: part[k].extend(_quad(P(x0, v1, h1), P(x1, v1, h1), P(x1, v0, h1), P(x0, v0, h1)))
        if 'u' not in skip: part[k].extend(_quad(P(x0, v0, h0), P(x1, v0, h0), P(x1, v1, h0), P(x0, v1, h0)))
    loc = (shapely.get_coordinates(g) - c) @ np.c_[u, d]; x0, x1 = loc[:, 0].min(), loc[:, 0].max(); v0, v1 = loc[:, 1].min(), loc[:, 1].max()
    xc, vc = (x0 + x1) / 2, (v0 + v1) / 2
    # podium mass, roof and cornice
    part['wall'] += _wall(g, z, z + 13.4); part['roof'] += _cap(g, z + 13.4)
    part['base'] += _wall(shapely.buffer(g, .12, join_style='mitre'), z, z + 1.1)
    part['trim'] += _wall(shapely.buffer(g, .22, join_style='mitre'), z + 12.85, z + 13.75)
    part['roof'] += _cap(shapely.buffer(g, .22, join_style='mitre'), z + 13.75)
    # horizontal glazing bands and vertical stone fins on the podium walls
    for poly in shapely.get_parts(shapely.buffer(g, .03, join_style='mitre')):
        ring = shapely.get_coordinates(poly.exterior)
        if len(ring) > 1 and np.allclose(ring[0], ring[-1]): ring = ring[:-1]
        for a, b in zip(ring, np.roll(ring, -1, 0)):
            L = np.hypot(*(b - a))
            if L < 7: continue
            t = (b - a) / L; n = np.array([t[1], -t[0]])
            for h0, h1 in ((1.3, 3.2), (4.1, 5.9), (7.1, 8.9), (10.1, 11.9)):
                p = lambda s, hh: (*(a + t * s + n * .11), z + hh)
                part['glassb'].extend(_quad(p(0, h0), p(L, h0), p(L, h1), p(0, h1)))
            for s in np.arange(1.8, L - 1.0, 3.6):
                p = lambda hh: (*(a + t * s + n * .18), z + hh)
                part['trim'].extend(_quad(p(0.8), (*(a + t * (s + .28) + n * .18), z + .8), (*(a + t * (s + .28) + n * .18), z + 13.2), p(13.2)))
    # four shallow front pavilions with flat overhanging canopies
    for cx in np.linspace(x0 + 12, x1 - 12, 4):
        box('wall', cx - 6.5, cx + 6.5, v1 - .4, v1 + 1.0, 0.9, 13.1)
        box('trim', cx - 7.1, cx + 7.1, v1 - .5, v1 + 1.7, 13.0, 13.75)
        for h0, h1 in ((2.8, 4.8), (6.0, 8.0), (9.2, 11.2)):
            part['glassb'].extend(_quad(P(cx - 5.6, v1 + 1.04, h0), P(cx + 5.6, v1 + 1.04, h0), P(cx + 5.6, v1 + 1.04, h1), P(cx - 5.6, v1 + 1.04, h1)))
        for s in np.arange(-5.0, 5.1, 1.25):
            part['trim'].extend(_quad(P(cx + s - .12, v1 + 1.10, 2.8), P(cx + s + .12, v1 + 1.10, 2.8), P(cx + s + .12, v1 + 1.10, 11.2), P(cx + s - .12, v1 + 1.10, 11.2)))
    # taller glazed court blocks behind the podium
    for bx0, bx1, bv0, bv1, h in ((xc - 27, xc + 2, vc - 22, vc + 9, 28.2), (xc + 4, xc + 27, vc - 13, vc + 16, 24.8)):
        box('wall', bx0, bx1, bv0, bv1, 13.4, h)
        box('trim', bx0 - .35, bx1 + .35, bv0 - .35, bv1 + .35, h - .35, h + .25)
        for v, face in ((bv1 + .07, 1), (bv0 - .07, -1)):
            for s in np.arange(bx0 + 1.2, bx1 - 1.0, 3.0):
                a0, a1 = s, min(s + 2.2, bx1 - .4)
                if face > 0: part['glassb'].extend(_quad(P(a0, v, 15.2), P(a1, v, 15.2), P(a1, v, h - 1.1), P(a0, v, h - 1.1)))
                else: part['glassb'].extend(_quad(P(a1, v, 15.2), P(a0, v, 15.2), P(a0, v, h - 1.1), P(a1, v, h - 1.1)))
        for a, face in ((bx1 + .07, 1), (bx0 - .07, -1)):
            for s in np.arange(bv0 + 1.2, bv1 - 1.0, 3.0):
                b0, b1 = s, min(s + 2.2, bv1 - .4)
                if face > 0: part['glassb'].extend(_quad(P(a, b0, 15.2), P(a, b1, 15.2), P(a, b1, h - 1.1), P(a, b0, h - 1.1)))
                else: part['glassb'].extend(_quad(P(a, b1, 15.2), P(a, b0, 15.2), P(a, b0, h - 1.1), P(a, b1, h - 1.1)))
    # green roof gardens on the podium corners
    for (gx0, gx1, gv0, gv1) in ((x0 + 3, x0 + 11, v1 - 9, v1 - 3), (x1 - 11, x1 - 3, v0 + 3, v0 + 9), (x0 + 3, x0 + 10, v0 + 3, v0 + 9)):
        part['green'].extend(_quad(P(gx0, gv1, 13.8), P(gx1, gv1, 13.8), P(gx1, gv0, 13.8), P(gx0, gv0, 13.8)))
    # the 67 m Court of Appeal disc on its slender supports
    wx, wy = P(xc + 1, vc + 2, 0)[:2]; dx, dv = xc + 1, vc + 2
    for i in range(8):
        az = 2 * math.pi * i / 8; x, v = dx + 20.5 * math.cos(az), dv + 20.5 * math.sin(az)
        part['trim'].extend(_lathe(P(x, v, 0)[0], P(x, v, 0)[1], [(.42, 0), (.36, 12.6)], z + 13.75, 6))
    part['glassb'].extend(_lathe(wx, wy, [(0, 25.7), (13, 26.0), (24, 26.8), (31, 27.9), (33.5, 28.7)], z, 20))
    part['steel'].extend(_lathe(wx, wy, [(33.5, 28.7), (33.6, 29.1), (33.6, 31.0), (33.0, 31.8), (28, 32.5), (19, 33.1), (9, 33.55), (0, 33.8)], z, 24))
    part['glassb'].extend(_lathe(wx, wy, [(33.67, 29.25), (33.67, 30.35)], z, 24))
    part['trim'].extend(_lathe(wx, wy, [(33.7, 30.35), (33.7, 30.62)], z, 24))
    rgb = dict(wall=STONE, base=STONE2, trim=TRIM, roof=ROOF, glass=GLASS, glassb=GLASS_B, steel=STEEL, green=GREEN, dark=GLASS)
    return _parts(part, rgb, dict(wall=25., base=20., trim=10., roof=25., glass=6., glassb=8., steel=12., green=8., dark=6.))
