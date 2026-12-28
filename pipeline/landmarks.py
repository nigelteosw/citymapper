"""Shapes no footprint extrusion can express, modelled from reference photos on their surveyed positions.

Singapore Flyer: 165 m, 150 m wheel, 28 capsules, two support columns each side of the hub.
ArtScience Museum: ten petals rising from a narrow base, tallest (60 m) to the north-west.
Supertrees: 25-50 m, slender planted trunk opening into a flared canopy of steel branches.
Singapore Indoor Stadium: Kenzo Tange's tent of a roof, four metal sheets sagging from one peak to low eaves, open at the corners.
Our Tampines Hub: a seven-storey block of patchwork panels round an open football pitch, under a thin overhanging roof.
Bridges: The Helix, Henderson Waves, Alexandra Arch, Tanjong Rhu, Cavenagh and Anderson, built along their mapped centre lines.
"""
import math
import mapbox_earcut as earcut
import numpy as np
import shapely
import shapely.affinity

FLYER = 'w230082125'
ARTSCI = 'w261191086'
STADIUM = 'w530727666'
TAMPINES = 'w231670457'
OWNED = {FLYER, ARTSCI, STADIUM, TAMPINES}
TREES = {}
#: storeys and year opened, for the card. Structures without floors carry none.
FACTS = {STADIUM: (0, 1989), TAMPINES: (7, 2017), FLYER: (0, 2008), ARTSCI: (0, 2011)}


def _lathe(cx, cy, prof, z0, n=20):
    a = np.arange(n + 1) * 2 * math.pi / n; out = []
    for (r0, h0), (r1, h1) in zip(prof[:-1], prof[1:]):
        for i in range(n):
            p = lambda r, h, k: (cx + r * math.cos(a[k]), cy + r * math.sin(a[k]), z0 + h)
            A, B, C, D = p(r0, h0, i), p(r0, h0, i + 1), p(r1, h1, i + 1), p(r1, h1, i)
            if r0 > 0: out.append((A, B, C))
            if r1 > 0: out.append((A, C, D))
    return out


def _beam(p, q, w):
    """Square-section bar from p to q."""
    p, q = np.array(p, float), np.array(q, float); d = q - p
    if np.linalg.norm(d) < 1e-6: return []
    d /= np.linalg.norm(d)
    u = np.cross(d, [0, 0, 1.] if abs(d[2]) < .9 else [1., 0, 0]); u /= np.linalg.norm(u); v = np.cross(d, u)
    c = [(u + v) * w / 2, (v - u) * w / 2, (-u - v) * w / 2, (u - v) * w / 2]; out = []
    for i in range(4):
        a, b = c[i], c[(i + 1) % 4]; out += [(p + a, p + b, q + b), (p + a, q + b, q + a)]
    return out


def flyer(geom, z):
    box = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]
    e = max((box[1] - box[0], box[2] - box[1]), key=lambda v: np.hypot(*v)); e = e / np.hypot(*e); s = np.array([-e[1], e[0]])
    c = box.mean(0); R, hub = 75., 90.
    P = lambda r, t, o=0.: np.r_[c + e * r * math.cos(t) + s * o, z + hub + r * math.sin(t)]
    rim, cap, N = [], [], 56
    for i in range(N):
        a, b = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N
        for o in (-1.6, 1.6): rim += _beam(P(R - 2, a, o), P(R - 2, b, o), .9)
        rim += _beam(P(R - 2, a, -1.6), P(R - 2, a, 1.6), .5)
        if i % 2 == 0:
            rim += _beam(P(1.5, a), P(R - 2, a), .22)
            q = P(R + 1.5, a); cap += _beam(q - np.r_[s * 3.5, 0], q + np.r_[s * 3.5, 0], 4.)
    rim += _beam(P(0, 0, -9), P(0, 0, 9), 4.)
    for o in (-1, 1):
        for k in (-1, 1): rim += _beam(P(0, 0, 8. * o), np.r_[c + e * 11 * k + s * 15 * o, z], 2.6)
    return [(0xe9ebec, np.array(rim)), (0x5b6a75, np.array(cap))]


def lotus(geom, z):
    c = np.array(geom.centroid.coords[0]); out, K, N = [], 8, 10
    for i in range(N):
        az = 2 * math.pi * (i + .5) / N; d = np.array([math.sin(az), math.cos(az)]); s = np.array([d[1], -d[0]])
        k = .5 + .5 * math.cos(az - math.radians(315)); H, R = 27 + 33 * k ** 1.3, 40 - 5 * k
        ring = []
        for j in range(K + 1):
            t = j / K; r = 5 + (R - 5) * math.sin(t * math.pi / 2); hh = 6 + (H - 6) * (1 - math.cos(t * math.pi / 2)) ** .9
            w = min(2 * math.pi * r / N * .97, 15 - 3 * t) / 2; th = 1.5 + 7 * t * (1 - .35 * t)
            o = c + d * r; n = c + d * max(r - th, 1.)
            ring.append([np.r_[o - s * w, z + hh], np.r_[o + s * w, z + hh], np.r_[n + s * w * .8, z + hh + 1.2 * t], np.r_[n - s * w * .8, z + hh + 1.2 * t]])
        for a, b in zip(ring[:-1], ring[1:]):
            for q in range(4): e = (q + 1) % 4; out += [(a[q], a[e], b[e]), (a[q], b[e], b[q])]
        t = ring[-1]; out += [(t[0], t[1], t[2]), (t[0], t[2], t[3])]
    stem = _lathe(c[0], c[1], [(9, 0), (7, 4), (9, 10), (0, 11)], z)
    return [(0xe8e5df, np.array(out)), (0x6f7f88, np.array(stem))]


def supertree(cx, cy, R, H, z):
    t = max(1.3, H * .055)
    trunk = _lathe(cx, cy, [(t * 1.5, 0), (t, H * .12), (t * .9, H * .55), (t * 1.2, H * .74)], z, 14)
    bowl = _lathe(cx, cy, [(t * 1.2, H * .74), (R * .3, H * .84), (R * .5, H * .9), (0, H * .89)], z, 16)
    rods = []; N = 28 if R > 9 else 20; P = lambda r, h, a: (cx + r * math.cos(a), cy + r * math.sin(a), z + h)
    prof = [(t * 1.25, H * .5), (t * 1.6, H * .72), (R * .42, H * .87), (R * .74, H * .955), (R, H)]
    for i in range(N):
        a = 2 * math.pi * i / N; fork = math.pi / N
        for (r0, h0), (r1, h1) in zip(prof[:-1], prof[1:]):
            if r1 == R:                                                    # branches fork at the rim
                for e in (-.5, .5): rods += _beam(P(r0, h0, a), P(r1, h1, a + e * fork), .16)
            else: rods += _beam(P(r0, h0, a), P(r1, h1, a), .2)
        for r, h in prof[2:]: rods += _beam(P(r, h, a), P(r, h, a + 2 * math.pi / N), .16)
    return [(0x5f7043, np.array(trunk)), (0x7a5566, np.array(bowl)), (0xa06f86, np.array(rods), 6.)]


# --- helpers for the models below: everything is a list of triangles
def _quad(a, b, c, d): return [(a, b, c), (a, c, d)]


def _cap(poly, z):
    """Flat lid. z is a height or a function of x, y."""
    out = []
    for p in shapely.get_parts(poly):
        if p.geom_type != 'Polygon' or p.area < .01: continue
        rings = [shapely.get_coordinates(r)[:-1] for r in (p.exterior, *p.interiors)]; v = np.concatenate(rings)
        f = earcut.triangulate_float64(v, np.cumsum([len(r) for r in rings]).astype('u4')).reshape(-1, 3)
        h = (lambda q: z(*q)) if callable(z) else lambda q: z
        out += [tuple((*v[i], h(v[i])) for i in t) for t in f]
    return out


def _edges(poly):
    """Boundary segments with solid ground on the left."""
    for p in shapely.get_parts(poly):
        if p.geom_type != 'Polygon': continue
        p = shapely.geometry.polygon.orient(p)
        for r in (p.exterior, *p.interiors):
            c = shapely.get_coordinates(r)
            for a, b in zip(c[:-1], c[1:]):
                if np.hypot(*(b - a)) > .05: yield a, b


def _wall(poly, z0, z1): return [t for a, b in _edges(poly) for t in _quad((*a, z0), (*b, z0), (*b, z1), (*a, z1))]
def _solid(poly, z0, z1): return _wall(poly, z0, z1) + _cap(poly, z1)
def _along(poly, step):
    """Points every step metres round a boundary."""
    for p in shapely.get_parts(poly): yield from shapely.get_coordinates(shapely.line_interpolate_point(p.exterior, np.arange(0, p.exterior.length, step)))
def _post(p, r, z0, z1, n=8): return _lathe(p[0], p[1], [(r, 0), (r, z1 - z0)], z0, n)


def stadium(geom, z):
    """The corners of the hall point roughly along the compass; each is cut open where a stair comes up."""
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(geom))[:4]; c = q.mean(0); q = c + (q - c) * 1.03
    if shapely.Polygon(q).exterior.is_ccw is False: q = q[::-1]
    eave, peak, N, K = 9.5, 45.5, 20, 14
    def rim(side, u):
        """Edge of the roof. Close to a corner it draws back, leaving an open notch between two upturned points."""
        a, b = q[side], q[(side + 1) % 4]; e = .062
        return a + (b - a) * (e + (1 - 2 * e) * u)
    def height(t, u):
        """t runs from the peak (0) to the eaves (1). Steep at the top, nearly flat at the rim, with the middle of each side sagging lowest."""
        hang = (1 - t) ** 1.75; lift = (2 * u - 1) ** 2
        return eave + (peak - eave) * hang + 3.6 * lift * t ** 1.5 - 1.6 * (1 - lift) * math.sin(t * math.pi) + 2.2 * max(abs(2 * u - 1) - .86, 0) / .14 * t ** 6
    sheet, under, ridge = [], [], []
    P = lambda s, t, u, d=0.: (*(c + (rim(s, u) - c) * t), z + height(t, u) - d)
    for s in range(4):
        for i in range(N):
            u0, u1 = i / N, (i + 1) / N
            for k in range(K):
                t0, t1 = (k / K) ** 1.3 + .008, ((k + 1) / K) ** 1.3 + .008 * (k < K - 1)
                sheet += _quad(P(s, t0, u0), P(s, t1, u0), P(s, t1, u1), P(s, t0, u1))
            ridge += _quad(P(s, 1, u0, 1.3), P(s, 1, u1, 1.3), P(s, 1, u1), P(s, 1, u0)); under += _quad(P(s, 1, u0, 1.3), P(s, .82, u0, 2.2), P(s, .82, u1, 2.2), P(s, 1, u1, 1.3))
        # paired ridges run down either side of each corner, with a recessed valley of glass between them
        n = (s + 1) % 4; ts = np.linspace(.02, 1, 15)
        for t0, t1 in zip(ts[:-1], ts[1:]):
            for a, u in ((s, 1.), (n, 0.)): ridge += _beam((*P(a, t0, u)[:2], P(a, t0, u)[2] + .35), (*P(a, t1, u)[:2], P(a, t1, u)[2] + .35), .9)
            if t1 < .84: under += _quad(P(s, t0, 1, 1.4), P(s, t1, 1, 1.4), P(n, t1, 0, 1.4), P(n, t0, 0, 1.4))
    ridge += _lathe(*c, [(2.6, 0), (2.1, 1.6), (.5, 2.6), (.18, 3.), (.18, 8), (0, 8.2)], z + peak - .6, 8)
    hall = shapely.Polygon(c + (q - c) * .84); foot = shapely.Polygon(c + (q - c) * 1.04); wall, glass, cols = [], [], []
    base = _solid(foot, z - 1, z + 1.4)
    for a, b in _edges(hall):
        n = 14
        for i in range(n):
            u0, u1 = i / n, (i + 1) / n; p0, p1 = a + (b - a) * u0, a + (b - a) * u1; m = max(abs(u0 + u1 - 1) - .74, 0)
            top = z + height(.84, (u0 + u1) / 2) - .8
            glass += _quad((*p0, z + 1.4), (*p1, z + 1.4), (*p1, z + 5.6), (*p0, z + 5.6)); wall += _quad((*p0, z + 5.6), (*p1, z + 5.6), (*p1, top + 1), (*p0, top + 1))
            d = p1 - p0; o = np.array([d[1], -d[0]]) / np.hypot(*d); cols += _beam((*(p0 + o * .5), z + 1), (*(p0 + o * 4.2), top - .6), .9)      # raking buttresses carry the eaves
    for s in range(4):        # stair and gateway at every corner
        d = q[s] - c; L = np.hypot(*d); d = d / L; n = np.array([-d[1], d[0]]); at = c + d * L * .93
        for k in range(7): o = at + d * (1.1 * k); base += _solid(shapely.Polygon([o - n * 7, o + d * 1.2 - n * 7, o + d * 1.2 + n * 7, o + n * 7]), z - 1, z + 2.9 - .4 * k)
        for e in (-1, 1): wall += _solid(shapely.Polygon([c + d * L * .8 + n * e * 7.2, at + d * 7 + n * e * 7.2, at + d * 7 + n * e * 8.2, c + d * L * .8 + n * e * 8.2]), z - 1, z + 7.5)
    return [(0xc9cdcb, np.array(sheet)), (0xe6e8e4, np.array(ridge)), (0x8d9190, np.array(under)), (0xd9d2c2, np.array(wall)), (0x3f4c54, np.array(glass)), (0xe3ddcf, np.array(cols), 8.), (0xb9b2a5, np.array(base))]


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


# --- bridges. Each takes its mapped centre line as points (x, y, deck height) and returns (rgb, triangles, detail size)
def _path(p, step):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]; s = np.linspace(0, d[-1], max(2, round(d[-1] / step) + 1)); q = np.c_[[np.interp(s, d, p[:, k]) for k in range(3)]].T
    t = np.gradient(q[:, :2], axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; return s, q, t, np.c_[-t[:, 1], t[:, 0]]
def _up(p, n, o, h): return np.r_[p[:2] + n * o, p[2] + h]
def _chain(pts, w): return [t for a, b in zip(pts[:-1], pts[1:]) for t in _beam(a, b, w)]


def helix(p, w, T):
    """Two counter-turning helices of stainless steel round the walkway, five viewing pods over the bay, splayed legs."""
    s, q, t, n = _path(p, 1.7); tube, glass, pod, leg = [], [], [], []
    at = lambda i, a, r: _up(q[i], n[i], r * math.cos(a), 2.7 + r * math.sin(a))
    for r, turn, k, th in ((5.4, 1, 3, .3), (4.6, -1, 3, .24)):
        for j in range(k): tube += _chain([at(i, turn * s[i] * 2 * math.pi / 34 + j * 2 * math.pi / k, r) for i in range(len(s))], th)
    for i in range(0, len(s), 2): tube += _chain([at(i, a, 5.) for a in np.linspace(0, 2 * math.pi, 13)], .1)
    for i in range(1, len(s) - 2, 2):                                             # shade panels overhead
        for a in (.32, .46): glass += _quad(at(i, a * math.pi, 4.7), at(i + 1, a * math.pi, 4.7), at(i + 1, (a + .12) * math.pi, 4.7), at(i, (a + .12) * math.pi, 4.7))
    for f in (.2, .38, .56, .74):
        i = int(f * len(s)); o = q[i, :2] + n[i] * (9. if n[i][0] > 0 else -9.); g = shapely.affinity.rotate(shapely.affinity.scale(shapely.Point(o).buffer(1, quad_segs=6), 6.5, 8.5), math.degrees(math.atan2(*n[i][::-1])))
        z = q[i, 2]; pod += _solid(g, z - .7, z); tube += _wall(shapely.difference(g, shapely.buffer(g, -.12)), z, z + 1.1)
        for e in (-1, 1):
            for k in (-1, 1): foot = (*(q[i, :2]), -3.); leg += _beam(foot, _up(np.r_[q[i, :2] + t[i] * 5 * k, z], n[i], 3.6 * e, -.6), .8)
        leg += _post(q[i, :2], 2.6, -4., .6, 12)
    return [(0xc3c9cd, np.array(tube), 3.), (0x9fb3b8, np.array(glass), 3.), (0x8b7e70, np.array(pod), 12.), (0xaeb4b8, np.array(leg), 12.)]


def waves(p, w, T):
    """Seven steel ribs' worth of timber waves rising in turn on either side of the walk, on tapered steel legs."""
    s, q, t, n = _path(p, 2.); wood, rib, leg = [], [], []; L = s[-1]; W = 4.2; m = 7
    crest = lambda i: math.sin(s[i] / L * m * math.pi)
    def shell(i, k):
        """Cross-section k in 0..5: from the deck edge out and over, high where this side has its crest."""
        side = 1 if crest(i) >= 0 else -1; a = abs(crest(i)) ** .8; an = -.35 + k / 5 * 2.1 * a; r = 2.3 + 2.3 * a
        return _up(q[i], n[i], side * (W - 1 + r * math.cos(an) * .9 + .3), r * math.sin(an) + .4 * a)
    for i in range(len(s) - 1):
        if crest(i) * crest(i + 1) < 0: continue
        for k in range(5): wood += _quad(shell(i, k), shell(i + 1, k), shell(i + 1, k + 1), shell(i, k + 1))
        rib += _chain([shell(i, k) for k in range(6)], .16)
    for i in range(len(s) - 1):
        for o in (-W, W): rib += _beam(_up(q[i], n[i], o, 1.1), _up(q[i + 1], n[i + 1], o, 1.1), .12) + _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, 1.1), .08)
        wood += _quad(_up(q[i], n[i], -W, .06), _up(q[i + 1], n[i + 1], -W, .06), _up(q[i + 1], n[i + 1], W, .06), _up(q[i], n[i], W, .06))
        rib += _beam(_up(q[i], n[i], 0, -2.2 + 1.2 * crest(i)), _up(q[i + 1], n[i + 1], 0, -2.2 + 1.2 * crest(i + 1)), .9)
        rib += _beam(_up(q[i], n[i], -W, -.2), _up(q[i], n[i], 0, -2.2 + 1.2 * crest(i)), .2) + _beam(_up(q[i], n[i], W, -.2), _up(q[i], n[i], 0, -2.2 + 1.2 * crest(i)), .2)
    for k in range(1, m):
        i = int(k / m * (len(s) - 1)); g = float(T(*q[i, :2]))
        if q[i, 2] - g > 4: leg += _lathe(*q[i, :2], [(1.5, 0), (.8, q[i, 2] - g - 1)], g - 1, 10)
    return [(0xb58a54, np.array(wood), 10.), (0x9aa0a3, np.array(rib), 4.), (0xc9c9c4, np.array(leg), 12.)]


def arch(p, w, T):
    """A single leaf-shaped arch leaning away from a curved deck, tied by cables."""
    s, q, t, n = _path(p, 2.5); steel, cable = [], []; L = s[-1]; f = lambda i: math.sin(math.pi * s[i] / L); R = 2.2
    rim = [_up(q[i], n[i], R + 7.5 * f(i), 15 * f(i) - 1) for i in range(len(s))]; low = [_up(q[i], n[i], R + 1.2 * f(i), .6) for i in range(len(s))]
    steel += _chain(rim, 1.1) + _chain([_up(q[i], n[i], -R - 5 * f(i), 9 * f(i) - 1) for i in range(len(s))], .7)
    for i in range(1, len(s) - 1, 2):
        cable += _beam(rim[i], low[i], .1) + _beam(_up(q[i], n[i], -R - 5 * f(i), 9 * f(i) - 1), _up(q[i], n[i], -R, .6), .1)
    return [(0xdfe3e4, np.array(steel), 10.), (0xb4babd, np.array(cable), 1.6)]


def suspension(p, w, T):
    """Tanjong Rhu: two white portal masts, sagging main cables and close hangers."""
    s, q, t, n = _path(p, 3.); L = s[-1]; mast, cable = [], []; W = 2.6; tw = (.2, .8); H = 14.
    def sag(x):
        u = x / L
        if u < tw[0]: return 1 + (H - 1) * u / tw[0]
        if u > tw[1]: return 1 + (H - 1) * (1 - u) / (1 - tw[1])
        return 2.2 + (H - 2.2) * ((u - .5) / (tw[1] - .5)) ** 2
    for o in (-W, W):
        cable += _chain([_up(q[i], n[i], o, sag(s[i])) for i in range(len(s))], .24)
        for i in range(len(s)): cable += _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, sag(s[i])), .07)
    for u in tw:
        i = int(u * (len(s) - 1)); a, b = [_up(q[i], n[i], o, H + .5) for o in (-W, W)]
        for o in (-1, 1): mast += _beam((*(q[i, :2] + n[i] * o * (W + 1.2)), -4.), _up(q[i], n[i], o * W, H + .6), .85)
        mast += _beam(a, b, .6) + _beam(_up(q[i], n[i], -W, 9), _up(q[i], n[i], W, 9), .5) + _solid(shapely.Point(q[i, :2]).buffer(4, quad_segs=3), -4, .8)
    return [(0xe9ebea, np.array(mast), 10.), (0xc9ced0, np.array(cable), 2.)]


def cavenagh(p, w, T):
    """1869: iron portals at each end with fans of straight tie bars down to the deck."""
    s, q, t, n = _path(p, 2.); L = s[-1]; iron, bars = [], []; W = w / 2 + .4; H = 8.5
    for u in (.16, .84):
        i = int(u * (len(s) - 1))
        for o in (-W, W):
            f = q[i]; iron += _lathe(*(f[:2] + n[i] * o), [(.75, 0), (.75, 1.2), (.42, 1.4), (.38, H - .6), (.7, H - .3), (.7, H), (0, H + 1.2)], f[2] - .2, 10)
            for k in range(1, 6):
                for sg in (-1, 1):
                    v = s[i] + sg * k * L * .068
                    if 0 <= v <= L: j = int(round(v / L * (len(s) - 1))); bars += _beam(_up(f, n[i], o, H - .5), _up(q[j], n[j], o, .5), .16)
        iron += _beam(_up(q[i], n[i], -W, H - .5), _up(q[i], n[i], W, H - .5), .7) + _beam(_up(q[i], n[i], -W, H - 1.7), _up(q[i], n[i], W, H - 1.7), .3)
    for o in (-W, W):
        for h in (1.2, .1): bars += _chain([_up(q[i], n[i], o, h) for i in range(len(s))], .16 if h > 1 else .5)
        for i in range(len(s)): bars += _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, 1.2), .1)
    return [(0xeceeec, np.array(iron), 6.), (0xd5dad9, np.array(bars), 2.5)]


def anderson(p, w, T):
    """1910: steel bowstring trusses between rusticated stone gateways."""
    s, q, t, n = _path(p, 4.4); L = s[-1]; steel, stone = [], []; W = w / 2 + 1.; m = len(s) - 1; h = lambda i: 1.5 + 7.5 * math.sin(math.pi * (.06 + .88 * i / m))
    for o in (-W, 0., W) if w > 12 else (-W, W):
        steel += _chain([_up(q[i], n[i], o, h(i)) for i in range(m + 1)], .6) + _chain([_up(q[i], n[i], o, .2) for i in range(m + 1)], .6)
        for i in range(1, m): steel += _beam(_up(q[i], n[i], o, 0), _up(q[i], n[i], o, h(i)), .3)
        for i in range(m): a, b = (i, i + 1) if i >= m / 2 else (i + 1, i); steel += _beam(_up(q[a], n[a], o, h(a)), _up(q[b], n[b], o, .3), .2)
    for i in range(3, m - 2, 2): steel += _beam(_up(q[i], n[i], -W, h(i)), _up(q[i], n[i], W, h(i)), .35)
    for i in (0, m):
        for o in (-W, W):
            k = [q[i, :2] + n[i] * (o + a) + t[i] * b for a, b in ((-1.3, -1.5), (1.3, -1.5), (1.3, 1.5), (-1.3, 1.5))]; g = shapely.Polygon(k); z = q[i, 2]
            stone += _solid(g, z - 4, z + 6.4) + _solid(shapely.buffer(g, .35, join_style='mitre'), z + 6.4, z + 7.1) + _lathe(*g.centroid.coords[0], [(1.2, 0), (.6, 1.4), (0, 1.9)], z + 7.1, 8)
    return [(0xe3e6e4, np.array(steel), 5.), (0xcfc4ae, np.array(stone), 10.)]


#: OSM bridge name: (model, year opened, address line, deck width, deck height over water or None to keep the usual footbridge height, runs straight from hilltop to hilltop)
BRIDGES = {'The Helix': (helix, 2010, 'Marina Bay', 6., 8.5, False), 'Henderson Waves Bridge': (waves, 2008, 'Henderson Road', 8., None, True), 'Alexandra Arch': (arch, 2008, 'Alexandra Road', 4., None, False),
           'Tanjong Rhu Footbridge': (suspension, 1998, 'Geylang River', 4., 6.5, False), 'Cavenagh Bridge': (cavenagh, 1869, 'Singapore River', 9., None, False), 'Anderson Bridge': (anderson, 1910, 'Singapore River', 14., None, False)}


def bridges(named, T):
    """(name, year, address, centre x, y, centre deck height above ground, coloured parts) for each landmark bridge."""
    for name, (fn, year, where, wide, *_) in BRIDGES.items():
        ways = [p for p in named.get(name, []) if len(p) > 1]
        if not ways: continue
        line = shapely.line_merge(shapely.MultiLineString(ways))
        line = max(shapely.get_parts(line), key=shapely.length); p = shapely.get_coordinates(line, include_z=True); m = p[len(p) // 2]
        yield name, year, where, float(m[0]), float(m[1]), fn(p, wide, T)


def claim(B, T, keep, base, h):
    """Take over the pieces OSM uses to approximate these, and remember where they stand."""
    import json, os
    from common import WORK
    G = B.geometry.values; ids = B.osm.values
    f = np.nonzero(ids == FLYER)[0]
    if len(f):
        f = f[0]; h[f] = 165; keep[f] = True; base[f] = 0
        for i in np.nonzero((B.src == 'part').values & shapely.intersects(shapely.buffer(G[f], 2), shapely.centroid(G)))[0]: keep[i] = False
    f = np.nonzero(ids == ARTSCI)[0]
    if len(f):
        f = f[0]; h[f] = 60; keep[f] = True; base[f] = 0
        near = (B.src == 'part').values & (shapely.distance(shapely.centroid(G), shapely.centroid(G[f])) < 46)
        for i in np.nonzero(near)[0]:
            if i != f and h[i] > 6.5: keep[i] = False     # keep the glass entrance canopy
    f = np.nonzero(ids == STADIUM)[0]
    if len(f): h[f[0]] = 45.5; keep[f[0]] = True; base[f[0]] = 0
    f = np.nonzero(ids == TAMPINES)[0]
    if len(f): h[f[0]] = 37; keep[f[0]] = True; base[f[0]] = 0
    # grove pieces: tagged with grass walls; group concentric rings
    g = [i for i, t in enumerate(T) if t.get('building:material') == 'grass' and t.get('building:colour') == '#76c82e']
    c = shapely.get_coordinates(shapely.centroid(G[g])); left = set(range(len(g))); trees = {}
    while left:
        k = left.pop(); m = [k] + [q for q in left if np.hypot(*(c[q] - c[k])) < 2.5]; left -= set(m)
        idx = [g[q] for q in m]; H = max(h[i] for i in idx)
        for i in idx: keep[i] = False
        if H < 12: continue
        R = math.sqrt(max(G[i].area for i in idx) / math.pi); lead = idx[0]
        keep[lead] = True; h[lead] = H; base[lead] = 0; trees[ids[lead]] = [float(c[k][0]), float(c[k][1]), max(R * 1.25, H * .31), float(H)]
    json.dump(trees, open(f'{WORK}/supertrees.json', 'w'))
    print('supertrees', len(trees), [round(t[3]) for t in trees.values()])


def load():
    import json
    from common import WORK
    TREES.update(json.load(open(f'{WORK}/supertrees.json'))); OWNED.update(TREES)


def core(osm, geom):
    """The solid part of a landmark at street level, so that walkers go round it. None for open structures."""
    if osm == TAMPINES: return shapely.buffer(geom, -6.5)
    if osm == STADIUM: return shapely.affinity.scale(shapely.minimum_rotated_rectangle(geom), .84, .84)


def build(osm, geom, h, z):
    if osm == FLYER: return flyer(geom, z)
    if osm == ARTSCI: return lotus(geom, z)
    if osm == STADIUM: return stadium(geom, z)
    if osm == TAMPINES: return tampines(geom, z)
    x, y, R, H = TREES[osm]; return supertree(x, y, R, H, z)
