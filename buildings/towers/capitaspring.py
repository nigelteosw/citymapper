"""CapitaSpring, 280 m, 2021: pale silver fins over dark glass. Round the middle, about 100 m up, and over the lowest storeys the wall steps back into shade with
planting, and the fins run on across the gap, bending aside in soft curves. A roof garden stands inside the same fins. No night photo seen."""
import math
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam, _cap, _edges, _quad
from ..kit.tower import CURTAIN, DARK, FINS

ALU, SHADE, LEAF = 0xc9ced2, 0x343c3e, (0x3f6436, 0x55803f, 0x476f39)


def _ribbon(s, q, t, o, h0, h1, du, n):
    """One fin from h0 to h1 that wanders sideways by du(share of the way up): a shallow V in section, 1 m deep."""
    def row(k):
        v = k / n; m = q + t * du(v); h = s.z + h0 + (h1 - h0) * v
        return (*(m - t * .25 - o * .7), h), (*(m + o * .3), h), (*(m + t * .25 - o * .7), h)
    for k in range(n):
        a, b = row(k), row(k + 1); s.add(ALU, _quad(a[0], a[1], b[1], b[0]) + _quad(a[1], a[2], b[2], b[1]), 14.)


def _curtain(s, a, b, h0, h1, start=0):
    """Fins across an opening on the face from a to b, about 2.7 m apart, so that some gaps grow wide and others narrow."""
    L = np.hypot(*(b - a)); t = (b - a) / L; o = np.array([t[1], -t[0]]); n = max(1, round(L / 2.7))
    for i in range(n):
        A = 2.2 * math.sin((start + i) * 1.05) * (min(i, n - 1 - i, 2) / 2)          # the outermost fins stay straight, at the corners
        _ribbon(s, a + t * L * (i + .5) / n, t, o, h0, h1, lambda v, A=A: A * (math.sin(math.pi * v) + .35 * math.sin(2 * math.pi * v)), 6)
    return start + n


def _strip(a, b, deep=2.5):
    t = (b - a) / np.hypot(*(b - a)); o = np.array([t[1], -t[0]])
    return shapely.Polygon([a - t + o, b + t + o, b + t - o * deep, a - t - o * deep])


@tower('w694047464', 238., 280., floors=51, year=2021)
def capitaspring(s, p):
    pod, shaft = clean(p['w1157548671']), clean(p['w1157548672'])
    wall = lambda g, h0, h1, rgb=ALU, facade=FINS: s.clad(g, h0, h1, rgb, max(1, round(h1 / 5.5)), facade, DARK, LEAF[1])
    face = max(_edges(shaft), key=lambda e: np.hypot(*(e[1] - e[0])))                                   # the long street face
    wing = max((e for e in _edges(pod) if e[0][1] + e[1][1] > 59300 and e[1][1] < e[0][1]), key=lambda e: np.hypot(*(e[1] - e[0])))
    sa, sw = _strip(*face), _strip(*wing)
    # the foot: whole to 8 m, then set back behind the fins
    wall(pod, -1, 8); wall(clean(shapely.difference(pod, shapely.union(sa, sw))), 8, 26); wall(clean(shapely.difference(pod, sa)), 26, 30)
    wall(clean(shapely.difference(shaft, sa)), 27, 45); wall(shaft, 45, 92)
    for (a, b), h0, h1 in ((face, 7.8, 45.2), (wing, 7.8, 26.2)):
        _curtain(s, a, b, h0, h1, 2)
        t = (b - a) / np.hypot(*(b - a)); o = np.array([t[1], -t[0]])
        m, n = a - o * 2.4, b - o * 2.4; s.add(SHADE, _quad((*m, s.z + 8), (*n, s.z + 8), (*n, s.z + h1 - .3), (*m, s.z + h1 - .3)))      # shade behind the fins
        for k, u in enumerate(np.arange(5, np.hypot(*(b - a)) - 4, 10)):
            s.lathe(a + t * u - o * 1.3, [(1.5, 0), (2., 2.5), (0, 6)], 8 + (0, 9)[k % 2], LEAF[k % 3], 5, 8.)
    # the green band
    rec = clean(shaft.buffer(-2.5, join_style='mitre')); ring = shapely.difference(shaft, rec)
    wall(rec, 92, 112, SHADE, CURTAIN); s.add(SHADE, _cap(ring, s.z + 112)); wall(shaft, 112, 262)
    start = 0
    for a, b in _edges(shaft):
        start = _curtain(s, a, b, 91.6, 112.4, start)
        L = np.hypot(*(b - a)); t = (b - a) / L; o = np.array([t[1], -t[0]])
        for u in np.arange(5, L - 3, 11): s.lathe(a + t * u - o * 1.3, [(1.6, 0), (1.9, 2.5), (0, 6)], 92, LEAF[int(u) % 3], 5, 8.)
        if L > 25:                                                                      # platforms part way up the band
            for u0, h in ((.12, 99), (.55, 104)):
                m, n = a + t * L * u0 - o * .4, a + t * L * (u0 + .3) - o * .4; i, j = m - o * 2.2, n - o * 2.2
                s.add(0x8d9293, _quad((*m, s.z + h - .7), (*n, s.z + h - .7), (*n, s.z + h), (*m, s.z + h)), 12.)
                s.add(LEAF[1], _quad((*m, s.z + h), (*n, s.z + h), (*j, s.z + h), (*i, s.z + h)), 12.)
    # the roof garden, its fins parted at the middle of each side
    for a, b in _edges(shaft):
        L = np.hypot(*(b - a)); t = (b - a) / L; o = np.array([t[1], -t[0]]); n = max(1, round(L / 2.7))
        for i in range(n):
            d = L * (i + .5) / n - L / 2; A = math.copysign(4.5 * max(0, 1 - abs(d) / 9), d) if L > 20 else 0.
            _ribbon(s, a + t * (L / 2 + d), t, o, 261.7, 280, lambda v, A=A: A * math.sin(math.pi * v), 4)
        s.add(ALU, _beam((*a, s.z + 279.8), (*b, s.z + 279.8), .6), 8.)
    for x, y in shapely.get_coordinates(shapely.line_interpolate_point(shapely.buffer(shaft, -6).exterior, np.arange(0, 110, 18))):
        s.lathe((x, y), [(2.6, 0), (3., 3), (0, 7)], 261.7, LEAF[0], 5, 8.)
