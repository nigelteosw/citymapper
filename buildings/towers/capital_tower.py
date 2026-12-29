"""Capital Tower, 254 m, 2000: a grey granite shaft striped with dark glass, cornices at 163 and 190 m, a curved dark glass top that
draws inwards and an open louvred cap. A round canopy sticks out half-way up the banded face.
At night the top is lit warm, with a red patch high up."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.tower import BANDS, CURTAIN, DARK, DEEP_BLUE, GREEN, PUNCHED


@tower('w47345009', 302., 254., floors=52, year=2000)
def capital_tower(s, p):
    o = np.array(p['w510811296'].centroid.coords[0]); F = 58; stone, band, pale, louvre = 0xaeafaa, 0xa8978f, 0xbdbeb8, 0xa3aca6
    R = lambda u0, u1, v0, v1: shapely.Polygon([o + s.r * u + s.f * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    s.clad(clean(p['w1558353295']), -1, 30.2, stone, 7, BANDS, DARK)                      # the low wing
    shaft = clean(p['w510811294']); s.clad(shaft, -1, 163, stone, round(163 / 254 * F), PUNCHED, DARK)
    for e in (1, -1):                                                                     # the two striped faces
        f = lambda u, d0, d1: R(-u, u, *sorted((e * d0, e * d1)))
        s.clad(f(12.5, 28, 30.6), -1, 163, band, round(163 / 254 * F), BANDS, DEEP_BLUE)
        s.clad(f(3.8, 29, 31.6), 75, 163, 0x6f7a80, round(163 / 254 * F), CURTAIN, DARK)
        s.clad(f(5., 29, 33.), 46, 75, 0x6f7a80, round(75 / 254 * F), CURTAIN, DEEP_BLUE)
        c = o + s.f * e * 30.6                                                            # the half round canopy and its two wings
        s.add(pale, [t for a, b in zip(np.linspace(0, np.pi, 9)[:-1], np.linspace(0, np.pi, 9)[1:]) for h in (75., 77.) for t in [tuple((*(c + s.r * 10 * np.cos(q) + s.f * e * 6.5 * np.sin(q) * k), s.z + h) for q, k in ((a, 0), (a, 1), (b, 1)))]])
        for a, b in zip(np.linspace(0, np.pi, 9)[:-1], np.linspace(0, np.pi, 9)[1:]):
            q, w = (c + s.r * 10 * np.cos(t) + s.f * e * 6.5 * np.sin(t) for t in (a, b)); s.add(pale, [((*q, s.z + 75), (*w, s.z + 75), (*w, s.z + 77)), ((*q, s.z + 75), (*w, s.z + 77), (*q, s.z + 77))])
        s.box(f(19, 29, 31.8), 74.5, 76, pale, fine=14.)
    for u in (-1, 1): s.box(R(*sorted((u * 23.6, u * 24.8)), -21.4, 21), 77, 86, 0x8e908c, fine=14.)      # windowless stone half-way up
    # the glass top draws in as it rises
    for h0 in range(163, 229, 6):                                                        # rings, each a little smaller
        k = 6 * (min(h0 + 3 - 163, 66) / 66) ** 1.7; h1 = min(h0 + 6, 229); s.clad(R(-21.5 + k, 21.5 - k, -29.5 + k, 29.5 - k), h0, h1, 0x76848e, round(h1 / 254 * F), CURTAIN, DEEP_BLUE)
    for v in (-1, 1): s.clad(R(-24.3, 24.3, *sorted((v * 6, v * 21))), 163, 176, stone, round(176 / 254 * F), PUNCHED, DARK)
    for h, poly, out in ((162, shaft, 1.2), (189, R(-20.3, 20.3, -28.3, 28.3), 1.2), (228, R(-15.5, 15.5, -23.8, 23.8), 1.)): s.band(poly, h, h + 2., out, pale, 30.)
    # the cap: a small glass core inside shelves of louvres
    s.clad(R(-11.5, 11.5, -19.5, 19.5), 230, 250, 0x8d9a94, F * 250 // 254, CURTAIN, GREEN)
    for h in (234., 238., 242., 246.):
        for q in (R(-15, -13.6, -23.4, 23.4), R(13.6, 15, -23.4, 23.4), R(-13.6, 13.6, 22, 23.4), R(-13.6, 13.6, -23.4, -22)): s.box(q, h, h + 1., louvre, fine=14.)
    s.screen(R(-14.6, 14.6, -23, 23), 231, 252, louvre, 7.5, .5, 1)
    s.slab(R(-15.6, 15.6, -24, 24), 254, pale, 2.)
    s.mast(o, 254, 262)
