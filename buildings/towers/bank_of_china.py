"""Bank of China: a white tower (168 m, 2000) with dark upright window strips and stepped shoulders, and in front of it the white stepped building of 1954.
No night photo seen."""
import numpy as np
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.shapes import _edges, _quad
from ..kit.tower import DARK, PIERS, PUNCHED


@tower('w106193390', 45., 168., floors=36, year=2000)
def bank_of_china(s, p):
    white, shade, ink = 0xd2d3cf, 0xbfc0bc, 0x3a434c
    g = clean(p['w172916312']); s.clad(g, -1, 150, white, 33, PIERS, DARK, shade)
    mid = grow(g, -2.5); s.clad(mid, 150, 160, white, 35, PIERS, DARK, shade)
    s.clad(grow(g, -5.5), 160, 168, white, 37, PIERS, DARK, shade)
    for a, b in _edges(g):                                                                  # a pair of dark strips up the middle of each broad face
        L = np.hypot(*(b - a)); t = (b - a) / L; o = np.array([t[1], -t[0]]) * .15
        if L < 11: continue
        for k in (-1.4, 1.4):
            m = (a + b) / 2 + t * k + o; s.add(ink, _quad((*(m - t * .6), s.z + 26), (*(m + t * .6), s.z + 26), (*(m + t * .6), s.z + 146), (*(m - t * .6), s.z + 146)), 9.)
    old = clean(p['w1075238476']); s.clad(old, -1, 44, white, 11, PUNCHED, DARK, shade)     # 1954: setbacks up to a small tower
    s.clad(grow(old, -2.5), 44, 52, white, 13, PUNCHED, DARK, shade); s.box(grow(old, -5), 52, 59, white, shade)
    for key in ('w1075238474', 'w1075238475', 'w1075238477', 'w1075238478'):
        q = p[key]; h = {'w1075238474': 11, 'w1075238475': 26.8}.get(key, 23.4); s.clad(clean(q), -1, h, white, round(h / 4), PIERS, DARK, shade)
