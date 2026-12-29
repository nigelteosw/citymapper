"""Old City Hall and Former Supreme Court (National Gallery Singapore)."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _parts, _quad, _wall

STONE, STONE2, TRIM, GLASS, DARK = 0xf2eadb, 0xd9d2c4, 0xfaf5ea, 0x3c535b, 0x2f3236
COPPER, RIB, GOLD = 0x83bca5, 0x5e9984, 0xd9b56c


def _frame(geom, front_bearing):
    g = shapely.buffer(geom, -.3); c = np.array(g.centroid.coords[0])
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u); d = np.array([u[1], -u[0]])
    f = np.array([math.sin(math.radians(front_bearing)), math.cos(math.radians(front_bearing))])
    if d @ f < 0: u, d = -u, -d
    return g, c, u, d


@landmark('w46595597', high=25., year=1929, floors=4, solid=-.8, pieces=0.)
def old_city_hall(geom, z):
    """Pale grey neoclassical city hall: rusticated base, a long giant-order colonnade, central pediment and a low parapet."""
    g, c, u, d = _frame(geom, 119.); part = {k: [] for k in ('wall', 'base', 'trim', 'roof', 'glass', 'dark')}
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    def box(k, x0, x1, v0, v1, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(x0, v1, h0), P(x1, v1, h0), P(x1, v1, h1), P(x0, v1, h1)))
        if 't' not in skip: part[k].extend(_quad(P(x0, v1, h1), P(x1, v1, h1), P(x1, v0, h1), P(x0, v0, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(x1, v0, h0), P(x1, v0, h1), P(x1, v1, h1), P(x1, v1, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(x0, v1, h0), P(x0, v1, h1), P(x0, v0, h1), P(x0, v0, h0)))
        if 'b' not in skip: part[k].extend(_quad(P(x1, v0, h0), P(x0, v0, h0), P(x0, v0, h1), P(x1, v0, h1)))
    def column(x, v, h, hh, r=.58, n=8):
        part['trim'].extend(_lathe(P(x, v, 0)[0], P(x, v, 0)[1], [(r, 0), (r * .86, .5), (r * .78, hh - 1.2), (r * 1.14, hh - .55), (r * .92, hh)], z + h, n))
    loc = (shapely.get_coordinates(g) - c) @ np.c_[u, d]; x0, x1 = loc[:, 0].min(), loc[:, 0].max(); v0, v1 = loc[:, 1].min(), loc[:, 1].max()
    # massing
    part['wall'] += _wall(g, z, z + 20.2); part['roof'] += _cap(g, z + 20.2)
    part['base'] += _wall(shapely.buffer(g, .10, join_style='mitre'), z, z + 5.5)
    for h0, h1, off in ((5.35, 5.8, .18), (19.9, 21.1, .28)):
        part['trim'] += _wall(shapely.buffer(g, off, join_style='mitre'), z + h0, z + h1)
    part['roof'] += _cap(shapely.buffer(g, .28, join_style='mitre'), z + 21.1)
    # giant-order front colonnade
    ncol = 13; cols = np.linspace(x0 + 7.5, x1 - 7.5, ncol); cv = v1 + 1.45
    for x in cols:
        box('trim', x - .78, x + .78, cv - .78, cv + .78, 5.3, 6.3)
        column(x, cv, 6.3, 12.1, .62)
        box('trim', x - .72, x + .72, cv - .68, cv + .68, 18.2, 18.75)
    box('trim', x0 - .8, x1 + .8, v1 - .1, cv + 1.35, 18.65, 20.25)
    box('trim', x0 - 1.4, x1 + 1.4, v1 - .1, cv + 1.75, 20.15, 21.15)
    # central pediment
    xc = (x0 + x1) / 2; pw = 12.5; pf = cv + 1.45; pb = 21.15; pa = 25.0
    part['base'].append((P(xc - pw, pf, pb), P(xc + pw, pf, pb), P(xc, pf, pa)))
    for s in (-1, 1): part['trim'].extend(_beam(P(xc + s * pw, pf + .12, pb), P(xc, pf + .12, pa + .15), .48))
    part['trim'].extend(_lathe(P(xc, pf + .28, 0)[0], P(xc, pf + .28, 0)[1], [(1.0, 0), (.95, .35), (.75, .75), (.25, 1.0), (0, 1.08)], z + 22.0, 8))
    # entrance steps
    for i in range(3): box('trim', xc - 12 + i * 2, xc + 12 - i * 2, cv + 1.0, cv + 4.2 - i * 1.1, 0, .5 + i * .45)
    box('dark', xc - 2.4, xc + 2.4, v1 + .02, v1 + .06, .5, 5.6)
    # simple windows on the sides and rear
    for a, b in _edges(g):
        L = np.hypot(*(b - a)); t = (b - a) / L; nrm = np.array([t[1], -t[0]])
        if nrm @ d > .3 or L < 10: continue
        nwin = max(1, int((L - 3) // 5.2))
        for i in range(nwin):
            m = (a + b) / 2 + t * (L - 3) * ((i + .5) / nwin - .5)
            for h0, h1 in ((7.6, 11.4), (13.4, 16.8)):
                for k, w, off, col in (('trim', 1.25, .09, None), ('glass', 1.0, .13, GLASS)):
                    p = lambda s, hh: (*(m + nrm * off + t * s * w), z + hh)
                    part['trim' if k == 'trim' else 'glass'].extend(_quad(p(-1, h0), p(1, h0), p(1, h1), p(-1, h1)))
    rgb = dict(wall=STONE, base=STONE2, trim=TRIM, roof=0x7c8288, glass=GLASS, dark=DARK)
    return _parts(part, rgb, dict(trim=8., glass=5., dark=6.))


@landmark('w170960936', high=47., year=1939, floors=4, solid=-.8, pieces=0., judged=True)
def former_supreme_court(geom, z):
    """Grey stone courthouse with a giant colonnade and central pediment, crowned by a ribbed green copper dome and lantern."""
    g, c, u, d = _frame(geom, 119.); part = {k: [] for k in ('wall', 'base', 'trim', 'roof', 'glass', 'dark', 'copper', 'rib', 'gold')}
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    def box(k, x0, x1, v0, v1, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(x0, v1, h0), P(x1, v1, h0), P(x1, v1, h1), P(x0, v1, h1)))
        if 't' not in skip: part[k].extend(_quad(P(x0, v1, h1), P(x1, v1, h1), P(x1, v0, h1), P(x0, v0, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(x1, v0, h0), P(x1, v0, h1), P(x1, v1, h1), P(x1, v1, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(x0, v1, h0), P(x0, v1, h1), P(x0, v0, h1), P(x0, v0, h0)))
        if 'b' not in skip: part[k].extend(_quad(P(x1, v0, h0), P(x0, v0, h0), P(x0, v0, h1), P(x1, v0, h1)))
    def column(x, v, h, hh, r=.62, n=8):
        part['trim'].extend(_lathe(P(x, v, 0)[0], P(x, v, 0)[1], [(r, 0), (r * .86, .5), (r * .78, hh - 1.3), (r * 1.15, hh - .6), (r * .92, hh)], z + h, n))
    loc = (shapely.get_coordinates(g) - c) @ np.c_[u, d]; x0, x1 = loc[:, 0].min(), loc[:, 0].max(); v0, v1 = loc[:, 1].min(), loc[:, 1].max()
    part['wall'] += _wall(g, z, z + 20.8); part['roof'] += _cap(g, z + 20.8)
    part['base'] += _wall(shapely.buffer(g, .12, join_style='mitre'), z, z + 5.8)
    for h0, h1, off in ((5.65, 6.1, .2), (20.45, 21.7, .3)):
        part['trim'] += _wall(shapely.buffer(g, off, join_style='mitre'), z + h0, z + h1)
    part['roof'] += _cap(shapely.buffer(g, .3, join_style='mitre'), z + 21.7)
    # colonnade and pediment
    ncol = 10; cols = np.linspace(x0 + 6.5, x1 - 6.5, ncol); cv = v1 + 1.5
    for x in cols:
        box('trim', x - .8, x + .8, cv - .8, cv + .8, 5.5, 6.5)
        column(x, cv, 6.5, 12.2, .66)
        box('trim', x - .75, x + .75, cv - .7, cv + .7, 18.7, 19.25)
    box('trim', x0 - .7, x1 + .7, v1 - .1, cv + 1.45, 18.75, 20.75)
    box('trim', x0 - 1.3, x1 + 1.3, v1 - .1, cv + 1.85, 20.65, 21.75)
    xc = (x0 + x1) / 2; pw = 11.0; pf = cv + 1.55; pb = 21.75; pa = 25.0
    part['base'].append((P(xc - pw, pf, pb), P(xc + pw, pf, pb), P(xc, pf, pa)))
    for s in (-1, 1): part['trim'].extend(_beam(P(xc + s * pw, pf + .12, pb), P(xc, pf + .12, pa + .15), .46))
    # entrance steps and door
    for i in range(3): box('trim', xc - 11 + i * 1.8, xc + 11 - i * 1.8, cv + 1.1, cv + 4.4 - i * 1.15, 0, .52 + i * .47)
    box('dark', xc - 2.1, xc + 2.1, v1 + .02, v1 + .06, .5, 5.8)
    # windows on the sides and rear
    for a, b in _edges(g):
        L = np.hypot(*(b - a)); t = (b - a) / L; nrm = np.array([t[1], -t[0]])
        if nrm @ d > .3 or L < 10: continue
        nwin = max(1, int((L - 3) // 5.0))
        for i in range(nwin):
            m = (a + b) / 2 + t * (L - 3) * ((i + .5) / nwin - .5)
            for h0, h1 in ((7.8, 11.7), (13.7, 17.2)):
                for col, w, off, k in ((TRIM, 1.25, .09, 'trim'), (GLASS, 1.0, .13, 'glass')):
                    p = lambda s, hh: (*(m + nrm * off + t * s * w), z + hh)
                    part[k].extend(_quad(p(-1, h0), p(1, h0), p(1, h1), p(-1, h1)))
    # central dome: stone rotunda, green copper dome, lantern and finial
    wx, wy = P(xc, (v0 + v1) / 2 + 1.0, 0)[:2]
    box('wall', xc - 10.2, xc + 10.2, (v0 + v1) / 2 - 9.2, (v0 + v1) / 2 + 11.2, 21.7, 24.2)
    part['trim'].extend(_lathe(wx, wy, [(10.2, 0), (10.2, .45)], z + 23.9, 16))
    part['wall'].extend(_lathe(wx, wy, [(9.8, 0), (9.8, 5.3)], z + 24.2, 16))
    # engaged columns round the drum
    for i in range(12):
        az = 2 * math.pi * (i + .5) / 12; x, v = xc + 10.0 * math.cos(az), (v0 + v1) / 2 + 1.0 + 10.0 * math.sin(az)
        part['trim'].extend(_lathe(P(x, v, 0)[0], P(x, v, 0)[1], [(.48, 0), (.42, .5), (.4, 4.3), (.54, 4.8)], z + 24.4, 6))
    part['trim'].extend(_lathe(wx, wy, [(10.65, 0), (10.75, .35), (10.45, .85), (10.05, 1.0)], z + 29.4, 16))
    dome = [(9.85, 0), (9.75, 2.1), (9.25, 4.7), (8.1, 7.15), (6.35, 9.2), (4.1, 10.65), (2.0, 11.45), (.72, 11.75), (0., 11.9)]
    part['copper'].extend(_lathe(wx, wy, dome, z + 30.35, 16))
    def at(r, hh, az): return np.array([wx + r * math.cos(az), wy + r * math.sin(az), z + 30.35 + hh])
    for i in range(8):
        az = 2 * math.pi * i / 8; pts = [at(r + .04, hh, az) for r, hh in dome[1:-2]]
        for a, b in zip(pts[:-1], pts[1:]): part['rib'].extend(_beam(a, b, .12))
    part['trim'].extend(_lathe(wx, wy, [(1.9, 0), (1.9, .35), (1.35, .45), (1.25, 2.2), (1.55, 2.35), (1.5, 2.6), (0, 2.6)], z + 42.0, 8))
    for i in range(4):
        az = i * math.pi / 2; x, v = xc + 1.28 * math.cos(az), (v0 + v1) / 2 + 1.0 + 1.28 * math.sin(az)
        rect = lambda a0, a1, h0, h1: part['dark'].extend(_quad(P(x - .28, v - .28, h0), P(x + .28, v - .28, h0), P(x + .28, v + .28, h1), P(x - .28, v + .28, h1)))
        rect(0, 0, 43.0, 44.2)
    part['copper'].extend(_lathe(wx, wy, [(1.65, 0), (1.5, .35), (1.0, .85), (.55, 1.35), (.18, 1.85), (0, 2.05)], z + 44.55, 8))
    part['gold'].extend(_lathe(wx, wy, [(.08, 0), (.18, .2), (.11, .42), (0, .62)], z + 46.5, 6))
    rgb = dict(wall=STONE, base=STONE2, trim=TRIM, roof=0x7c8288, glass=GLASS, dark=DARK, copper=COPPER, rib=RIB, gold=GOLD)
    return _parts(part, rgb, dict(trim=8., glass=5., dark=6., copper=10., rib=8., gold=4.))
