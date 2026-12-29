"""The Fullerton Hotel, 37 m, 1928: the old General Post Office in pale grey granite. A two-storey rusticated base, giant Doric columns
through three storeys all the way round, a heavy cornice, red tiled roof slopes below a set-back top floor, and a glazed court.
At night the colonnade and the cornice are floodlit warm yellow."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.shapes import _cap, _edges, _lathe, _quad
from ..kit.tower import DARK, PUNCHED


@tower('w46595395', 20., 37., floors=8, year=1928)
def fullerton_hotel(s, p):
    stone, light, shade, tile, glazed = 0xb5b3aa, 0xc4c2b9, 0x9a988f, 0xa4584a, 0x8d999d
    g = clean(s.geom, .4)
    s.clad(g, -1, 9, stone, 2, PUNCHED, DARK); s.band(g, 8.4, 9.6, .5, light); s.band(g, 4.4, 4.9, .15, shade, 8.)
    inner = grow(g, -2.6); s.clad(inner, 9, 23, shade, 5, PUNCHED, DARK)
    for a, b in _edges(shapely.simplify(g, 1.)):                                         # the giant columns, on every side
        L = np.hypot(*(b - a)); t = (b - a) / L; inward = np.array([-t[1], t[0]])
        if L < 4: continue
        n = max(1, round(L / 4.6))
        for i in range(n + 1):
            q = a + t * np.clip(L * i / n, .9, L - .9) + inward * 1.
            s.add(light, _lathe(q[0], q[1], [(.85, 0), (.68, 12.8), (1.05, 14)], s.z + 9, 6), 12.)
    s.slab(g, 26.2, stone, 3.2); s.band(g, 25.3, 26.4, .9, light, 30.)
    # red tiles slope back from the cornice to the top floor
    outer = shapely.simplify(grow(g, -1.6), 2.); q = shapely.get_coordinates(shapely.geometry.polygon.orient(outer).exterior)[:-1]; top = []
    for i in range(len(q)):
        e0, e1 = q[i] - q[i - 1], q[(i + 1) % len(q)] - q[i]; n0, n1 = (np.array([-e[1], e[0]]) / np.hypot(*e) for e in (e0, e1)); m = n0 + n1
        top.append(q[i] + m * 3.2 / max(1 + n0 @ n1, .5))
    for i in range(len(q)):
        j = (i + 1) % len(q); s.add(tile, _quad((*q[i], s.z + 26.4), (*q[j], s.z + 26.4), (*top[j], s.z + 29.4), (*top[i], s.z + 29.4)))
    upper = clean(shapely.make_valid(shapely.Polygon(top)).buffer(0), .2); s.clad(upper, 26.4, 33, light, 7, PUNCHED, DARK, 0xa9a89f); s.band(upper, 32.4, 33.4, .5, light, 20.)
    court = clean(grow(upper, -8.), .5); s.box(court, 33, 34.4, glazed)
    # the two ends rise into attic blocks, the north one over the porch
    x0, y0, x1, y1 = g.bounds
    for box in (shapely.box(x0, y1 - 17, x1, y1), shapely.box(x0, y0, x1, y0 + 17)):
        q = clean(grow(shapely.intersection(g, box), -1.4), .5); s.clad(q, 26.4, 31.5, stone, 7, PUNCHED, DARK); s.band(q, 30.8, 32., .6, light, 20.)
        s.box(clean(grow(q, -3.), .5), 31.5, 33.2, stone, shade, fine=20.)
    lamp = clean(p['w407926385']); s.box(lamp, 33, 36, light); c = lamp.centroid.coords[0]
    s.lathe(c, [(3., 0), (3., .4), (2., .4), (2., 2.6), (2.8, 2.6), (2.8, 3.), (.4, 4.2), (0, 4.4)], 36, 0xd6d5cd, 8)
    s.mast(c, 40., 44., .25)
