"""East Coast Lagoon Food Village."""
import math
import numpy as np
import shapely
from scipy.spatial import Delaunay
from ..catalogue import landmark
from ..kit.shapes import _along, _cap, _edges, _parts, _post, _quad, _solid, _wall

ROOF = 0x9c553b
ROOF_CAP = 0x82442e
TRIM = 0xf2ead9
WALL = 0xe8ddc6
TIMBER = 0x7a5438
DARK = 0x35312c
PAVE = 0xd9cdb8
CANOPY = 0xf0e6d2
ACCENT = 0xc76846

RGB = dict(roof=ROOF, cap=ROOF_CAP, trim=TRIM, wall=WALL, timber=TIMBER, dark=DARK, pave=PAVE, canopy=CANOPY, accent=ACCENT)
FINE = dict(roof=28., cap=22., trim=12., wall=20., timber=6., dark=16., pave=14., canopy=5., accent=6.)


def _hip_roof(poly, z0, rise, over=0.75, slope=0.52, step=2.6):
    """Lightweight hipped/pitched roof over any polygon (including rings with courtyards)."""
    g = shapely.simplify(shapely.buffer(poly, over, join_style='mitre', mitre_limit=2.5), .2)
    if g.is_empty:
        return [], g
    d = max(step * .7, 1.8)
    most = rise / slope
    pts = [shapely.get_coordinates(shapely.segmentize(g, step))]
    for k in range(1, 20):
        q = shapely.buffer(g, -d * k, join_style='mitre', mitre_limit=2.5)
        if q.is_empty:
            break
        pts.append(shapely.get_coordinates(shapely.segmentize(shapely.simplify(q, .15), step * 1.2)))
        if d * k > most:
            break
    v = np.unique(np.round(np.concatenate(pts), 2), axis=0)
    if len(v) < 3:
        return [], g
    f = Delaunay(v).simplices
    f = f[shapely.contains_xy(shapely.buffer(g, .02), v[f].mean(1))]
    H = np.minimum(shapely.distance(shapely.points(v), g.boundary), most) * slope
    tris = [tuple((*v[i], z0 + H[i]) for i in t) for t in f]
    return tris, g


def _pyramid_top(part, cx, cy, u, d, w, l, z, h0, h1, clerestory=0.55):
    """Raised pyramid pavilion lantern on top of a hawker roof."""
    P = lambda a, b, h: (cx + a * u[0] + b * d[0], cy + a * u[1] + b * d[1], z + h)
    hw, hl = w * .5, l * .5
    # dark clerestory vent box seated deep into the hipped roof
    c0, c1, c2, c3 = P(-hw * .80, -hl * .80, h0 - 1.5), P(hw * .80, -hl * .80, h0 - 1.5), P(hw * .80, hl * .80, h0 - 1.5), P(-hw * .80, hl * .80, h0 - 1.5)
    t0, t1, t2, t3 = P(-hw * .80, -hl * .80, h0 + clerestory), P(hw * .80, -hl * .80, h0 + clerestory), P(hw * .80, hl * .80, h0 + clerestory), P(-hw * .80, hl * .80, h0 + clerestory)
    for a, b, c, e in ((c0, c1, t1, t0), (c1, c2, t2, t1), (c2, c3, t3, t2), (c3, c0, t0, t3)):
        part['dark'] += _quad(a, b, c, e)
    # overhanging pyramid roof
    e0, e1, e2, e3 = P(-hw, -hl, h0 + clerestory - .1), P(hw, -hl, h0 + clerestory - .1), P(hw, hl, h0 + clerestory - .1), P(-hw, hl, h0 + clerestory - .1)
    apex = P(0., 0., h1)
    part['cap'] += [(e0, e1, apex), (e1, e2, apex), (e2, e3, apex), (e3, e0, apex)]
    # thin fascia ring
    f0, f1, f2, f3 = P(-hw, -hl, h0 + clerestory - .32), P(hw, -hl, h0 + clerestory - .32), P(hw, hl, h0 + clerestory - .32), P(-hw, hl, h0 + clerestory - .32)
    for a, b, c, e in ((f0, f1, e1, e0), (f1, f2, e2, e1), (f2, f3, e3, e2), (f3, f0, e0, e3)):
        part['trim'] += _quad(a, b, c, e)


def _umbrella(part, cx, cy, z, col='canopy', r=1.85):
    """Low-poly beachfront dining parasol and round table."""
    n = 6
    ang = np.arange(n + 1) * 2 * math.pi / n
    # slim central post
    part['timber'] += _post((cx, cy), .07, z + .12, z + 2.55, 5)
    # round tabletop
    tb = [(cx + .65 * math.cos(a), cy + .65 * math.sin(a), z + .82) for a in ang]
    tc = (cx, cy, z + .82)
    part['wall'] += [(tc, tb[i], tb[i + 1]) for i in range(n)]
    # pitched hexagonal canopy
    rim = [(cx + r * math.cos(a), cy + r * math.sin(a), z + 2.15) for a in ang]
    top = (cx, cy, z + 2.85)
    part[col] += [(rim[i], rim[i + 1], top) for i in range(n)]


def _pavilion(part, geom, z, eave=3.5, rise=2.2, over=0.75, slope=0.52, roof_key='roof', open_air=True):
    """Single-storey tropical hawker/park pavilion on a mapped outline."""
    g = shapely.simplify(max(shapely.get_parts(geom), key=shapely.area), .2)
    # raised plinth
    part['wall'] += _solid(g, z - .5, z + .42)
    if open_air:
        core = shapely.buffer(g, -.55, join_style='mitre', mitre_limit=2.0)
        if not core.is_empty and core.area > 4.:
            part['dark'] += _wall(core, z + .42, z + eave - .15)
            # warm stall counter base & upper signage fascia band
            counter = shapely.buffer(g, -.42, join_style='mitre', mitre_limit=2.0)
            if not counter.is_empty:
                part['wall'] += _wall(counter, z + .42, z + 1.15)
                part['accent'] += _wall(counter, z + eave - .85, z + eave - .45)
        else:
            part['dark'] += _wall(shapely.buffer(g, -.15), z + .42, z + eave - .15)
        # perimeter timber columns around exterior & any courtyard holes
        for a, b in _edges(g):
            L = float(np.hypot(*(b - a)))
            n = max(1, int(round(L / 4.8)))
            t = (b - a) / L
            nrm = np.array([-t[1], t[0]])  # inward
            for i in range(n + 1):
                p = a + t * (L * i / n) + nrm * .25
                part['timber'] += _post(p, .16, z + .4, z + eave - .1, 6)
    else:
        # enclosed park service/utility pavilion with upper dark louver band
        part['wall'] += _wall(g, z + .42, z + eave - .75)
        part['dark'] += _wall(shapely.buffer(g, -.08), z + eave - .75, z + eave - .1)
    # overhanging hipped roof & cream fascia
    tris, rg = _hip_roof(g, z + eave, rise, over=over, slope=slope)
    part[roof_key] += tris
    if not rg.is_empty:
        part['trim'] += _wall(rg, z + eave - .32, z + eave + .02)
    return g


@landmark('r14084327', name='East Coast Lagoon Food Village', high=7.1, year=1978, floors=1, solid=-.5, judged=True)
def east_coast_lagoon_food_village(geom, z):
    """Open-air beachfront hawker village: single-storey colonnaded stall pavilions around a central dining courtyard with overhanging terracotta-brown hipped roofs, raised pyramid lanterns and courtyard parasols."""
    part = {k: [] for k in RGB}
    g = _pavilion(part, geom, z, eave=3.5, rise=2.3, over=.8, slope=.52)
    # orient frame along the courtyard ring
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u)
    d = np.array([-u[1], u[0]])
    # raised pyramid dining pavilion tops along the roof wings + courtyard paving & parasols
    if g.interiors:
        hole = shapely.Polygon(g.interiors[0])
        hc = np.array(hole.centroid.coords[0])
        part['pave'] += _solid(shapely.buffer(hole, .25), z - .3, z + .14)
        # 4 corner pyramid lanterns centered on the courtyard roof ring
        for su in (-1, 1):
            for sd in (-1, 1):
                p = hc + u * (su * 14.8) + d * (sd * 9.0)
                if shapely.contains_xy(g, p[0], p[1]):
                    _pyramid_top(part, p[0], p[1], u, d, 6.8, 6.4, z, 4.9, 7.1)
        # 2 central wing lanterns on the long front & back sides
        for sd in (-1, 1):
            p = hc + d * (sd * 9.2)
            if shapely.contains_xy(g, p[0], p[1]):
                _pyramid_top(part, p[0], p[1], u, d, 8.2, 6.2, z, 4.9, 7.0)
        # courtyard dining parasols (2 rows x 3)
        for idx, au in enumerate((-9.5, 0.0, 9.5)):
            for jdx, ad in enumerate((-2.8, 2.8)):
                p = hc + u * au + d * ad
                if shapely.contains_xy(shapely.buffer(hole, -2.0), p[0], p[1]):
                    _umbrella(part, p[0], p[1], z, 'canopy' if (idx + jdx) % 2 == 0 else 'accent', r=1.85)
    return _parts(part, RGB, FINE)


@landmark('w1055571760', name='East Coast Lagoon Food Village', high=6.8, year=1978, floors=1, solid=-.5, judged=True)
def lagoon_food_village_west_wing(geom, z):
    """Lagoon-facing hawker wing of East Coast Lagoon Food Village with overhanging terracotta-brown hipped roof and raised pyramid roof vents."""
    part = {k: [] for k in RGB}
    g = _pavilion(part, geom, z, eave=3.5, rise=2.2, over=.75, slope=.52)
    q = shapely.get_coordinates(shapely.minimum_rotated_rectangle(g))[:4]
    e = max(zip(q, np.roll(q, -1, 0)), key=lambda p: np.hypot(*(p[1] - p[0])))
    u = e[1] - e[0]; u = u / np.hypot(*u)
    d = np.array([-u[1], u[0]])
    c = np.array(g.centroid.coords[0])
    for au in (-8.5, 7.5):
        p = c + u * au
        if shapely.contains_xy(shapely.buffer(g, 1.5), p[0], p[1]):
            _pyramid_top(part, p[0], p[1], u, d, 7.2, 6.4, z, 4.8, 6.8)
    return _parts(part, RGB, FINE)


def _small_pavilion(geom, z, rise=2.1, cap=False, open_air=True):
    part = {k: [] for k in RGB}
    _pavilion(part, geom, z, eave=3.4 if open_air else 3.1, rise=rise, over=.7 if open_air else .6, slope=.55, roof_key='cap' if cap else 'roof', open_air=open_air)
    return _parts(part, RGB, FINE)


@landmark('w1055571756', name='East Coast Lagoon Food Village', high=5.6, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_pavilion_ne1(geom, z):
    """East Coast Lagoon Food Village dining pavilion."""
    return _small_pavilion(geom, z, rise=2.2, cap=True)


@landmark('w1055571757', name='East Coast Lagoon Food Village', high=5.6, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_pavilion_ne2(geom, z):
    """East Coast Lagoon Food Village dining pavilion."""
    return _small_pavilion(geom, z, rise=2.2, cap=False)


@landmark('w1055571758', name='East Coast Lagoon Food Village', high=5.4, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_pavilion_se(geom, z):
    """East Coast Lagoon Food Village beachfront dining pavilion."""
    return _small_pavilion(geom, z, rise=2.0, cap=False)


@landmark('w1055571759', name='East Coast Lagoon Food Village', high=5.5, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_pavilion_nw(geom, z):
    """East Coast Lagoon Food Village lagoon-side pavilion."""
    return _small_pavilion(geom, z, rise=2.1, cap=False)


@landmark('w1055571761', name='East Coast Lagoon Food Village', high=5.2, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_pavilion_kiosk(geom, z):
    """East Coast Lagoon Food Village kiosk pavilion."""
    return _small_pavilion(geom, z, rise=1.8, cap=True)


@landmark('w1055571762', name='East Coast Lagoon Food Village', high=5.6, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_pavilion_sw(geom, z):
    """East Coast Lagoon Food Village southwest dining pavilion."""
    return _small_pavilion(geom, z, rise=2.2, cap=True)


@landmark('w1055571763', name='East Coast Lagoon Food Village', high=4.8, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_pavilion_south(geom, z):
    """East Coast Lagoon Food Village small beachfront shelter."""
    return _small_pavilion(geom, z, rise=1.5, cap=True)


@landmark('w174717974', name='East Coast Park Pavilion', high=4.6, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_carpark_pavilion_a(geom, z):
    """Low park service pavilion beside Car Park E2."""
    return _small_pavilion(geom, z, rise=1.5, cap=False, open_air=False)


@landmark('w174717975', name='East Coast Park Pavilion', high=4.6, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_carpark_pavilion_b(geom, z):
    """Low park service pavilion beside Car Park E2."""
    return _small_pavilion(geom, z, rise=1.5, cap=False, open_air=False)
