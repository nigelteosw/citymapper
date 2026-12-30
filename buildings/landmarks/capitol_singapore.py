"""Capitol Building, Capitol Theatre and the modern Capitol Singapore block."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _lathe, _quad, _wall
from ..kit.site import Site

STONE, BASE, TRIM, TILE, GLASS, DARK, SILVER = 0xf2eadb, 0xd9d2c4, 0xfaf5ea, 0xb65b3f, 0x3c535b, 0x2f3236, 0x9aa4aa
CYAN, RED = 0x49c9d8, 0xf04b3a


def _out(s):
    return [(rgb, np.array(t, float), fine) for (rgb, fine), t in s.part.items() if t]


@landmark('w46594830', high=25.2, year=1930, floors=5, solid=-.8, judged=True)
def capitol_building(geom, z):
    """Cream neoclassical corner block with banded floors, tall arched and square windows, a curved entrance canopy and a raised central parapet."""
    s = Site(geom, z, 214., 21, True); g = s.fit(.3); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 21.0, STONE, STONE)
    s.add(BASE, _wall(grow(.08), z, z + 3.0), 16.)
    for h in (3.0, 7.2, 11.2, 15.2, 19.0):
        s.add(TRIM, _wall(grow(.18), z + h, z + h + .55), 12.)
    s.add(TRIM, _wall(grow(.25), z + 20.7, z + 21.9), 12.)
    s.parapet(g, 21.8, TRIM, H=.85)
    s.hip(g, 21.9, 2.6, 0x7c8288, over=.35, slope=.55, fascia=.3)
    for h0, h1, wide, gap, kind in ((1.1, 3.9, 1.2, 3.4, 'square'), (4.8, 8.0, 1.25, 3.4, 'square'), (9.1, 12.6, 1.2, 3.4, 'arch'), (14.0, 17.2, 1.15, 3.6, 'square'), (17.8, 20.0, 1.1, 4.0, 'square')):
        s.windows(g, h0, h1, wide, gap, GLASS, kind, trim=TRIM)
    # curved front edge and canopy at the corner
    front = [e for e in _edges(g) if (lambda t: (t[1], -t[0]))((e[1] - e[0]) / np.hypot(*(e[1] - e[0]))) @ s.f > .5]
    a, b = max(front, key=lambda e: np.hypot(*(e[1] - e[0]))); L = np.hypot(*(b - a)); t = (b - a) / L; n = np.array([t[1], -t[0]]); m = (a + b) / 2
    w = min(L * .55, 20.0); P = lambda u, v, h: (*(m + t * u + n * v), z + h)
    s.add(TRIM, _cap(shapely.Polygon([P(-w / 2 - 1.0, 0, 0)[:2], P(w / 2 + 1.0, 0, 0)[:2], P(w / 2 + 1.0, 3.1, 0)[:2], P(-w / 2 - 1.0, 3.1, 0)[:2]]), z + 4.9))
    s.add(TRIM, _wall(shapely.Polygon([P(-w / 2 - 1.0, 0, 0)[:2], P(w / 2 + 1.0, 0, 0)[:2], P(w / 2 + 1.0, 3.1, 0)[:2], P(-w / 2 - 1.0, 3.1, 0)[:2]]), z + 4.2, z + 4.9), 10.)
    for u in np.linspace(-w / 2 + 2.2, w / 2 - 2.2, 4):
        s.add(DARK, _quad(P(u - 1.1, 0.05, .05), P(u + 1.1, 0.05, .05), P(u + 1.1, 0.05, 4.1), P(u - 1.1, 0.05, 4.1)), 6.)
    # raised attic panel over the curved corner
    s.add(TRIM, _wall(shapely.box(m[0] - 5.0, m[1] - 4.0, m[0] + 5.0, m[1] + 4.0), z + 21.8, z + 24.8), 12.)
    s.add(TRIM, _cap(shapely.box(m[0] - 5.4, m[1] - 4.3, m[0] + 5.4, m[1] + 4.3), z + 25.2), 12.)
    return _out(s)


def _stroke(P, x0, h0, x1, h1, w=.16):
    """A vertical thin bar in the front plane at P."""
    dx, dh = x1 - x0, h1 - h0; L = math.hypot(dx, dh) or 1.; nx, nh = -dh / L * w / 2, dx / L * w / 2
    return (P(x0 - nx, h0 - nh), P(x0 + nx, h0 + nh), P(x1 + nx, h1 + nh), P(x1 - nx, h1 - nh))


def _face(a, b, c, d):
    """A double-sided quad so thin neon and painted details show from either side."""
    return _quad(a, b, c, d) + _quad(d, c, b, a)


def _letter(P, ch, x, h, w=1.15, H=1.5):
    """Simple neon block letters drawn on the vertical plane P(x, h)."""
    def line(a, b):
        q = _stroke(P, x + a[0] * w, h + a[1] * H, x + b[0] * w, h + b[1] * H)
        return _face(*q)
    pts = {
        'C': [((1, 1), (0, 1)), ((0, 1), (0, 0)), ((0, 0), (1, 0))],
        'A': [((0, 0), (.5, 1)), ((.5, 1), (1, 0)), ((.2, .38), (.8, .38))],
        'P': [((0, 0), (0, 1)), ((0, 1), (1, 1)), ((1, 1), (1, .45)), ((1, .45), (0, .45))],
        'I': [((.5, 0), (.5, 1)), ((.15, 1), (.85, 1)), ((.15, 0), (.85, 0))],
        'T': [((0, 1), (1, 1)), ((.5, 1), (.5, 0))],
        'O': [((0, 0), (0, 1)), ((0, 1), (1, 1)), ((1, 1), (1, 0)), ((1, 0), (0, 0))],
        'L': [((0, 1), (0, 0)), ((0, 0), (1, 0))],
    }[ch]
    return [q for a, b in pts for q in line(a, b)]


@landmark('w103110147', name='Capitol Theatre', high=31.4, year=1930, floors=4, solid=-.8, judged=True)
def capitol_theatre(geom, z):
    """White Art Deco theatre with a curved entrance canopy and a tall stepped vertical sign tower outlined in cyan with red CAPITOL letters."""
    s = Site(geom, z, 120., 22, True); g = s.fit(.3); grow = lambda d: shapely.buffer(g, d, join_style='mitre')
    s.box(g, 0, 17.6, STONE, STONE)
    s.box(grow(.12), 0, 3.7, BASE, BASE, 16.)
    for h0, h1, d in ((3.55, 4.1, .18), (17.25, 18.4, .24)):
        s.add(TRIM, _wall(grow(d), z + h0, z + h1), 12.)
    s.parapet(g, 18.2, TRIM, H=.9)
    s.add(DARK, _cap(shapely.buffer(g, -.7, join_style='mitre'), z + 18.5), 20.)
    s.windows(g, 6.0, 8.6, 1.15, 3.6, GLASS, 'square', trim=TRIM)
    s.windows(g, 10.6, 13.4, 1.15, 3.6, GLASS, 'square', trim=TRIM)
    # local frame helper: x right, y toward the front, h up
    v1 = max((shapely.get_coordinates(g) - s.c) @ s.f) - .05
    def L(x, y, h): return (*(s.c + s.r * x + s.f * y), z + h)
    # curved canopy across the front
    w = 2 * s.A * .94; cy = v1 + 2.4
    canopy = shapely.Polygon([s.c + s.r * u + s.f * v for u, v in ((-w / 2, v1), (w / 2, v1), (w / 2, cy), (w * .34, cy + 1.0), (-w * .34, cy + 1.0), (-w / 2, cy))])
    s.add(TRIM, _wall(canopy, z + 4.05, z + 4.65) + _cap(canopy, z + 4.65), 12.)
    for u in (-w * .36, -w * .12, w * .12, w * .36):
        s.add(TRIM, _lathe(*(s.c + s.r * u + s.f * (cy - .8))[:2], [(.38, 0), (.32, 3.5), (.22, 4.1)], z + .05, 6), 8.)
    # front sign tower
    y0, y1 = v1 - .3, v1 + 1.5
    tower = shapely.Polygon([s.c + s.r * u + s.f * v for u, v in ((-1.9, y0), (1.9, y0), (1.9, y1), (-1.9, y1))])
    s.box(tower, 4.9, 30.2, TRIM, TRIM)
    s.box(shapely.buffer(tower, .18, join_style='mitre'), 30.2, 31.4, CYAN, CYAN)
    for e in (-2.45, 2.45):
        wing = shapely.Polygon([s.c + s.r * (u + e * .31) + s.f * v for u, v in ((-.55, y0 + .2), (.55, y0 + .2), (.55, y1 - .2), (-.55, y1 - .2))])
        s.box(wing, 4.9, 17.0 + (2.0 if e < 0 else 0), TRIM, TRIM)
    # cyan neon borders and stacked red letters on the face of the sign
    yf = y1 + .07; Pf = lambda x, h: L(x, yf, h)
    for x in (-1.72, 1.72):
        s.add(CYAN, _face(Pf(x - .11, 5.0), Pf(x + .11, 5.0), Pf(x + .11, 30.1), Pf(x - .11, 30.1)), 6.)
    s.add(CYAN, _face(Pf(-1.72, 29.95), Pf(1.72, 29.95), Pf(1.72, 30.18), Pf(-1.72, 30.18)), 6.)
    for i, ch in enumerate('CAPITOL'):
        h = 26.8 - i * 2.68
        s.add(RED, _letter(Pf, ch, -.58, h), 4.)
    s.add(RED, [q for x0, x1, hh in ((0, 1.0, 0), (1.0, 2.0, .45), (2.0, 3.0, 0)) for q in _face(Pf(-4.2 + x0 * 2.8, 6.1 + hh), Pf(-4.2 + x1 * 2.8, 6.1 + hh * .4), Pf(-4.2 + x1 * 2.8, 6.8 + hh * .4), Pf(-4.2 + x0 * 2.8, 6.8 + hh))], 4.)
    return _out(s)


@landmark('w46594831', high=55., year=2015, floors=12, solid=-1.0)
def capitol_singapore(geom, z):
    """Modern pale glass-and-white block with thin horizontal floor bands, a crown slab and a large white circular canopy on columns over the plaza."""
    s = Site(geom, z, 212., 23, True); g = s.fit(.3)
    s.box(g, 0, 53.8, 0x6f93aa, 0x6f93aa)
    s.add(SILVER, _wall(shapely.buffer(g, .18, join_style='mitre'), z + .0, z + 4.2), 20.)
    for h in np.arange(4.5, 53.3, 3.8):
        s.add(SILVER, _wall(shapely.buffer(g, .24, join_style='mitre'), z + h, z + h + .55), 12.)
    s.add(SILVER, _wall(shapely.buffer(g, .35, join_style='mitre'), z + 52.8, z + 54.8), 12.)
    s.add(SILVER, _cap(shapely.buffer(g, -.6, join_style='mitre'), z + 54.9), 20.)
    # white circular canopy at the plaza edge
    v0 = min((shapely.get_coordinates(g) - s.c) @ s.f)
    cc = s.c + s.f * (v0 + 6.5)
    rr = 14.0; ch = 15.5
    s.add(TRIM, _lathe(cc[0], cc[1], [(rr, 0), (rr, 1.05), (rr * .94, 1.25), (rr * .5, 1.5), (0, 1.6)], z + ch, 24), 16.)
    s.add(SILVER, _lathe(cc[0], cc[1], [(rr * .92, 0), (rr * .92, .18)], z + ch - .2, 24), 12.)
    for a in range(8):
        az = a * math.pi / 4; q1 = cc + np.array([math.cos(az), math.sin(az)]) * 12.5
        s.add(SILVER, _beam((*cc, z + ch - .15), (*q1, z + ch - .15), .28), 8.)
    for e in (-6.5, 6.5):
        base = cc + s.r * e - s.f * 1.5
        s.add(TRIM, _lathe(base[0], base[1], [(.9, 0), (.55, 7.5), (.34, 15.2), (.45, 16.0)], z, 8), 8.)
    # a ring of slim white fountain jets under the canopy
    for a in range(16):
        az = a * math.pi / 8; q = cc + np.array([math.cos(az), math.sin(az)]) * 5.4
        s.add(0x57bcd8, _quad((q[0] - .12, q[1], z), (q[0] + .12, q[1], z), (q[0] + .08, q[1], z + 4.2), (q[0] - .08, q[1], z + 4.2)), 5.)
    return _out(s)
