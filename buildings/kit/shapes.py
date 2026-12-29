import math
from collections import namedtuple
import mapbox_earcut as earcut
import numpy as np
import shapely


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
Walls = namedtuple('Walls', 'rgb seg z0 z1 floors facade glass', defaults=(0, 0))      # facade and glass: see tower.py
def _parts(part, rgb, fine={}): return [(rgb[k], np.array(v), fine.get(k, 30.)) for k, v in part.items() if v]
def _largest(geom, d): return max(shapely.get_parts(shapely.buffer(geom, d)), key=shapely.area)
