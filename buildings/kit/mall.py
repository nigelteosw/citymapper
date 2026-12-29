import numpy as np
import shapely
from .shapes import _beam, _cap, _edges, _lathe, _quad, _wall
from .site import Site

BLANK = 1 << 31
MASONRY = 1 << 29
def clean(g, tol=.15): g = shapely.simplify(shapely.make_valid(g), tol); return max(shapely.get_parts(g), key=shapely.area)
def cut(g, *box): return clean(shapely.intersection(g, shapely.box(*box)), .1)
def bush(x, y, z, r, h, n): return _lathe(x, y, [(r * .8, 0), (r, h * .4), (r * .6, h * .85), (0, h)], z, n)
def grow(g, d): return clean(shapely.buffer(g, d, join_style='mitre', mitre_limit=2.), .05)


class Mall(Site):
    def run(s, poly, step, keep=lambda m, n: True):
        """Points along the outside of an outline: for each stretch its start, end and outward direction. keep(middle, outward) picks sides."""
        for a, b in _edges(poly):
            L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]]); k = max(1, round(L / step))
            for i in range(k):
                p, q = a + (b - a) * i / k, a + (b - a) * (i + 1) / k
                if keep((p + q) / 2, n): yield p, q, n
    def band(s, poly, h0, h1, out, rgb, fine=12.):
        """A ledge or slab edge that stands proud of the wall all round."""
        g = grow(poly, out); s.add(rgb, _wall(g, s.z + h0, s.z + h1) + _cap(shapely.difference(g, grow(poly, -.4)), s.z + h1), fine)
    def panels(s, poly, h0, h1, w, h, palette, out=.12, fill=1., gap=.12, keep=lambda m, n: True, tri=False, bulge=lambda v: 0., fine=9.):
        """Cladding of separate panels in mixed shades. fill is the share that is there, the rest leaves the wall behind open to view."""
        n = max(1, round((h1 - h0) / h)); H = (h1 - h0) / n
        for a, b, o in s.run(poly, w, keep):
            t = (b - a); L = np.hypot(*t); g = t / L * min(gap, L / 4) / 2
            for k in range(n):
                y0, y1 = h0 + k * H + gap / 2, h0 + (k + 1) * H - gap / 2; f = lambda p, y: (*(p + o * (out + bulge((y - h0) / (h1 - h0)))), s.z + y); c = [f(a + g, y0), f(b - g, y0), f(b - g, y1), f(a + g, y1)]
                cells = ([(c[0], c[1], c[3])], [(c[1], c[2], c[3])]) if tri else (_quad(*c),)
                for cell in cells:
                    if s.rng.random() < fill: s.add(int(s.rng.choice(palette)), cell, fine)
    def skin(s, poly, h0, h1, holes, rgb, out=.6, keep=lambda m, n: True, top=None):
        """A continuous sheet in front of a wall with openings cut in it. holes and top work on distance along the wall and height."""
        u = 0.; segs = []
        for a, b, o in s.run(poly, 5., keep): L = np.hypot(*(b - a)); segs.append((u, L, a, b, o)); u += L
        cut = shapely.union_all(holes(u, h1 - h0)); shapely.prepare(cut)
        for u0, L, a, b, o in segs:
            hi = [(u0 + L * k / 4, (top(u0 + L * k / 4) if top else h1 - h0)) for k in range(5)]; q = shapely.difference(shapely.Polygon([(u0, 0), (u0 + L, 0), *hi[::-1]]), cut)
            f = lambda p: (*(a + (b - a) * (p[0] - u0) / L + o * out), s.z + h0 + p[1]); s.add(rgb, [tuple(f(p) for p in t) for t in _cap(q, 0)])
    def tilt(s, poly, h0, h1, k0, k1, rgb, top=None, roof=None):
        """Leaning walls: the outline is scaled by k0 at the bottom and k1 at the top. roof is a height for each x, y, if it slopes."""
        c = np.array(poly.centroid.coords[0]); q = shapely.get_coordinates(shapely.geometry.polygon.orient(poly)); lo, hi = c + (q - c) * k0, c + (q - c) * k1; H = roof or (lambda x, y: h1)
        s.add(rgb, [t for a, b, d, e in zip(lo[:-1], lo[1:], hi[1:], hi[:-1]) for t in _quad((*a, s.z + h0), (*b, s.z + h0), (*d, s.z + H(*d)), (*e, s.z + H(*e)))]); s.add(top or rgb, _cap(shapely.Polygon(hi), lambda x, y: s.z + H(x, y))); s.add(rgb, _cap(shapely.Polygon(lo), s.z + h0))
        n = 5; f = lambda a, b, m: (*(a + (b - a) * m), 0)
        for j in range(1, n):                                                          # seams between the panels
            for a, b, d, e in zip(lo[:-1], lo[1:], hi[1:], hi[:-1]):
                m = j / n; u, v = a + (e - a) * m, b + (d - b) * m
                if np.hypot(*(v - u)) > 1: o = np.array([(v - u)[1], -(v - u)[0]]) / np.hypot(*(v - u)) * .06; s.add(0x9ba3a2, _beam((*(u + o), s.z + h0 + (H(*e) - h0) * m), (*(v + o), s.z + h0 + (H(*d) - h0) * m), .16), 6.)
    def slab(s, poly, h, rgb, thick=.9, top=None): s.add(rgb, _wall(poly, s.z + h - thick, s.z + h) + _cap(poly, s.z + h - thick)); s.add(top or rgb, _cap(poly, s.z + h))
    def cols(s, poly, h0, h1, step, r, rgb, inset=1.2, keep=lambda m, n: True, n=8):
        for a, b, o in s.run(grow(poly, -inset), step, keep): s.add(rgb, _lathe(*a, [(r, 0), (r, h1 - h0)], s.z + h0, n), 10.)
    def rail(s, poly, h, rgb=0xb9bfc1, H=1.1, inset=.3): s.add(rgb, _wall(grow(poly, -inset), s.z + h, s.z + h + H), 5.)
    def out(s, Walls): return [Walls(*w) for w in s.walls] + [(c, np.array(t, float), f) for (c, f), t in s.part.items()]


STROKES = {'a': '1,2.3 0,2.3 0,0 2,0 2,3 0,3', 'c': '2,3 0,3 0,0 2,0', 'd': '2,5 2,0 0,0 0,3 2,3', 'e': '0,1.5 2,1.5 2,3 0,3 0,0 2,0', 'g': '2,3 0,3 0,0 2,0|2,3 2,-1.4 0,-1.4', 'h': '0,0 0,5|0,3 2,3 2,0', 'i': '1,0 1,3', 'k': '0,0 0,5|2,3 0,1.4 2,0', 'l': '1,0 1,5',
           'n': '0,0 0,3 2,3 2,0', 'o': '0,0 0,3 2,3 2,0 0,0', 'p': '0,-1.4 0,3 2,3 2,0 0,0', 'r': '0,0 0,3 2,3', 's': '2,3 0,3 0,1.5 2,1.5 2,0 0,0', 't': '1,4.4 1,0 2,0|0,3 2,3', 'u': '0,3 0,0 2,0 2,3', 'w': '0,3 .5,0 1,2 1.5,0 2,3', 'x': '0,0 2,3|0,3 2,0', 'y': '0,3 0,0 2,0|2,3 2,-1.4 0,-1.4'}


CAPS = {'A': '0,0 1,5 2,0|.4,2 1.6,2', 'C': '2,5 0,5 0,0 2,0', 'D': '0,0 0,5 1.4,5 2,4 2,1 1.4,0 0,0', 'E': '2,5 0,5 0,0 2,0|0,2.5 1.6,2.5', 'G': '2,5 0,5 0,0 2,0 2,2.4 1.1,2.4', 'I': '1,0 1,5', 'J': '2,5 2,0 0,0 0,1.4', 'K': '0,0 0,5|2,5 0,2.2 2,0', 'L': '0,5 0,0 2,0', 'M': '0,0 0,5 1,2.5 2,5 2,0', 'N': '0,0 0,5 2,0 2,5', 'O': '0,0 0,5 2,5 2,0 0,0',
        'P': '0,0 0,5 2,5 2,2.4 0,2.4', 'Q': '0,0 0,5 2,5 2,0 0,0|1.2,1.2 2.3,-.4', 'R': '0,0 0,5 2,5 2,2.5 0,2.5 2,0', 'S': '2,5 0,5 0,2.5 2,2.5 2,0 0,0', 'T': '1,0 1,5|0,5 2,5', 'U': '0,5 0,0 2,0 2,5', 'W': '0,5 .5,0 1,3.4 1.5,0 2,5', 'Y': '0,5 1,2.5 2,5|1,2.5 1,0'}


def word(s, text, p, n, h, size, rgb, out=.7):
    """A sign in plain strokes. p is the middle of the sign on the wall, n the way the wall faces, size the height of a capital."""
    n = np.array(n, float) / np.hypot(*n); t = np.array([-n[1], n[0]]); k = size / 5; p = np.array(p, float) + n * out - t * (len(text) * 3 - 1) * k / 2; rgb = [rgb] * len(text) if isinstance(rgb, int) else rgb
    for i, ch in enumerate(text):
        for line in ({**STROKES, **CAPS}.get(ch) or '').split('|'):
            q = [tuple(map(float, v.split(','))) for v in line.split()]
            for a, b in zip(q[:-1], q[1:]): s.add(rgb[i], _beam((*(p + t * (i * 3 + a[0]) * k), s.z + h + a[1] * k), (*(p + t * (i * 3 + b[0]) * k), s.z + h + b[1] * k), .62 * k), 14.)


def hanging(s, poly, h, step=2.2, drop=(1., 2.6), keep=lambda m, n: True, out=.5):
    """Plants that spill over an edge."""
    for a, b, n in s.run(poly, step, keep):
        d = s.rng.uniform(*drop); c = [a + n * out, b + n * out]; s.add(int(s.rng.choice((0x5f8a45, 0x6f9a4c, 0x547d3f))), _quad((*c[0], s.z + h - d), (*c[1], s.z + h - d * s.rng.uniform(.6, 1.2)), (*c[1], s.z + h + .5), (*c[0], s.z + h + .5)) + _quad((*a, s.z + h + .5), (*c[0], s.z + h + .5), (*c[1], s.z + h + .5), (*b, s.z + h + .5)), 16.)

def oriented(*q): return shapely.geometry.polygon.orient(shapely.Polygon([tuple(v) for v in q]))
