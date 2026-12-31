"""PARKROYAL Collection Pickering."""
import math
import numpy as np
import shapely
from ..catalogue import landmark
from ..kit.mall import bush, word
from ..kit.shapes import Walls, _cap, _lathe, _quad, _wall
from ..kit.tower import CURTAIN, TEAL, Tower

# Facade & concrete palette (matched to Hong Lim Park elevation)
GLASS_FRAME = 0x38565d
SOFFIT = 0x525550
STRATA = (0xdad6cb, 0xc8c3b8, 0xb8b3a8)
SHADOW_BAND = 0x5c5e58
COL_COL = 0xf0ede6
DECK_STONE = 0xdad5c9
POOL = 0x4b8796
CORE_DARK = 0x364045
CHECK_A, CHECK_B = 0xdad8d1, 0x9aa09e
ROOF = 0x8f9491
SIGN_RED = 0xb83834
SIGN_TEXT = 0xebe9e2

# Lush tropical greens: bright overhanging lime to deep shaded canopy
GREENS = (0x85b040, 0x6d9735, 0x557f2d, 0x406724)
DRAPE = (0x8cb844, 0x76a238, 0x5f8b30)

# Iconic 5th-floor birdcage cabanas (left bay -> right bay)
BIRDCAGES = (
    (-53.0, 14.8, 0xd4b58e, 1.7, 5.6),
    (-40.2, 15.0, 0xb5d1dc, 1.8, 5.9),
    (-34.8, 14.2, 0xe8e2d4, 1.5, 5.1),
    (-1.5, 14.4, 0xdcd789, 1.6, 5.4),
    (3.8, 14.8, 0x9cc5d5, 1.7, 5.6),
    (11.5, 15.0, 0xe4dc92, 1.8, 6.0),
    (23.5, 15.2, 0xd26a68, 1.9, 6.3),
)


def _rect(L, u0, u1, v0, v1):
    return shapely.Polygon([L(u0, v0), L(u1, v0), L(u1, v1), L(u0, v1)])


def _tree(s, p, h0, r, h, rng, fine=14.):
    """Multi-lobed tropical tree or tall shrub for sky gardens and podium."""
    s.add(0x5a4c3f, _lathe(p[0], p[1], [(r * .14, 0), (r * .10, h * .45)], s.z + h0, 4), fine)
    c0 = int(rng.choice(GREENS))
    s.add(c0, _lathe(p[0], p[1], [(r * .52, h * .28), (r, h * .55), (r * .78, h * .85), (0, h)], s.z + h0, 5), fine)
    ang = rng.uniform(0, 2 * math.pi)
    off = r * rng.uniform(.38, .62)
    q = p + np.array([math.cos(ang), math.sin(ang)]) * off
    rr = r * rng.uniform(.58, .80)
    hh = h * rng.uniform(.62, .86)
    s.add(int(rng.choice(GREENS)), bush(q[0], q[1], s.z + h0 + h * .18, rr, hh, 5), fine)


def _birdcage(s, p, h0, rgb, r, h):
    """Sculpted lantern-shaped birdcage cabana on the 5th-floor pool terrace."""
    prof = [
        (r * .88, 0.),
        (r, h * .16),
        (r * .98, h * .54),
        (r * .74, h * .76),
        (r * .44, h * .90),
        (r * .24, h * .97),
        (0., h),
    ]
    s.add(rgb, _lathe(p[0], p[1], prof, s.z + h0, 10), 12.)
    s.add(0x4a4d4a, _lathe(p[0], p[1], [(r * .72, 0.), (r * .72, h * .48), (0., h * .48)], s.z + h0, 8), 10.)


def _drape_edge(s, pts, h_top, drop_lo, drop_hi, rng, fine=14., out=.38, rise=.55):
    """Bright-green overhanging plant bolster spilling over a curved slab edge."""
    for j in range(len(pts) - 1):
        p0, p1 = pts[j], pts[j + 1]
        seg = p1 - p0
        L = np.hypot(*seg)
        if L < .1:
            continue
        n = np.array([seg[1], -seg[0]]) / L
        if n @ s.f < 0:
            n = -n
        d0 = rng.uniform(drop_lo, drop_hi)
        d1 = rng.uniform(drop_lo, drop_hi)
        a0, a1 = p0 + n * out, p1 + n * out
        b0, b1 = p0 + n * (out * .45), p1 + n * (out * .45)
        col = DRAPE[(j + int(h_top)) % len(DRAPE)]
        s.add(col, _quad((*p0, s.z + h_top + rise), (*p1, s.z + h_top + rise), (*a1, s.z + h_top + rise * .6), (*a0, s.z + h_top + rise * .6)), fine)
        s.add(col, _quad((*a0, s.z + h_top - d0), (*a1, s.z + h_top - d1), (*a1, s.z + h_top + rise * .6), (*a0, s.z + h_top + rise * .6)), fine)
        s.add(GREENS[3], _quad((*b0, s.z + h_top - d0), (*b1, s.z + h_top - d1), (*a1, s.z + h_top - d1), (*a0, s.z + h_top - d0)), fine)


@landmark('w172271707', high=89.1, year=2013, floors=16, solid=-1.0, pieces=0.)
def parkroyal_pickering(geom, z):
    """Hotel-in-a-garden by WOHA: sculpted contoured concrete podium with cascading greenery, 5th-floor colonnade with colourful birdcage cabanas, and three dark-teal glass towers framing three cantilevered sky gardens."""
    s = Tower(geom, z, 29., 41, True)
    L = lambda u, v: s.c + s.r * u + s.f * v
    rng = np.random.default_rng(17)

    # ── 1. Sculpted contoured concrete podium (0 to 24.4 m) ─────────────────────
    podium_core = _rect(L, -78.2, 44.6, -15.6, 13.8)
    s.box(podium_core, -1., 24.2, SHADOW_BAND, DECK_STONE, 24.)

    # Stratified undulating horizontal concrete ledges wrapping the podium
    xs_pod = np.linspace(-78.8, 45.4, 34)
    n_strata = 12
    for k in range(n_strata):
        h0 = k * (24.0 / n_strata)
        h1 = h0 + 1.45
        taper = 1.0 - .015 * k
        wave = (1.35 * np.sin(xs_pod * .095 + k * .48)
                + .65 * np.sin(xs_pod * .23 - k * .32)
                + .32 * np.cos(xs_pod * .41 + k * .7))
        vf = 15.2 + taper * 1.4 + wave
        vb = -16.2 - .4 * np.sin(xs_pod * .08 + k * .4)
        front = [L(u, v) for u, v in zip(xs_pod, vf)]
        back = [L(u, v) for u, v in zip(xs_pod[::-1], vb[::-1])]
        slab = shapely.make_valid(shapely.Polygon([*front, *back]))
        if slab.is_empty:
            continue
        s.add(STRATA[k % len(STRATA)], _wall(slab, z + h0, z + h1) + _cap(slab, z + h1), 20.)

    # Four major lush green planter terraces cascading down the contoured podium
    for ti, th in enumerate((5.8, 11.8, 17.8, 24.2)):
        wave = 1.5 * np.sin(xs_pod * .095 + ti * 1.35) + .7 * np.sin(xs_pod * .24 - ti * .6)
        vf = 16.5 + wave
        front = [L(u, v) for u, v in zip(xs_pod, vf)]
        inner = [L(u, v - 3.2) for u, v in zip(xs_pod[::-1], vf[::-1])]
        ledge = shapely.make_valid(shapely.Polygon([*front, *inner]))
        s.add(GREENS[1], _cap(ledge, z + th + .22), 16.)
        _drape_edge(s, front, th, 1.8, 3.0, rng, fine=14., out=.44, rise=.65)
        for u in np.linspace(-76., 43., 20):
            v_loc = 15.0 + 1.4 * math.sin(u * .095 + ti * 1.35) + rng.uniform(-1.0, .7)
            r = rng.uniform(1.4, 2.5)
            s.add(int(rng.choice(GREENS[:3])), bush(*L(u, v_loc), z + th + .15, r, r * rng.uniform(1.1, 1.5), 5), 14.)

    # Elevated podium bridge connecting to One Upper Pickering (u = 45.0..79.2, h = 13..24.4)
    bridge = _rect(L, 45.0, 79.2, -16.0, 15.6)
    s.box(bridge, 13.0, 24.2, SHADOW_BAND, DECK_STONE, 24.)
    for k in range(6):
        bh = 13.2 + k * 1.85
        s.add(STRATA[k % len(STRATA)], _wall(_rect(L, 45.0, 79.2, -16.3, 16.2 + .2 * (k % 2)), z + bh, z + bh + 1.25), 18.)
    s.add(GREENS[1], _cap(_rect(L, 45.5, 78.6, 12.0, 16.2), z + 24.4), 16.)
    _drape_edge(s, [L(u, 16.3) for u in np.linspace(45.5, 78.8, 10)], 24.2, 1.4, 2.2, rng, fine=14., out=.35)
    for u in (52., 62., 72.):
        for v in (-12.5, 0., 12.5):
            p = L(u, v)
            s.add(COL_COL, _lathe(p[0], p[1], [(.7, 0.), (.65, 13.2)], z, 8), 16.)

    # ── 2. 5th-floor pool terrace, tall colonnade & birdcage cabanas (24.2 to 33.6 m) ──
    s.add(POOL, _cap(_rect(L, -74., 41., 9.5, 13.6), z + 24.35), 16.)

    # Checkered pale-grey & off-white stone core under the center tower
    center_core = _rect(L, -20.5, -10.5, -10.5, 7.5)
    s.box(center_core, 24.2, 33.6, CHECK_A, CHECK_A, 18.)
    for ci in range(4):
        for cj in range(3):
            if (ci + cj) % 2:
                u0, u1 = -20.5 + ci * 2.5, -20.5 + (ci + 1) * 2.5
                h0, h1 = 24.4 + cj * 3.0, 24.4 + (cj + 1) * 3.0
                s.add(CHECK_B, _quad((*L(u0, 7.62), z + h0), (*L(u1, 7.62), z + h0), (*L(u1, 7.62), z + h1), (*L(u0, 7.62), z + h1)), 12.)
    # Shaded dark cores under outer towers
    s.box(_rect(L, -72.5, -62.0, -11.5, 3.0), 24.2, 33.6, CORE_DARK, CORE_DARK, 18.)
    s.box(_rect(L, 31.0, 41.5, -11.5, 3.0), 24.2, 33.6, CORE_DARK, CORE_DARK, 18.)

    # Tall pale cylindrical columns supporting the 3 towers and 2 sky-garden bays
    col_us_towers = (
        (-74.6, -69.6, -64.6, -59.8),
        (-22.8, -18.0, -13.0, -8.2),
        (29.0, 33.8, 38.8, 43.6),
    )
    for group in col_us_towers:
        for u in group:
            for v in (16.0, 6.2, -4.0, -14.8):
                p = L(u, v)
                s.add(COL_COL, _lathe(p[0], p[1], [(.62, 0.), (.58, 9.6)], z + 24.2, 8), 16.)
    for u in (-52.5, -45.5, -38.0, -30.5, -1.0, 6.5, 14.0, 21.2):
        for v in (12.2, 2.5, -6.5, -13.8):
            p = L(u, v)
            s.add(COL_COL, _lathe(p[0], p[1], [(.58, 0.), (.54, 9.6)], z + 24.2, 8), 16.)

    # Colourful birdcage cabanas & garden trees on the 5th-floor terrace
    for u, v, rgb, r, h in BIRDCAGES:
        _birdcage(s, L(u, v), 24.3, rgb, r, h)
    for u in np.linspace(-73., 42., 14):
        if any(abs(u - bu) < 3.0 for bu, *_ in BIRDCAGES):
            continue
        _tree(s, L(u, rng.uniform(13.2, 15.6)), 24.3, rng.uniform(1.6, 2.4), rng.uniform(4.0, 6.8), rng, fine=14.)

    # ── 3. Three projecting dark-teal glass towers (33.6 to 89.0 m) ──────────────
    towers = (
        (-76.0, -58.5, -16.5, 16.8),   # East (left) tower
        (-24.1, -6.9, -16.6, 16.6),    # Center tower
        (27.7, 44.9, -16.6, 16.4),     # West (right) tower
    )
    for idx, (u0, u1, v0, v1) in enumerate(towers):
        poly = _rect(L, u0, u1, v0, v1)
        s.add(SOFFIT, [(a, c, b) for a, b, c in _cap(poly, z + 33.6)], 20.)
        s.clad(poly, 33.6, 89.0, GLASS_FRAME, 20, CURTAIN, TEAL, ROOF)
        s.add(GLASS_FRAME, _wall(poly, z + 88.8, z + 90.0), 18.)
        # Pale architectural side-return frame set back from the front glass on outer towers
        if idx in (0, 2):
            side_u0, side_u1 = (u0 - .15, u0 + 1.4) if idx == 0 else (u1 - 1.4, u1 + .15)
            s.box(_rect(L, side_u0, side_u1, v0 + 1.0, v1 - 6.5), 84.0, 90.0, 0xd8d8d2, 0xd8d8d2, 16.)

    # PARKROYAL COLLECTION rooftop sign with red bar on top-right of West tower
    sign_u0, sign_u1 = 30.2, 43.8
    sign_v = 16.55
    s.add(SIGN_RED, _quad((*L(sign_u0, sign_v), z + 85.8), (*L(sign_u1, sign_v), z + 85.8), (*L(sign_u1, sign_v), z + 86.25), (*L(sign_u0, sign_v), z + 86.25)), 14.)
    word(s, 'PARKROYAL', L(37.0, sign_v), s.f, 86.6, 1.8, SIGN_TEXT, out=.15)

    # ── 4. Two deeply recessed connecting glass wings (33.6 to 78.6 m) ───────────
    bays = (
        (-58.6, -24.0),   # Left bay
        (-7.0, 27.7),     # Right bay
    )
    for u0, u1 in bays:
        wing = _rect(L, u0, u1, -11.5, -1.8)
        s.add(SOFFIT, [(a, c, b) for a, b, c in _cap(wing, z + 33.6)], 20.)
        s.clad(wing, 33.6, 78.6, GLASS_FRAME, 18, CURTAIN, TEAL, GREENS[2])
        for u in np.linspace(u0 + 3.0, u1 - 3.0, 6):
            _tree(s, L(u, rng.uniform(-7.0, -2.5)), 78.6, rng.uniform(1.8, 2.7), rng.uniform(3.8, 6.2), rng, fine=14.)

    # ── 5. Three cantilevered sky-garden decks per bay (33.6, 51.6, 69.6 m) ──────
    sky_levels = (33.6, 51.6, 69.6)
    for bi, (u0, u1) in enumerate(bays):
        xs_bay = np.linspace(u0 - .2, u1 + .2, 17)
        for li, h in enumerate(sky_levels):
            t = np.linspace(0., math.pi, len(xs_bay))
            arch = 16.4 + 1.4 * np.cos(2 * t) + .65 * np.sin(3 * t + li * 1.1 + bi * .8)
            front = [L(u, v) for u, v in zip(xs_bay, arch)]
            back = [L(u, -2.2) for u in xs_bay[::-1]]
            slab = shapely.make_valid(shapely.Polygon([*front, *back]))
            if slab.is_empty:
                continue
            # Sculpted cantilevered slab: visible shadowed soffit + pale concrete lip
            s.add(SOFFIT, [(a, c, b) for a, b, c in _cap(slab, z + h - 1.35)], 18.)
            s.add(SOFFIT, _wall(slab, z + h - 1.35, z + h - .40), 18.)
            s.add(STRATA[0], _wall(slab, z + h - .40, z + h + .15), 16.)
            s.add(GREENS[2], _cap(slab, z + h + .18), 16.)

            # Sleeker bright-green overhanging plant ribbon so the curved soffit shows underneath
            _drape_edge(s, front, h + .15, .65, 1.25, rng, fine=14., out=.38, rise=.45)

            # Varied-height tropical trees with natural gaps revealing the dark glass behind
            for ti, u in enumerate(np.linspace(u0 + 2.5, u1 - 2.5, 7)):
                edge_boost = 1.35 if min(u - u0, u1 - u) < 6.0 else (1.1 if ti == 3 else .72)
                v_pos = rng.uniform(4.5, 13.5)
                r = rng.uniform(1.7, 2.7) * edge_boost
                th = rng.uniform(4.2, 7.6) * edge_boost
                _tree(s, L(u, v_pos), h + .15, r, th, rng, fine=14.)
            # Low lush shrub fringe along the front planter lip
            for u in np.linspace(u0 + 2.0, u1 - 2.0, 10):
                idx = int(np.clip((u - u0) / (u1 - u0) * (len(arch) - 1), 0, len(arch) - 1))
                v_pos = arch[idx] - rng.uniform(1.3, 3.0)
                r = rng.uniform(1.2, 2.0)
                s.add(int(rng.choice(GREENS[:3])), bush(*L(u, v_pos), z + h + .15, r, r * rng.uniform(1.0, 1.4), 5), 14.)

    return s.out(Walls)
