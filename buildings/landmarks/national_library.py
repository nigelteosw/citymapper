"""National Library Building (100 Victoria Street)."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _cap, _lathe, _parts, _quad, _wall

STONE, TRIM, GLASS, GLASS_B, RED, ROOF, GREEN = 0xf2eadb, 0xfaf5ea, 0x3c535b, 0x6f93aa, 0x9b3f32, 0x7c8288, 0x86a862


@landmark('w44414539', high=90., year=2005, floors=16, solid=-1.3)
def national_library(geom, z):
    """Two tall pale blocks split by a glazed internal street and crossed by skybridges, wrapped in white sunshade shelves and fins, with red accents, roof gardens and a bubble pod on top."""
    g = shapely.buffer(geom, -.6); c = np.array(g.centroid.coords[0])
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u); d = np.array([u[1], -u[0]])
    f = np.array([math.sin(math.radians(309.)), math.cos(math.radians(309.))])
    if d @ f < 0: u, d = -u, -d
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    loc = (shapely.get_coordinates(g) - c) @ np.c_[u, d]; x0, x1 = loc[:, 0].min(), loc[:, 0].max(); v0, v1 = loc[:, 1].min(), loc[:, 1].max()
    xm = (x0 + x1) / 2; gap = 4.2
    strip = shapely.Polygon([P(xm - gap, v0 - 5, 0)[:2], P(xm + gap, v0 - 5, 0)[:2], P(xm + gap, v1 + 5, 0)[:2], P(xm - gap, v1 + 5, 0)[:2]])
    left = shapely.difference(g, strip); blks = sorted([p for p in shapely.get_parts(left) if p.area > 150], key=lambda p: shapely.centroid(p).x)
    if len(blks) < 2: blks = [shapely.intersection(g, shapely.Polygon([P(x0 - 2, v0 - 2, 0)[:2], P(xm - gap, v0 - 2, 0)[:2], P(xm - gap, v1 + 2, 0)[:2], P(x0 - 2, v1 + 2, 0)[:2]])), shapely.intersection(g, shapely.Polygon([P(xm + gap, v0 - 2, 0)[:2], P(x1 + 2, v0 - 2, 0)[:2], P(x1 + 2, v1 + 2, 0)[:2], P(xm + gap, v1 + 2, 0)[:2]]))]
    part = {k: [] for k in ('wall', 'trim', 'roof', 'glass', 'glassb', 'red', 'green')}
    def box(k, a0, a1, v0_, v1_, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(a0, v1_, h0), P(a1, v1_, h0), P(a1, v1_, h1), P(a0, v1_, h1)))
        if 'b' not in skip: part[k].extend(_quad(P(a1, v0_, h0), P(a0, v0_, h0), P(a0, v0_, h1), P(a1, v0_, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(a1, v0_, h0), P(a1, v0_, h1), P(a1, v1_, h1), P(a1, v1_, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(a0, v1_, h0), P(a0, v1_, h1), P(a0, v0_, h1), P(a0, v0_, h0)))
        if 't' not in skip: part[k].extend(_quad(P(a0, v1_, h1), P(a1, v1_, h1), P(a1, v0_, h1), P(a0, v0_, h1)))
    heights = (84., 78.)
    for bi, p in enumerate(blks[:2]):
        p = shapely.geometry.polygon.orient(p, 1.0); hh = heights[bi]
        part['wall'] += _wall(p, z, z + hh); part['roof'] += _cap(p, z + hh)
        part['trim'] += _wall(shapely.buffer(p, .35, join_style='mitre'), z + hh - .7, z + hh + .35)
        part['roof'] += _cap(shapely.buffer(p, .35, join_style='mitre'), z + hh + .35)
        for ring in [p.exterior, *p.interiors]:
            co = shapely.get_coordinates(ring)
            if len(co) > 1 and np.allclose(co[0], co[-1]): co = co[:-1]
            for a, b in zip(co, np.roll(co, -1, 0)):
                L = np.hypot(*(b - a))
                if L < 4.5: continue
                t = (b - a) / L; n = np.array([t[1], -t[0]])
                # glazed curtain wall with a plinth below and white cap above
                h_bot, h_top = 3.8, hh - 2.0
                for k, off in (('glassb', .07),):
                    p0 = lambda s, h: (*(a + t * s + n * off), z + h)
                    part[k].extend(_quad(p0(0, h_bot), p0(L, h_bot), p0(L, h_top), p0(0, h_top)))
                # ground floor glazing
                gq = lambda ss, h: (*(a + t * ss + n * .06), z + h)
                part['glass'].extend(_quad(gq(0, .5), gq(L, .5), gq(L, 3.3), gq(0, 3.3)))
                # horizontal sunshade shelves at every storey
                for h in np.arange(8.0, hh - 3.0, 4.6):
                    p = lambda ss, off, hh2: (*(a + t * ss + n * off), z + hh2)
                    part['trim'].extend(_quad(p(0, .18, h), p(L, .18, h), p(L, .55, h + .42), p(0, .55, h + .42)))
                    part['trim'].extend(_quad(p(0, .18, h + .42), p(L, .18, h + .42), p(L, .55, h + .42), p(0, .55, h + .42)))
                # red accent panels on the street-facing parts
                if float(n @ d) > .25 and L > 10:
                    for s0, s1 in ((L * .08, L * .22), (L * .70, L * .80)) if L > 25 else ((L * .1, L * .25),):
                        r = lambda ss, h: (*(a + t * ss + n * .15), z + h)
                        part['red'].extend(_quad(r(s0, 3.8), r(s1, 3.8), r(s1, hh - 2.0), r(s0, hh - 2.0)))
        # roof gardens and plant rooms
        for rx0, rx1, rv0, rv1 in ((x0 + 4, x0 + 16, v0 + 5, v0 + 15), (x1 - 18, x1 - 6, v1 - 15, v1 - 5)):
            q_ = [P(rx0, rv1, hh + .4)[:2], P(rx1, rv1, hh + .4)[:2], P(rx1, rv0, hh + .4)[:2], P(rx0, rv0, hh + .4)[:2]]
            part['green'].extend(_quad(*[(p_[0], p_[1], z + hh + .4) for p_ in q_]))
    # skybridges across the internal street
    for vv in np.linspace(v0 + 10, v1 - 10, 6):
        box('trim', xm - gap - .7, xm + gap + .7, vv - 2.2, vv + 2.2, 0, 3.8)
        for h in (14, 27, 40, 53, 66):
            box('glass', xm - gap - .5, xm + gap + .5, vv - 1.7, vv + 1.7, h, h + 2.6)
            box('trim', xm - gap - .8, xm + gap + .8, vv - 2.0, vv + 2.0, h + 2.6, h + 3.1)
    # observation pod on the taller roof
    px, py = P(xm - 22, v0 + 22, 0)[:2]
    part['trim'].extend(_lathe(px, py, [(6.8, 0), (6.8, .7), (5.9, .9)], z + 84.2, 14))
    part['glassb'].extend(_lathe(px, py, [(5.8, 0), (5.8, 1.5), (5.2, 3.0), (4.0, 4.0), (2.3, 4.65), (0, 4.9)], z + 84.8, 14))
    part['trim'].extend(_lathe(px, py, [(5.9, 0), (5.9, .35)], z + 85.6, 14))
    part['trim'].extend(_lathe(px, py, [(4.2, 0), (4.2, .25)], z + 88.6, 14))
    rgb = dict(wall=STONE, trim=TRIM, roof=ROOF, glass=GLASS, glassb=GLASS_B, red=RED, green=GREEN)
    return _parts(part, rgb, dict(wall=25., trim=10., roof=25., glass=8., glassb=8., red=12., green=10.))
