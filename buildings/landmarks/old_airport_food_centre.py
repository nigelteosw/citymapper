"""Old Airport Road Food Centre & Shopping Mall (Blk 51)."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _parts, _quad, _wall

STONE, TRIM, ROOF, DARK, RED, GREEN, BLUE, YELLOW, ORANGE, TEAL = 0xf2eadb, 0xfaf5ea, 0x7c8288, 0x2f3236, 0xd94b3f, 0x45a86a, 0x3f6fc4, 0xf2cd4a, 0xef9c3a, 0x2f8f9d
PAL = (RED, GREEN, BLUE, YELLOW, ORANGE, TEAL)


@landmark('hdb:51/390051', high=8., year=1972, floors=2, solid=-1.0, judged=True)
def old_airport_food_centre(geom, z):
    """Long low 1970s hawker centre: open dark stall arcade below, white band painted with bright geometric triangles above, blue-striped stair and flat grey roof."""
    g = shapely.buffer(geom, -.35); c = np.array(g.centroid.coords[0])
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u); d = np.array([u[1], -u[0]])
    if u[0] < 0: u, d = -u, -d
    def P(a, v, h): return np.array([c[0] + a * u[0] + v * d[0], c[1] + a * u[1] + v * d[1], z + h])
    part = {k: [] for k in ('wall', 'trim', 'roof', 'dark', 'blue', 'red', 'green', 'yellow', 'orange', 'teal', 'stone')}
    def box(k, a0, a1, v0, v1, h0, h1, skip=()):
        if 'f' not in skip: part[k].extend(_quad(P(a0, v1, h0), P(a1, v1, h0), P(a1, v1, h1), P(a0, v1, h1)))
        if 'b' not in skip: part[k].extend(_quad(P(a1, v0, h0), P(a0, v0, h0), P(a0, v0, h1), P(a1, v0, h1)))
        if 'r' not in skip: part[k].extend(_quad(P(a1, v0, h0), P(a1, v0, h1), P(a1, v1, h1), P(a1, v1, h0)))
        if 'l' not in skip: part[k].extend(_quad(P(a0, v1, h0), P(a0, v1, h1), P(a0, v0, h1), P(a0, v0, h0)))
        if 't' not in skip: part[k].extend(_quad(P(a0, v1, h1), P(a1, v1, h1), P(a1, v0, h1), P(a0, v0, h1)))
    # main flat-roofed mass and parapet
    part['wall'] += _wall(g, z, z + 6.25); part['roof'] += _cap(g, z + 6.25)
    part['trim'] += _wall(shapely.buffer(g, .16, join_style='mitre'), z + 5.9, z + 6.55)
    part['roof'] += _cap(shapely.buffer(g, .16, join_style='mitre'), z + 6.55)
    # long facades: open stall arcade below, painted triangle frieze above
    for ei, (a, b) in enumerate(_edges(g)):
        L = np.hypot(*(b - a))
        if L < 7: continue
        t = (b - a) / L; n = np.array([t[1], -t[0]])
        def pt(s, h, off): return (*(a + t * s + n * off), z + h)
        # ground-floor stalls and columns
        part['dark'].extend(_quad(pt(0, .55, .08), pt(L, .55, .08), pt(L, 3.55, .08), pt(0, 3.55, .08)))
        ncol = max(1, int(L // 5.0))
        for i in range(ncol + 1):
            s = min(max(i * L / ncol, .22), L - .22)
            part['trim'].extend(_quad(pt(s - .20, .1, .12), pt(s + .20, .1, .12), pt(s + .20, 3.9, .12), pt(s - .20, 3.9, .12)))
        # geometric sail triangles along the upper band
        nseg = max(1, int(round(L / 3.1)))
        for i in range(nseg):
            s0, s1 = L * i / nseg + .12, L * (i + 1) / nseg - .12
            if s1 - s0 < .8: continue
            col = PAL[(ei * 2 + i) % len(PAL)]
            key = {RED: 'red', GREEN: 'green', BLUE: 'blue', YELLOW: 'yellow', ORANGE: 'orange', TEAL: 'teal'}[col]
            sm = (s0 + s1) / 2
            if i % 2 == 0: part[key].append((pt(s0, 4.05, .13), pt(s1, 4.05, .13), pt(sm, 5.85, .13)))
            else: part[key].append((pt(s0, 5.85, .13), pt(s1, 5.85, .13), pt(sm, 4.05, .13)))
    # external stair and 51 sign on the main frontage
    loc = (shapely.get_coordinates(g) - c) @ np.c_[u, d]; vmax = loc[:, 1].max()
    sx = float(loc[loc[:, 1] > vmax - .5, 0].mean()) if np.any(loc[:, 1] > vmax - .5) else 0.
    sxc = round(sx / 10) * 10 - 12.
    box('trim', sxc - 3.2, sxc + 3.2, vmax - .2, vmax + 3.0, 0, 5.9)
    box('trim', sxc - 3.5, sxc + 3.5, vmax - .2, vmax + 3.3, 5.7, 6.25)
    for i, col in enumerate((BLUE, TRIM, BLUE, TRIM, BLUE)):
        a0 = sxc - 2.8 + i * 1.12
        part['blue' if col == BLUE else 'trim'].extend(_quad(P(a0, vmax + 3.04, .8), P(a0 + 1.12, vmax + 3.04, .8), P(a0 + 2.4, vmax + 3.04, 4.2), P(a0 + 1.3, vmax + 3.04, 4.2)))
    box('yellow', sxc - 9.5, sxc - 4.2, vmax + .15, vmax + .28, 3.8, 5.15)
    box('dark', sxc - 9.3, sxc - 4.4, vmax + .28, vmax + .33, 3.95, 5.0)
    # small roof plant and water tanks
    for a0, v0, w, l, h in ((-48, -6, 8, 12, .8), (28, -10, 10, 14, .9), (48, -13, 6, 6, 1.2)):
        box('roof', a0, a0 + w, v0, v0 + l, 6.55, 6.55 + h)
        part['roof'] += _cap(shapely.Polygon([P(a0, v0, 6.55 + h)[:2], P(a0 + w, v0, 6.55 + h)[:2], P(a0 + w, v0 + l, 6.55 + h)[:2], P(a0, v0 + l, 6.55 + h)[:2]]), z + 6.55 + h)
    rgb = dict(wall=STONE, trim=TRIM, roof=ROOF, dark=DARK, blue=BLUE, red=RED, green=GREEN, yellow=YELLOW, orange=ORANGE, teal=TEAL)
    return _parts(part, rgb, dict(wall=25., trim=10., roof=25., dark=12., blue=8., red=6., green=6., yellow=6., orange=6., teal=6.))
