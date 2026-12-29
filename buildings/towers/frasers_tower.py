"""Frasers Tower, 235 m, 2018: a blue glass tower that draws in a little as it rises and ends in two upright blades with a slot
between them. A pale pleated triangle of glass climbs the street face from the ground. A low curving garden podium behind."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import bush, clean
from ..kit.shapes import _beam
from ..kit.tower import BLUE, CURTAIN, DARK, FINS, SKY


@tower('w627103707', 120., 235., floors=38, year=2018)
def frasers_tower(s, p):
    frame, pale, glass = 0x8c9dab, 0xc3cbd0, 0x6d879c
    t = clean(p['w509006856']); o = np.array(t.centroid.coords[0])
    R = lambda u0, u1, v0, v1: shapely.Polygon([o + s.r * u + s.f * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    cut = lambda a, b, d, c: shapely.Polygon([o + s.r * u + s.f * v for u, v in ((-a + c, -d), (a - c, -d), (a, -d + c), (a, b - c), (a - c, b), (-a + c, b), (-a, b - c), (-a, -d + c))])
    for h0 in range(0, 210, 15):                                                        # narrowing a little, floor by floor
        k = h0 / 210; h1 = h0 + 15; s.clad(cut(26 - 3.5 * k, 22 - 3 * k, 22 - 3 * k, 4.), h0 - (h0 == 0), h1, glass, round(h1 / 6), CURTAIN, BLUE)
    for e in (-1, 1):                                                                    # the two blades
        q = R(*sorted((e * 3, e * 22.5)), -19, 19); s.clad(q, 210, 224, glass, 37, CURTAIN, BLUE); s.screen(q, 224, 235, pale, 7., .45, 2)
    s.clad(R(-3, 3, -15, 15), 210, 215, 0x46586a, 36, CURTAIN, DARK)
    P = lambda u, v, h: (*(o + s.r * u + s.f * v), s.z + h)
    front = lambda h: 22 - 3 * h / 210 + .5
    s.add(frame, _beam(P(0, front(75), 75), P(0, front(222), 222), 1.), 30.)
    for i, h in enumerate(np.arange(0, 74, 6.)):                                         # the pleated triangle
        w0, w1 = 17 * (1 - h / 76), 17 * (1 - min(h + 6, 74) / 76)
        s.add(0xa9bcc8 if i % 2 else 0x93a9b8, [(P(-w0, front(h) + .4, h), P(w0, front(h) + .4, h), P(w1, front(h + 6) + .4, h + 6)), (P(-w0, front(h) + .4, h), P(w1, front(h + 6) + .4, h + 6), P(-w1, front(h + 6) + .4, h + 6))])
    for e in (-1, 1): s.add(pale, _beam(P(e * 17.5, front(0) + .6, 0), P(0, front(76) + .6, 76), 1.2), 30.)
    s.box(R(-13, 13, 19, 30), 9, 10.4, pale)                                             # the entrance canopy
    pod = clean(p['w509006855']); s.clad(pod, -1, 11, 0xb4b9b8, 2, FINS, SKY, 0x8d8f86)
    for h in (5.5, 11.2): s.band(pod, h - .6, h, 1., 0xc6c8c4, 14.)
    for u, v in ((-18, -30), (-6, -36), (8, -28), (18, -37), (0, -23)):
        c = o + s.r * u + s.f * v
        if pod.contains(shapely.Point(c)): s.add(0x55703f, bush(c[0], c[1], s.z + 11, 3., 4.5, 7), 14.)
