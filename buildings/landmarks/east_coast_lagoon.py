"""East Coast Lagoon: Singapore Wake Park, Aloha Sea Sports Centre and beachside pavilion."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.shapes import _beam, _cap, _edges, _parts, _post, _quad, _solid, _wall
from .east_coast_lagoon_food_village import _hip_roof

ROOF_SLATE = 0x6b5c52
ROOF_CLAY = 0x9c553b
TRIM = 0xf2ead9
WALL = 0xede5d4
DECK = 0xbe9a74
TIMBER = 0x7a5438
DARK = 0x35312c
STEEL = 0xc2c8cc
CABLE = 0x3b4046
TEAL = 0x2b9eb3
CORAL = 0xd9644a
YELLOW = 0xe8b931

RGB = dict(
    roof=ROOF_SLATE, clay=ROOF_CLAY, trim=TRIM, wall=WALL, deck=DECK,
    timber=TIMBER, dark=DARK, steel=STEEL, cable=CABLE, teal=TEAL, coral=CORAL, yellow=YELLOW,
)
FINE = dict(
    roof=28., clay=26., trim=12., wall=22., deck=14., timber=6.,
    dark=16., steel=14., cable=12., teal=7., coral=7., yellow=7.,
)

# 6 cable-ski pylons around the East Coast Lagoon perimeter (SVY21 x, y, local water dz relative to w174717970)
LAGOON_CENTER = np.array([39071.9, 32088.1])
MASTS = (
    (38927.8, 32074.7, 0.37),   # W
    (39010.2, 32150.6, 1.67),   # NW
    (39130.1, 32157.1, 1.93),   # NE
    (39212.9, 32091.2, 1.74),   # E
    (39123.3, 32026.7, 0.04),   # SE
    (39015.9, 32022.5, -0.06),  # SW
)


def _kicker(part, cx, cy, z0, heading_deg, length, width, h_high, col):
    """Floating wakeboard kicker ramp on the lagoon surface."""
    th = math.radians(heading_deg)
    u = np.array([math.cos(th), math.sin(th)])
    v = np.array([-u[1], u[0]])
    hl, hw = length * .5, width * .5
    P = lambda a, b, h: (cx + a * u[0] + b * v[0], cy + a * u[1] + b * v[1], z0 + h)
    # floating base & sloped ramp
    b0, b1, b2, b3 = P(-hl, -hw, .05), P(hl, -hw, .05), P(hl, hw, .05), P(-hl, hw, .05)
    t0, t1, t2, t3 = P(-hl, -hw, .22), P(hl, -hw, h_high), P(hl, hw, h_high), P(-hl, hw, .22)
    part[col] += _quad(t0, t1, t2, t3)                       # sloped riding surface
    part['dark'] += _quad(b1, b2, t2, t1)                    # tall back face
    part['dark'] += _quad(b0, b1, t1, t0) + _quad(b2, b3, t3, t2)  # side skirts
    part['dark'] += _quad(b3, b0, t0, t3)                    # low entry lip


def _funbox(part, cx, cy, z0, heading_deg, length, width, h_top, col):
    """Floating wakeboard funbox (up-ramp, flat deck, down-ramp)."""
    th = math.radians(heading_deg)
    u = np.array([math.cos(th), math.sin(th)])
    v = np.array([-u[1], u[0]])
    hl, hw, fl = length * .5, width * .5, length * .26
    P = lambda a, b, h: (cx + a * u[0] + b * v[0], cy + a * u[1] + b * v[1], z0 + h)
    pts_a = (-hl, -fl, fl, hl)
    pts_h = (.2, h_top, h_top, .2)
    for (a0, h0), (a1, h1) in zip(zip(pts_a[:-1], pts_h[:-1]), zip(pts_a[1:], pts_h[1:])):
        part[col] += _quad(P(a0, -hw, h0), P(a1, -hw, h1), P(a1, hw, h1), P(a0, hw, h0))
        part['dark'] += _quad(P(a0, -hw, .05), P(a1, -hw, .05), P(a1, -hw, h1), P(a0, -hw, h0))
        part['dark'] += _quad(P(a1, hw, .05), P(a0, hw, .05), P(a0, hw, h0), P(a1, hw, h1))


@landmark('w174717970', name='Singapore Wake Park', high=12.6, year=2016, floors=1, solid=-.5, judged=True)
def singapore_wake_park(geom, z):
    """Singapore Wake Park and East Coast Lagoon cable-ski system: open-air beachfront clubhouse and cafe deck, timber starting dock, six perimeter steel cable masts with overhead carrier loop, and floating wakeboard ramps."""
    part = {k: [] for k in RGB}
    g = shapely.simplify(max(shapely.get_parts(geom), key=shapely.area), .2)
    # clubhouse & Coastal Rhythm cafe-bar on mapped footprint
    part['deck'] += _solid(shapely.buffer(g, .6, join_style='mitre', mitre_limit=2.0), z - .5, z + .42)
    core = shapely.buffer(g, -.55, join_style='mitre', mitre_limit=2.0)
    if not core.is_empty and core.area > 6.:
        part['dark'] += _wall(core, z + .42, z + 3.25)
        part['wall'] += _wall(shapely.buffer(g, -.42, join_style='mitre', mitre_limit=2.0), z + .42, z + 1.15)
    for a, b in _edges(g):
        L = float(np.hypot(*(b - a)))
        n = max(1, int(round(L / 4.8)))
        t = (b - a) / L
        nrm = np.array([-t[1], t[0]])
        for i in range(n + 1):
            part['timber'] += _post(a + t * (L * i / n) + nrm * .22, .15, z + .4, z + 3.3, 6)
    tris, rg = _hip_roof(g, z + 3.35, 2.1, over=.85, slope=.48)
    part['roof'] += tris
    if not rg.is_empty:
        part['trim'] += _wall(rg, z + 3.05, z + 3.37)

    # timber starting dock extending into the southwest corner of the lagoon
    p0 = np.array([38961.5, 32010.0])
    p1 = np.array([38983.0, 32025.5])
    du = p1 - p0; L = float(np.hypot(*du)); du /= L
    dv = np.array([-du[1], du[0]])
    dock_poly = shapely.Polygon([p0 - dv * 3.0, p1 - dv * 3.2, p1 + dv * 3.2, p0 + dv * 3.0])
    part['deck'] += _solid(dock_poly, z + .2, z + .55)
    for f in (.15, .5, .85):
        for s in (-2.6, 2.6):
            part['timber'] += _post(p0 + du * (L * f) + dv * s, .18, z - 1.2, z + .45, 6)
    # small starter shelter canopy near dock head
    sh_c = p0 + du * (L * .62)
    sh_poly = shapely.Polygon([sh_c - du * 2.4 - dv * 2.4, sh_c + du * 2.4 - dv * 2.4, sh_c + du * 2.4 + dv * 2.4, sh_c - du * 2.4 + dv * 2.4])
    for sx in (-2.0, 2.0):
        for sy in (-2.0, 2.0):
            part['timber'] += _post(sh_c + du * sx + dv * sy, .11, z + .55, z + 3.1, 5)
    st, srg = _hip_roof(sh_poly, z + 3.1, 1.1, over=.4, slope=.45, step=2.5)
    part['teal'] += st
    if not srg.is_empty:
        part['trim'] += _wall(srg, z + 2.9, z + 3.12)

    # 6 perimeter cable-ski masts + outward guy wires + overhead carrier cable loop
    tops = []
    for mx, my, dz in MASTS:
        base_xy = np.array([mx, my])
        out = base_xy - LAGOON_CENTER
        out /= float(np.hypot(*out))
        top_xy = base_xy + out * 1.4
        z_w = z + dz
        base_pt = (mx, my, z_w - 1.2)
        top_pt = (top_xy[0], top_xy[1], z_w + 10.6)
        tops.append((top_xy[0], top_xy[1], z_w + 10.1))
        # steel mast shaft & yellow float collar at water level
        part['steel'] += _beam(base_pt, top_pt, .42)
        part['yellow'] += _post(base_xy, .48, z_w - .1, z_w + .75, 6)
        # pulley crossarm at top pointing inward
        arm_end = (top_xy[0] - out[0] * 1.5, top_xy[1] - out[1] * 1.5, z_w + 10.1)
        part['steel'] += _beam((top_xy[0], top_xy[1], z_w + 10.1), arm_end, .24)
        # rear guy-wire anchor to shore
        anch_xy = base_xy + out * 13.5
        part['cable'] += _beam(top_pt, (anch_xy[0], anch_xy[1], z_w - .2), .09)

    for i in range(len(tops)):
        a, b = tops[i], tops[(i + 1) % len(tops)]
        part['cable'] += _beam(a, b, .14)

    # 4 floating wakeboard obstacles along the cable track
    _kicker(part, 39068.0, 32026.0, z + .05, 8., 8.5, 3.2, 1.35, 'teal')
    _funbox(part, 39168.0, 32062.0, z + .90, 42., 15.0, 3.2, 1.15, 'yellow')
    _kicker(part, 39072.0, 32150.0, z + 1.80, 184., 8.5, 3.2, 1.35, 'coral')
    _kicker(part, 38968.0, 32112.0, z + 1.00, 228., 8.0, 3.0, 1.30, 'teal')

    return _parts(part, RGB, FINE)


@landmark('w172471277', name='Aloha Sea Sports Centre', high=6.0, year=1985, floors=1, solid=-.5, judged=True)
def aloha_sea_sports_centre(geom, z):
    """Low beachfront watersports clubhouse beside East Coast Lagoon Food Village: sand-coloured pavilion on a timber deck with shaded open veranda, wide overhanging coastal roof and colourful board racks."""
    part = {k: [] for k in RGB}
    g = shapely.simplify(max(shapely.get_parts(geom), key=shapely.area), .2)
    # raised coastal deck & plinth
    part['deck'] += _solid(shapely.buffer(g, .7, join_style='mitre', mitre_limit=2.0), z - .5, z + .38)
    # main walls inset slightly to create a shaded veranda
    core = shapely.buffer(g, -.9, join_style='mitre', mitre_limit=2.0)
    if not core.is_empty and core.area > 10.:
        part['wall'] += _wall(core, z + .38, z + 3.25)
        # dark recessed glazing / open gear-bay band along outer core walls
        part['dark'] += _wall(shapely.buffer(core, .05), z + 1.05, z + 2.65)
    else:
        part['wall'] += _wall(g, z + .38, z + 3.25)
    # perimeter veranda timber columns
    for a, b in _edges(g):
        L = float(np.hypot(*(b - a)))
        n = max(1, int(round(L / 4.8)))
        t = (b - a) / L
        nrm = np.array([-t[1], t[0]])
        for i in range(n + 1):
            part['timber'] += _post(a + t * (L * i / n) + nrm * .2, .15, z + .38, z + 3.3, 6)
        # colourful surf/windsurf board rack accents on long beachside edges
        if L > 14.:
            out = np.array([t[1], -t[0]])
            for k, col in enumerate(('teal', 'yellow', 'coral')):
                s0 = L * (.25 + k * .18)
                p = a + t * s0 + out * .15
                q = a + t * (s0 + 1.6) + out * .15
                part[col] += _quad((*p, z + .6), (*q, z + .6), (*q, z + 2.3), (*p, z + 2.3))
    # wide overhanging coastal slate-brown hipped roof & cream fascia
    tris, rg = _hip_roof(g, z + 3.35, 2.5, over=.95, slope=.46)
    part['roof'] += tris
    if not rg.is_empty:
        part['trim'] += _wall(rg, z + 3.02, z + 3.37)
    return _parts(part, RGB, FINE)


@landmark('w172471290', name='East Coast Park Pavilion', high=4.9, year=1978, floors=1, solid=-.4, judged=True)
def lagoon_beach_toilet_pavilion(geom, z):
    """Single-storey beachfront toilet and shower pavilion between East Coast Lagoon and Aloha Sea Sports Centre."""
    part = {k: [] for k in RGB}
    g = shapely.simplify(max(shapely.get_parts(geom), key=shapely.area), .2)
    part['wall'] += _solid(g, z - .5, z + 2.35)
    part['dark'] += _wall(shapely.buffer(g, -.08), z + 2.35, z + 3.05)
    tris, rg = _hip_roof(g, z + 3.1, 1.8, over=.75, slope=.52)
    part['clay'] += tris
    if not rg.is_empty:
        part['trim'] += _wall(rg, z + 2.82, z + 3.12)
    return _parts(part, RGB, FINE)
