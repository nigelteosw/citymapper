"""V on Shenton, 237 m, 2017: a white honeycomb over everything. Two slim shafts of flats with a dark slot between them, stepping out
two thirds of the way up under open frame crowns, and a broad office block wrapped in hexagons, both on a grey hexagon-patterned base."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.tower import BALCONY, CURTAIN, DARK, GREY, PUNCHED


@tower('w448084975', 122., 237., floors=54, year=2017)
def v_on_shenton(s, p):
    white, shade, base = 0xc9cbc8, 0x74787a, 0x8d8f8c                                     # u is to the north-east, towards the offices
    o = np.array(s.geom.centroid.coords[0])
    R = lambda u0, u1, v0, v1: shapely.Polygon([o + s.r * u + s.f * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    def honeycomb(u0, u1, v, h0, h1, w, hh, thick=.55):
        """Flat-topped hexagons on a face that looks along f (v above 0) or against it."""
        def bar(a, b):
            a, b = (np.array((np.clip(q[0], u0, u1), np.clip(q[1], h0, h1))) for q in (a, b)); d = b - a; L = np.hypot(*d)
            if L < .5: return
            n = np.array([-d[1], d[0]]) / L * thick / 2; P = lambda q: (*(o + s.r * q[0] + s.f * v), s.z + q[1])
            s.add(white, [(P(a - n), P(b - n), P(b + n)), (P(a - n), P(b + n), P(a + n))], 14.)
        for i in range(int((u1 - u0) / (w * .75)) + 2):
            x = u0 + i * w * .75
            for j in range(int((h1 - h0) / hh) + 1):
                y = h0 + j * hh + (i % 2) * hh / 2; bar((x - w / 4, y + hh / 2), (x + w / 4, y + hh / 2)); bar((x + w / 4, y + hh / 2), (x + w / 2, y)); bar((x + w / 2, y), (x + w / 4, y - hh / 2))
    pod = clean(p['w560229129']); s.clad(pod, -1, 27.8, base, 6, PUNCHED, DARK)
    for v, u0, u1 in ((13.6, -77, -18), (-12.7, -71, -18)): honeycomb(u0, u1, v, 2, 27, 11, 8.5)
    for u0, u1 in ((-75, -48.5), (-43.5, -18.5)):                                        # the two shafts of flats
        low, high = R(u0 + 1.3, u1 - 1.3, -11, 11.6), R(u0, u1, -12, 12.6)
        s.clad(low, 27, 158, shade, 36, BALCONY, DARK); s.clad(high, 158, 225, shade, 51, BALCONY, DARK)
        for h0, h1, a, b, v in ((28, 158, u0 + 1.3, u1 - 1.3, 11.6), (158, 225, u0, u1, 12.6)):
            for side in (v + .4, -v + .2):
                for x, d in ((a + 1, 1), ((a + b) / 2, -1), (b - 1, -1)):
                    hs = np.arange(h0, h1 - 7, 8.8)
                    for k, y in enumerate(hs):
                        q0, q1 = x + d * (k % 2) * 2.6, x + d * ((k + 1) % 2) * 2.6; P = lambda q, h: (*(o + s.r * q + s.f * side), s.z + h)
                        s.add(white, [(P(q0 - .45, y), P(q0 + .45, y), P(q1 + .45, y + 8.8)), (P(q0 - .45, y), P(q1 + .45, y + 8.8), P(q1 - .45, y + 8.8))], 14.)
        s.band(high, 157, 159, .3, white, 20.); s.screen(high, 225, 237, white, 6.5, .7, 1); s.clad(R(u0 + 6, u1 - 6, -6, 6), 225, 231, shade, 53, CURTAIN, GREY)
    s.clad(R(-49, -43, -9, 9), 27, 122, 0x3c4146, 28, CURTAIN, DARK)
    office = clean(p['w560229136']); s.clad(office, 27, 120, 0x58636b, 28, CURTAIN, GREY); s.band(office, 119, 123, .3, white, 30.); s.band(office, 27, 41, .2, base, 30.)
    for v, u1 in ((15.6, 76), (-14.9, 79)): honeycomb(10.5, u1, v, 41, 120, 12, 8.6); honeycomb(10.5, u1, v, 29, 40, 14, 11)
    s.clad(R(10, 78, -13, 13), -1, 27.5, base, 6, PUNCHED, DARK)
