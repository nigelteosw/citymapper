"""Guoco Tower, 290 m, 2016: Singapore's tallest, navy blue glass. A broad office tower that leans in as it rises to a sloping shoulder
at about 190 m, a slim slab of flats over its north half, and a crown of upright fins that steps up to one end. A hotel block to the west.
At night the fins of the crown are lit."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _beam
from ..kit.tower import BALCONY, CURTAIN, DEEP_BLUE, DARK, GRID


@tower('w393100849', 354., 290., floors=65, year=2016)
def guoco_tower(s, p):
    o = np.array(p['w393100845'].centroid.coords[0]); glass, deep, pale, frame = 0x50657a, 0x3b495a, 0xc3c7c8, 0x8f969b      # u is to the west, v to the north
    R = lambda u0, u1, v0, v1: shapely.Polygon([o + s.r * u + s.f * v for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))])
    base = clean(s.geom); s.clad(base, -1, 30, 0x9a9d99, 6, GRID, DARK, 0x8c8f88); s.band(base, 29.2, 30.6, .3, pale)
    for h0 in range(30, 180, 10):                                                        # the offices, leaning in
        k = (h0 - 25) / 155; s.clad(R(-31 + 3 * k, 31 - 2.5 * k, -26.5 + 6 * k, 26.6), h0, h0 + 10, glass, round((h0 + 10) / 4.4), CURTAIN, DEEP_BLUE)
    s.slope(R(-28, 28.5, -20.5, .8), lambda x, y: 181 + 17 * float(np.clip(((np.array([x, y]) - o) @ s.f + 20.5) / 21.3, 0, 1)), 0x33475c, 180, 0x6f8294)
    s.clad(R(-28, 28.5, .8, 26.6), 180, 188, glass, 43, CURTAIN, DEEP_BLUE)
    home = R(-27.5, 28, 1., 26.4); s.clad(home, 188, 278, deep, 63, CURTAIN, DEEP_BLUE)
    for u0, u1, h0, h1 in ((-20, -6, 196, 236), (2, 16, 214, 262), (-20, -6, 248, 270)):  # the stacks of balconies, staggered
        for v0, v1 in ((.6, 1.4), (26., 26.8)): s.clad(R(u0, u1, v0, v1), h0, h1, 0x6c7884, round(h1 / 4.4), BALCONY, DARK)
    s.band(home, 187., 189., .3, frame)
    top = lambda u: 281 + 9 * (u + 27.5) / 55.5
    for u in np.arange(-27, 28.1, 4.6):                                                  # fins, rising towards the west
        for v in (1.2, 26.2): s.add(frame, _beam((*(o + s.r * u + s.f * v), s.z + 276), (*(o + s.r * u + s.f * v), s.z + top(u)), .7), 14.)
    s.slope(R(-26.5, 27, 2.5, 24.9), lambda x, y: top((np.array([x, y]) - o) @ s.r) - 4, 0x4c6074, 278)
    hotel = clean(p['w393100850']); s.clad(hotel, 30, 97, frame, 22, CURTAIN, DEEP_BLUE); s.slab(hotel, 100, pale, 3.)
    far = float(max((np.array(q) - o) @ s.r for q in hotel.exterior.coords)); s.box(R(far - 1.6, far + .2, 1., 26.6), 30, 101, pale)
