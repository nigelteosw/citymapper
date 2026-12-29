"""Fort Canning: the old barracks (Fort Canning Centre) and the fortified gate and curtain walls."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _cap, _lathe, _parts, _quad, _wall
from ..kit.site import Site

STONE, STONE2, TRIM, TILE, GLASS, DARK = 0xf2eadb, 0xd9d2c4, 0xfaf5ea, 0xb65b3f, 0x3c535b, 0x2f3236
SAND, SAND2 = 0xc8877a, 0xb46f63


def _frame(geom, flip=False):
    g = geom; c = np.array(g.centroid.coords[0])
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u); d = np.array([u[1], -u[0]])
    if flip: u, d = -u, -d
    return g, c, u, d


@landmark('w172368090', high=10.3, year=1926, solid=-.8)
def fort_canning_centre(geom, z):
    """Long white two-storey colonial barracks on the hilltop, with a central pedimented porch and a terracotta hipped roof."""
    s = Site(geom, z, 80., 7); g = s.fit(.32)
    s.box(g, 0, 6.4, STONE, STONE)
    s.box(shapely.buffer(g, .1, join_style='mitre'), 0, .85, STONE2, STONE2, 14.)
    s.add(TRIM, _wall(shapely.buffer(g, .14, join_style='mitre'), z + 6.05, z + 6.55), 10.)
    s.hip(g, 6.4, 2.9, TILE, over=.58, slope=.6, fascia=.4)
    s.windows(g, 1.25, 5.5, 1.15, 2.15, GLASS, 'square', trim=TRIM)
    out = [(rgb, np.array(tr, float), fine) for (rgb, fine), tr in s.part.items() if tr]

    # central porch: six posts, entablature and small pediment on the long front
    g0, c, u, d = _frame(geom)
    loc = (shapely.get_coordinates(g) - c) @ np.c_[u, d]
    # choose the side whose coordinates are shallower as front (long axis could be rotated 180 deg)
    x0, x1 = loc[:, 0].min(), loc[:, 0].max()
    vs = loc[:, 1]
    # front is the side with the middle pavilion projection; take +d if its extreme is nearer the middle values
    if abs(vs.max() - np.median(vs)) < abs(np.min(vs) - np.median(vs)): d, u = -d, -u; c = c
    loc = (shapely.get_coordinates(g) - c) @ np.c_[u, d]; x0, x1 = loc[:, 0].min(), loc[:, 0].max(); v1 = loc[:, 1].max()
    xc = (x0 + x1) / 2
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    part = {k: [] for k in ('wall', 'trim', 'tile', 'dark')}
    def box(k, a0, a1, v0, v1_, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(a0, v1_, h0), P(a1, v1_, h0), P(a1, v1_, h1), P(a0, v1_, h1)))
        if 't' not in skip: part[k].extend(_quad(P(a0, v1_, h1), P(a1, v1_, h1), P(a1, v0, h1), P(a0, v0, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(a1, v0, h0), P(a1, v0, h1), P(a1, v1_, h1), P(a1, v1_, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(a0, v1_, h0), P(a0, v1_, h1), P(a0, v0, h1), P(a0, v0, h0)))
    box('trim', xc - 7.4, xc + 7.4, v1 - .1, v1 + 2.5, 0, .85)
    for a in np.linspace(xc - 6.4, xc + 6.4, 6):
        part['trim'].extend(_lathe(P(a, v1 + 1.9, 0)[0], P(a, v1 + 1.9, 0)[1], [(.42, 0), (.34, .35), (.32, 4.9), (.46, 5.25), (.34, 5.4)], z + .85, 6))
    box('trim', xc - 7.1, xc + 7.1, v1 - .1, v1 + 2.45, 6.25, 7.05)
    pf = v1 + 2.45
    part['trim'].append((P(xc - 7.0, pf, 7.05), P(xc + 7.0, pf, 7.05), P(xc, pf, 9.1)))
    box('dark', xc - 1.3, xc + 1.3, v1 + .02, v1 + .07, .85, 4.4)
    rgb = dict(wall=STONE, base=STONE2, trim=TRIM, tile=TILE, glass=GLASS, dark=DARK)
    fine = dict(wall=25., base=20., trim=8., tile=22., glass=4., dark=6.)
    return out + _parts(part, rgb, fine)


@landmark('w688185418', high=8.2, year=1861, solid=-.4, judged=True)
def fort_canning_gate(geom, z):
    """Weathered pink laterite gatehouse and curtain walls: a tall arched portal, a row of loopholes and low flanking ramparts with bastions."""
    g = geom; c = np.array(g.centroid.coords[0])
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u); d = np.array([u[1], -u[0]])
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    part = {k: [] for k in ('sand', 'sand2', 'stone', 'dark')}
    def box(k, a0, a1, v0, v1, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(a0, v1, h0), P(a1, v1, h0), P(a1, v1, h1), P(a0, v1, h1)))
        if 'b' not in skip: part[k].extend(_quad(P(a1, v0, h0), P(a0, v0, h0), P(a0, v0, h1), P(a1, v0, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(a1, v0, h0), P(a1, v0, h1), P(a1, v1, h1), P(a1, v1, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(a0, v1, h0), P(a0, v1, h1), P(a0, v0, h1), P(a0, v0, h0)))
        if 't' not in skip: part[k].extend(_quad(P(a0, v1, h1), P(a1, v1, h1), P(a1, v0, h1), P(a0, v0, h1)))

    def face_rect(k, v, a0, a1, h0, h1, front=True):
        if front: part[k].extend(_quad(P(a0, v, h0), P(a1, v, h0), P(a1, v, h1), P(a0, v, h1)))
        else: part[k].extend(_quad(P(a1, v, h0), P(a0, v, h0), P(a0, v, h1), P(a1, v, h1)))

    def arch(face_v, front=True):
        cx, h0, hs, r = 0., 0., 3.15, 2.25
        for i in range(8):
            a0, a1 = math.pi * i / 8, math.pi * (i + 1) / 8
            tri = [P(cx, face_v, hs), P(cx + r * math.cos(a0), face_v, hs + r * math.sin(a0)), P(cx + r * math.cos(a1), face_v, hs + r * math.sin(a1))]
            if not front: tri = tri[::-1]
            part['dark'].append(tuple(tri))
        face_rect('dark', face_v, cx - r, cx + r, h0, hs, front)
        t = .34; vv = face_v + (.10 if front else -.10)
        for i in range(8):
            a0, a1 = math.pi * i / 8, math.pi * (i + 1) / 8
            q0 = [P(cx + r * math.cos(a0), vv, hs + r * math.sin(a0)), P(cx + (r + t) * math.cos(a0), vv, hs + (r + t) * math.sin(a0)),
                  P(cx + (r + t) * math.cos(a1), vv, hs + (r + t) * math.sin(a1)), P(cx + r * math.cos(a1), vv, hs + r * math.sin(a1))]
            if not front: q0 = q0[::-1]
            part['stone'].extend(_quad(*q0))
        for a0, a1 in ((cx - r - t, cx - r), (cx + r, cx + r + t)):
            face_rect('stone', vv, a0, a1, h0, hs, front)
        part['stone'].extend(_quad(P(cx - .35, vv, hs + r), P(cx + .35, vv, hs + r), P(cx + .28, vv, hs + r + t + .25), P(cx - .28, vv, hs + r + t + .25)))

    # gatehouse
    box('sand', -7.1, 7.1, -3.2, 3.2, 0, 5.55)
    box('stone', -7.45, 7.45, -3.55, 3.55, 5.35, 5.85)
    box('sand', -7.0, 7.0, -3.0, 3.0, 5.85, 7.05)
    box('stone', -7.3, 7.3, -3.3, 3.3, 7.05, 7.45)
    arch(3.27, True); arch(-3.27, False)
    for v, front in ((3.23, True), (-3.23, False)):
        for a in (-5.8, -4.4, -3.0, 3.0, 4.4, 5.8):
            if front: part['dark'].extend(_quad(P(a - .16, v, 6.15), P(a + .16, v, 6.15), P(a + .16, v, 6.92), P(a - .16, v, 6.92)))
            else: part['dark'].extend(_quad(P(a + .16, v, 6.15), P(a - .16, v, 6.15), P(a - .16, v, 6.92), P(a + .16, v, 6.92)))

    # flanking curtain walls and end bastions
    for s in (-1, 1):
        a0, a1 = sorted((s * 7.05, s * 31.5))
        box('sand', a0, a1, -1.15, 1.15, 0, 4.55)
        box('stone', a0 - .1, a1 + .1, -1.32, 1.32, 4.4, 4.85)
        box('sand2', a0, a1, -1.05, 1.05, 4.85, 5.45)
        for a in np.arange(9.5, 30.5, 4.2):
            aa = s * a
            for v, front in ((1.19, True), (-1.19, False)):
                if front: part['dark'].extend(_quad(P(aa - .17, v, 2.4), P(aa + .17, v, 2.4), P(aa + .17, v, 3.65), P(aa - .17, v, 3.65)))
                else: part['dark'].extend(_quad(P(aa + .17, v, 2.4), P(aa - .17, v, 2.4), P(aa - .17, v, 3.65), P(aa + .17, v, 3.65)))
        b0, b1 = sorted((s * 31.2, s * 35.2))
        box('sand', b0, b1, -2.25, 2.25, 0, 6.0)
        box('stone', b0 - .12, b1 + .12, -2.4, 2.4, 5.8, 6.35)
        box('sand2', b0 + .2, b1 - .2, -2.05, 2.05, 6.35, 7.05)
        box('sand', b0 + .45, b1 - .45, -1.7, 1.7, 7.05, 7.7)

    rgb = dict(sand=SAND, sand2=SAND2, stone=STONE2, dark=DARK)
    return _parts(part, rgb, dict(sand=20., sand2=18., stone=14., dark=6.))
