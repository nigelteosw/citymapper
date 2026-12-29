"""Old Hill Street Police Station."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _parts, _quad, _wall

STONE, BASE, TRIM, ROOF, DARK = 0xf2eadb, 0xb9b8b2, 0xfaf5ea, 0x94a68c, 0x2f3236
WIN = (0xd94b3f, 0xef9c3a, 0xf2cd4a, 0x45a86a, 0x2f8f9d, 0x3f6fc4, 0x7353b8, 0xc44f9a)


@landmark('r6955290', high=30., year=1934, floors=6, solid=-.7)
def hill_street(geom, z):
    """Six-storey grey civic block with a curved corner, a small entrance portico and rows of shuttered windows in bands of rainbow colour."""
    g = shapely.buffer(geom, -.35); c = np.array(g.centroid.coords[0])
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u)
    if u[1] < 0: u = -u
    d = np.array([u[1], -u[0]])
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    part = {k: [] for k in ('wall', 'base', 'trim', 'roof', 'dark', *(f'w{i}' for i in range(8)))}
    H, TOP = 25.4, 25.4

    # main mass and rusticated base
    part['wall'] += _wall(g, z, z + H)
    part['base'] += _wall(shapely.buffer(g, .06, join_style='mitre'), z, z + 5.15)
    for h0, h1, off in ((5.05, 5.42, .13), (8.86, 9.02, .09), (12.7, 12.86, .09), (16.54, 16.7, .09), (20.38, 20.54, .09), (24.35, 25.55, .24)):
        part['trim'] += _wall(shapely.buffer(g, off, join_style='mitre'), z + h0, z + h1)
    part['roof'] += _cap(shapely.buffer(g, .24, join_style='mitre'), z + TOP)

    # rows of rainbow shuttered windows; the straight street front is grouped by bay, the wings run through the spectrum
    rows = ((1.35, 4.0), (6.15, 8.85), (9.85, 12.55), (13.55, 16.25), (17.25, 19.95), (20.95, 23.65))
    for r, (h0, h1) in enumerate(rows):
        for a, b in _edges(g):
            L = np.hypot(*(b - a))
            if L < 4.8: continue
            t = (b - a) / L; n = np.array([t[1], -t[0]])
            nwin = max(1, int((L - 2.2) // 4.45))
            front = float(n @ d) > .42
            for i in range(nwin):
                m = (a + b) / 2 + t * (L - 2.2) * ((i + .5) / nwin - .5) if nwin > 1 else (a + b) / 2
                U = float((m - c) @ u); D = float((m - c) @ d)
                if front:
                    if U < -28: j = 3 + (r + i) % 2
                    elif U < -7: j = 1 + (r + i) % 2
                    elif U < 10: j = (0, 7)[(r + i) % 2] if r < 5 else 0
                    elif U < 32: j = 1 + (r + i) % 2
                    else: j = 3 + (r + i) % 2
                else:
                    j = (r * 2 + int((U + D + 240) / 17)) % 8
                def quad(k, w0, w1, hh0, hh1, off):
                    p = lambda s, hh: (*(m + n * off + t * s), z + hh)
                    part[k].extend(_quad(p(-w0, hh0), p(w0, hh0), p(w0, hh1), p(-w0, hh1)))
                if front:
                    quad('trim', 1.22, 1.22, h0 - .26, h1 + .26, .075)
                    quad(f'w{j}', 1.0, 1.0, h0, h1, .115)
                else:
                    quad(f'w{j}', 1.0, 1.0, h0, h1, .09)
                if front and r == 0:
                    quad('dark', .5, .5, h0 + .2, h0 + 2.0, .13)

    # small classical entrance portico on the straight street front
    loc = (shapely.get_coordinates(g) - c) @ np.c_[u, d]
    vmax = loc[:, 1].max(); front_x = loc[loc[:, 1] > vmax - .8, 0]; xc = float((front_x.min() + front_x.max()) / 2); vf = float(vmax)
    def box(k, x0, x1, v0, v1, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(x0, v1, h0), P(x1, v1, h0), P(x1, v1, h1), P(x0, v1, h1)))
        if 'b' not in skip: part[k].extend(_quad(P(x1, v0, h0), P(x0, v0, h0), P(x0, v0, h1), P(x1, v0, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(x1, v0, h0), P(x1, v0, h1), P(x1, v1, h1), P(x1, v1, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(x0, v1, h0), P(x0, v1, h1), P(x0, v0, h1), P(x0, v0, h0)))
        if 't' not in skip: part[k].extend(_quad(P(x0, v1, h1), P(x1, v1, h1), P(x1, v0, h1), P(x0, v0, h1)))
    box('trim', xc - 6.8, xc + 6.8, vf - .2, vf + 2.9, 0, 1.15)
    box('trim', xc - 6.2, xc + 6.2, vf - .2, vf + 2.5, 10.65, 11.95)
    for sx in (xc - 5.15, xc - 1.72, xc + 1.72, xc + 5.15):
        box('trim', sx - .58, sx + .58, vf + .28, vf + 1.44, 1.15, 1.55)
        part['trim'].extend(_lathe(P(sx, vf + .86, 0)[0], P(sx, vf + .86, 0)[1], [(.52, 0), (.46, .4), (.42, 8.0), (.58, 8.6), (.62, 8.95), (.50, 9.1)], z + 1.55, 8))
        box('trim', sx - .62, sx + .62, vf + .24, vf + 1.48, 10.35, 10.65)
    for s in (-1, 1):
        part['trim'].extend(_beam(P(xc + s * 6.45, vf + 2.45, 11.95), P(xc, vf + 2.45, 14.85), .42))
    part['trim'].extend(_quad(P(xc - 6.5, vf + 2.45, 11.95), P(xc + 6.5, vf + 2.45, 11.95), P(xc, vf + 2.45, 14.85), P(xc, vf + 2.45, 14.85)))
    # entrance behind the columns
    box('dark', xc - 1.45, xc + 1.45, vf - .03, vf + .02, .15, 4.05)

    # rooftop plant room and flagstaff
    box('wall', xc - 4.2, xc + 4.2, 2.0, 12.5, TOP, 27.6)
    box('roof', xc - 4.35, xc + 4.35, 1.85, 12.65, 27.6, 27.85)
    part['dark'].extend(_beam(P(xc, 7.2, 27.85), P(xc, 7.2, 30.0), .16))

    rgb = dict(wall=STONE, base=BASE, trim=TRIM, roof=ROOF, dark=DARK, **{f'w{i}': col for i, col in enumerate(WIN)})
    fine = dict(wall=25., base=20., trim=10., roof=25., dark=8., **{f'w{i}': 4. for i in range(8)})
    return _parts(part, rgb, fine)
