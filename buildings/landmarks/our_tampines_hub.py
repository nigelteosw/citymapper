import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _along, _beam, _cap, _edges, _post, _quad, _solid, _wall


@landmark('w231670457', high=37., floors=7, year=2017, solid=lambda g: shapely.buffer(g, -6.5), judged=True)
def tampines(geom, z):
    c = np.array(geom.centroid.coords[0]); B = lambda x0, y0, x1, y1: shapely.box(c[0] + x0, c[1] + y0, c[0] + x1, c[1] + y1)
    outline = shapely.make_valid(shapely.simplify(shapely.buffer(shapely.buffer(geom, 6, join_style='mitre'), -6, join_style='mitre'), 1.)); fh, top = 5., 30.5
    pit = B(-34, -95, 60, 16); body = shapely.difference(shapely.buffer(outline, -2, join_style='mitre'), pit); inner = shapely.buffer(pit, 1.5, join_style='mitre')
    part = {k: [] for k in ('grey', 'plum', 'pale', 'dark', 'green', 'glass', 'white', 'orange', 'seat', 'deck', 'track', 'pool', 'roof', 'edge', 'soffit', 'etfe')}; rng = np.random.default_rng(3)
    part['glass'] += _wall(shapely.buffer(body, -3.5, join_style='mitre'), z - .5, z + fh); part['soffit'] += _cap(body, z + fh)
    for p in _along(shapely.buffer(outline, -3, join_style='mitre'), 8.5): part['white'] += _post(p, .55, z - .5, z + fh)
    shapely.prepare(inner); inside = inner
    for a, b in _edges(body):
        L = np.hypot(*(b - a)); n = max(1, round(L / 5.5)); d = (b - a) / L; o = np.array([d[1], -d[0]])
        if shapely.contains_xy(inside, *((a + b) / 2)):                          # terraces look onto the pitch
            for f in range(1, 6):
                h = z + f * fh; part['orange'] += _quad((*(a + o * .8), h - .5), (*(b + o * .8), h - .5), (*(b + o * .8), h + 1.1), (*(a + o * .8), h + 1.1)); part['pale'] += _quad((*a, h - .5), (*(a + o * .8), h - .5), (*(b + o * .8), h - .5), (*b, h - .5))
                part['dark'] += _quad((*a, h), (*b, h), (*b, h + fh), (*a, h + fh))
            continue
        for i in range(n):
            p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
            part['green'] += _quad((*p, z + fh), (*q, z + fh), (*q, z + fh + 3.2), (*p, z + fh + 3.2)); lo = z + fh + 3.2
            while lo < z + 25.5:                                                 # tall panels of uneven length, in three greys with slots of window
                hi = min(lo + rng.choice([2.6, 5.2, 7.8]), z + 26); k = rng.choice(['grey', 'plum', 'pale', 'dark'], p=[.36, .3, .2, .14]); j = o * (0 if k == 'dark' else rng.choice([.15, .5]))
                part[k] += _quad((*(p + j), lo), (*(q + j), lo), (*(q + j), hi), (*(p + j), hi)); part['pale'] += _quad((*p, hi), (*(p + j), hi), (*(q + j), hi), (*q, hi)); lo = hi
            part['glass'] += _quad((*p, z + 26), (*q, z + 26), (*q, z + top), (*p, z + top)); part['white'] += _beam((*(p + o * .2), z + 26), (*(p + o * .2), z + top), .22)
    part['deck'] += _cap(body, z + top); part['pale'] += [t for a, b in _edges(body) for t in _quad((*a, z + top), (*b, z + top), (*b, z + top + 1.1), (*a, z + top + 1.1))]
    lane = shapely.difference(shapely.buffer(body, -4, join_style='mitre'), shapely.buffer(body, -9, join_style='mitre')); part['track'] += _cap(lane, z + top + .12)
    pool = B(-98, -3, -76, 48); part['pool'] += _cap(pool, z + top + .5); part['white'] += _solid(shapely.difference(shapely.buffer(pool, 1.2, join_style='mitre'), pool), z + top, z + top + .6)
    for x0, y0, x1, y1 in ((-72, -2, -69, 48), (-72, 52, -52, 55), (-30, -112, 46, -108)): part['green'] += _solid(B(x0, y0, x1, y1), z + top, z + top + 1.3)
    # the sky roof floats over the north and east wings, rising to the street corner, with a barrel vault over the Festive Plaza
    tilt = lambda x, y: z + 35.5 + (x - c[0]) * .018 + (y - c[1]) * .022; vault = B(-46, 34, 46, 66)
    sky = shapely.difference(shapely.intersection(shapely.buffer(outline, 5, join_style='mitre'), shapely.union(B(-66, 17, 130, 130), B(61, -140, 130, 130))), vault)
    part['roof'] += _cap(sky, lambda x, y: tilt(x, y) + 1.); part['soffit'] += _cap(sky, tilt)
    part['edge'] += [t for a, b in _edges(sky) for t in _quad((*a, tilt(*a)), (*b, tilt(*b)), (*b, tilt(*b) + 1.), (*a, tilt(*a) + 1.))]
    for p in _along(shapely.intersection(shapely.buffer(sky, -7, join_style='mitre'), shapely.buffer(body, -1)), 11.): part['white'] += _post(p, .3, z + top, tilt(*p), 6)
    arc = lambda x, k, r=1.: (c[0] + x, c[1] + 50 - 16 * math.cos(k * math.pi / 12), z + 34.5 + 9.5 * r * math.sin(k * math.pi / 12))
    for i in range(16):
        x = -46 + 5.75 * i
        for k in range(12):
            part['etfe'] += _quad(arc(x, k), arc(x + 5.75, k), arc(x + 5.75, k + 1), arc(x, k + 1)); part['white'] += _beam(arc(x, k, 1.03), arc(x, k + 1, 1.03), .5)
            if i == 15: part['white'] += _beam(arc(46, k, 1.03), arc(46, k + 1, 1.03), .5)
    # grandstand of orange seats under a raking roof, west of the pitch
    for k in range(14): x = -33.5 + 1.5 * k; h = z + 15 - k; part['seat'] += _solid(B(x, -90, x + 1.5, 12), z, h)
    R = lambda x: z + 25 + (x + 34) * .12
    for a, b, hi in ((-36, -7, .5), ): part['roof'] += _quad((c[0] + a, c[1] - 92, R(a) + hi), (c[0] + b, c[1] - 92, R(b) + hi), (c[0] + b, c[1] + 14, R(b) + hi), (c[0] + a, c[1] + 14, R(a) + hi))
    for y in range(-90, 16, 13):
        P = lambda x, d=0.: (c[0] + x, c[1] + y, R(x) + d); part['white'] += _beam(P(-34), P(-7), .4) + _beam(P(-34, -3), P(-7, -.4), .35)
        for x in range(-34, -8, 5): part['white'] += _beam(P(x, -3 + (x + 34) * .096), P(x + 2.5), .22) + _beam(P(x + 2.5), P(min(x + 5, -7), -3 + (min(x + 5, -7) + 34) * .096), .22)
    # pitch markings
    x0, y0, x1, y1 = -8, -90, 54, 11; my = (y0 + y1) / 2; mx = (x0 + x1) / 2; ln = [(x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0), (x0, my, x1, my)]
    for y, s in ((y0, 1), (y1, -1)): ln += [(mx - 20, y, mx - 20, y + 16.5 * s), (mx + 20, y, mx + 20, y + 16.5 * s), (mx - 20, y + 16.5 * s, mx + 20, y + 16.5 * s)]
    ln += [(mx + 9.15 * math.cos(k * math.pi / 10), my + 9.15 * math.sin(k * math.pi / 10), mx + 9.15 * math.cos((k + 1) * math.pi / 10), my + 9.15 * math.sin((k + 1) * math.pi / 10)) for k in range(20)]
    part['track'] += _cap(shapely.difference(B(-12, -94, 59, 15), B(-9.5, -91.5, 55.5, 12.5)), z + .3); turf = _cap(B(-9.5, -91.5, 55.5, 12.5), z + .32)
    for a in ln: p, q = np.array(a[:2]) + c, np.array(a[2:]) + c; e = (q - p) / np.hypot(*(q - p)) * .11; o = np.array([-e[1], e[0]]); part['white'] += _quad((*(p - o), z + .42), (*(q - o), z + .42), (*(q + o), z + .42), (*(p + o), z + .42))
    rgb = dict(grey=0x96969d, plum=0x7d7484, pale=0xc6c4c6, dark=0x43464c, green=0x7c9a55, glass=0x4d6470, white=0xeceae4, orange=0xc77b41, seat=0xcf6a33, deck=0xb4b1aa, track=0xb0513f, pool=0x4fb4d0, roof=0xcfd2d1, edge=0x3b3d41, soffit=0xe4e1d9, etfe=0xd6e4e6)
    return [(rgb[k], np.array(v), 8. if k in ('white', 'pale') else 30.) for k, v in part.items() if v] + [(0x5f9a4c, np.array(turf))]
