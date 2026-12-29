"""Marina Square."""
import numpy as np
import shapely
from ..catalogue import mall
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _cap, _edges, _quad, _solid, _wall

WHITE = 0xecebe7


def overpass(s, R, at):
    """The wide link over Raffles Boulevard: a deep plain white side with a hedge along the top, a dark strip of glass and a flat white roof, on square white columns."""
    x0, x1, y0, y1 = 21., 68.8, -19.6, 14.6; deck = R(x0, x1, y0, y1); low, top = 4.1, 7.1
    s.add(WHITE, _wall(deck, s.z + low, s.z + top)); s.add(0x8f8a82, _cap(deck, s.z + low)); s.add(0xc2bfb7, _cap(deck, s.z + top))
    for y in np.arange(y0 + 4, y1 - 2, 4.8): s.add(0x7d7871, _solid(R(x0 + 1, x1 - 1, y - .3, y + .3), s.z + low - .35, s.z + low + .05), 14.)      # beams across the underside
    s.box(R(x0 + 2.4, x1 - 2.4, y0, y1), top, top + 2., 0x5b5750); s.slab(R(x0 + .9, x1 - .9, y0, y1), top + 2.8, WHITE, .9)
    for x in (x0 + .75, x1 - .75):
        for y in np.arange(y0 + .7, y1 - .7, 1.4): s.add(0x5f8a45 if s.rng.random() < .6 else 0x6f9a50, _solid(R(x - .6, x + .6, y, min(y + 1.4, y1 - .6)), s.z + top, s.z + top + s.rng.uniform(.7, .95)), 18.)
    for y, xs in ((9.4, (22.4, 32.4, 42.2, 52.4, 60., 67.4)), (-17.4, (29.6, 38.8, 48., 57.2, 66.4))):
        for x in xs: q = R(x - .75, x + .75, y - .75, y + .75); s.solid.append(q); s.add(WHITE, _wall(q, s.z - 4.5, s.z + low + .1))


@mall('w303311927', 207., 20., floors=0, year=1986, whole=True, sloping=True)
def marina_square(s, p):
    """Long bands of tan slats and white terraces round the shops, and a big outward-leaning box of dark glass over the main door."""
    whole = clean(s.geom, .4); tan = (0xa98f6e, 0xb59b79, 0x9f8565); plan = shapely.geometry.polygon.orient
    o, t, n = np.array([30716.3, 30496.9]), np.array([.867, -.4983]), np.array([.4983, .867]); at = lambda x, y: o + t * x + n * y      # along Raffles Boulevard, and across it to the north
    R = lambda x0, x1, y0, y1: plan(shapely.Polygon([at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)])); north = clean(shapely.intersection(whole, R(-40, 110, 14, 130))); g = clean(shapely.difference(whole, R(-40, 110, -19, 130)))
    level = s.z
    for g, s.z in ((north, level - 3.), (g, level)):                                   # the ground falls away across the road
        s.lit(grow(g, -1.6), 0, 6, 0x55626a, 3, 0xc2bfb7); s.box(g, 5.4, 13, 0xa89172, 0xc2bfb7); s.panels(g, 5.6, 12.4, 9., .75, tan, .12, 1., .1, fine=14.); s.band(g, 12.4, 13.8, .9, 0xd9d7d1); s.band(g, 4.8, 5.6, .8, 0xd9d7d1); s.cols(g, 0, 5, 9., .5, 0xc9c9c5, .3)
    face = [(a, b, m) for a, b, m in s.run(g, 400.) if -46 < ((a + b) / 2 - o) @ n < -18 and 0 < ((a + b) / 2 - o) @ t < 24 and m @ t < -.8]      # a plain white wall with signs where the bridge comes in
    for a, b, m in face:
        s.box(plan(shapely.Polygon([a, b, b + m * .5, a + m * .5])), 4.6, 14.2, WHITE); d = (b - a) / np.hypot(*(b - a)); q = (a + b) / 2 + m * .6
        for k, c in enumerate((0xdfe0dc, 0xd9a13a, 0xb5433a)): s.add(c, _quad(*[(*(q + d * u), s.z + 12.6 - k * 2.1 + h) for u, h in ((-2.6, -.7), (2.6, -.7), (2.6, .7), (-2.6, .7))]))
    overpass(s, R, at)
    way = [np.array(q) for q in ((30798.5, 30553.), (30816.6, 30587.4))]; u = (way[1] - way[0]) / np.hypot(*(way[1] - way[0])); v = np.array([-u[1], u[0]]); deck = 4.35      # the covered way on to Millenia Walk, over the raised deck
    strip = lambda w: plan(shapely.Polygon([way[0] - v * w, way[1] - v * w, way[1] + v * w, way[0] + v * w])); s.slab(strip(2.3), deck + 3.5, WHITE, .35)
    for k in np.arange(1.5, np.hypot(*(way[1] - way[0])), 5.): [s.add(WHITE, _beam((*(way[0] + u * k + v * w), s.z + deck), (*(way[0] + u * k + v * w), s.z + deck + 3.3), .22)) for w in (-1.9, 1.9)]
    e = max(_edges(g), key=lambda q: np.hypot(*(q[1] - q[0])) * (np.hypot(*((q[0] + q[1]) / 2 - (30655, 30320))) < 40)); a, b = e; t = (b - a) / np.hypot(*(b - a)); n = np.array([t[1], -t[0]]); m = (a + b) / 2; sq = lambda W, D, o=0: shapely.geometry.polygon.orient(shapely.Polygon([m + t * u * W + n * v for u, v in ((-1, -6), (1, -6), (1, D), (-1, D))]))
    s.tilt(sq(15, 9), 5.6, 20, .93, 1.08, 0x3f5358, 0xb9bcba); s.slab(sq(14.4, 8.6), 5.6, 0xa8683f, .9); [s.add(0xc9ccca, _beam((*(m + t * u + n * v), s.z), (*(m + t * u + n * v), s.z + 5), 1.1)) for u in (-9, 9) for v in (2, 6)]
    for i in range(-5, 6): s.add(0x2f5f9e, _beam((*(m + t * i * 2. + n * 10.1), s.z + 16.4), (*(m + t * i * 2. + n * 10.2), s.z + 18.4), .8))
