import shapely
from .site import CREAM, FIGURES, GOLD, WHITE

def pick(s, *of): return of[int(s.rng.integers(len(of)))]


def church(s, h):
    w, d = 2 * s.A, 2 * s.D; roof = pick(s, 0xa5553f, 0x8c959c, 0x7d5a4c, 0x6d747c); wall = pick(s, WHITE, CREAM, 0xe6dfd2); g = s.fit(.2); n = max(1, round(h / 4.2)); hall = s.geom.area > .8 * w * d and w < 24 and h < 13
    if hall:
        s.lit(g, -1, h * .72, wall, max(1, round(h * .72 / 4.2))); s.gable(0, 0, w - .4, d - .4, h * .72, h * .28 + min(w * .12, 2), roof, wall, over=.5); s.cross(0, 1, h * .72 + min(w * .12, 2) + h * .28, 2.2, dy=-.4); return
    s.lit(g, -1, h, wall, n); s.box(s.square(-.5, .82, min(5, w * .3), min(5, d * .3)), -1, h + 3.5, wall); s.cross(-.5, .82, h + 3.4, 3.)


def chinese(s, h):
    tile = pick(s, 0xb0603f, 0xc27a45, 0x4f7d62, 0xa9563f); ridge = pick(s, 0xd9a860, 0x7fae96, 0xd8d2c0); wall = pick(s, 0xb9503f, 0xd9c8a4, 0xc4584a, CREAM); w, d = 2 * s.A, 2 * s.D
    if h > 9 or s.geom.area < .6 * w * d:                                          # a modern block with a temple roof on top
        wall = pick(s, CREAM, 0xeae5da, 0xe2cfae, 0xd9b9a0); s.lit(s.fit(.2), -1, h, wall, max(1, round(h / 4))); c = shapely.get_coordinates(shapely.point_on_surface(s.geom))[0]; q = max(4., 2 * shapely.distance(shapely.Point(c), s.geom.exterior) - 1); x, y = (c - s.c) @ s.r / s.A, (c - s.c) @ s.f / s.D; s.swallow(x, y, min(q * 1.2, w * .8), q * .9, h + .1, 1.8, tile, ridge, wall, 1.1, w > 14); return
    n = max(1, min(3, round(d / 14))); e = max(2.8, h * .62)
    if w * d < 60: s.box(s.fit(.2), -1, e, wall); s.swallow(0, 0, w * .96, d * .96, e, h - e, tile, ridge, wall, .7, False); return
    if n > 1: s.box(s.fit(.4), -1, e * .8, wall)
    for k in range(n): s.hall(0, 1 - (2 * k + 1) / n, w * .92, d / n * (.66 if n > 1 else .84), e, tile, ridge, wall, tip=1.2)


def buddhist(s, h):
    if s.geom.area < .6 * 4 * s.A * s.D or h > 14: return chinese(s, max(h, 9.1))
    tile = pick(s, 0xc27a45, 0x7f5140, 0x4c5157, 0xb98a45); wall = pick(s, 0xeae5da, 0xd9cdb8, CREAM); e = h * .72; s.lit(s.fit(.4), -1, e, wall, max(1, round(e / 4))); s.palace(0, 0, 2 * s.A * .84, 2 * s.D * .84, e + .1, tile, 0xd9c9a0, wall, 1, tip=.7, run=1.4)


def hindu(s, h):
    w = 2 * s.A; g = s.fit(.5); e = min(h, 6.); s.box(g, -1, e, 0xe6dccb, 0xc9c3b6); s.stripes(g, e - .6); s.figures(s.fit(.8), e); W = min(8., w * .55); s.gopuram(0, 1, W, W * .66, 4.6, max(h, e + 5.5), 4 if W > 6 else 3, 0x9aa3ad, FIGURES, dy=-W * .36); s.vimana(0, -.4, min(5., w * .3), e, e + 5., (0xe6dccb, 0xd8c08a))


def muslim(s, h):
    c = pick(s, WHITE, CREAM, 0xe6e2d6); d = pick(s, GOLD, 0x5f9f8c, 0x4f8f70, 0x6f9fb4); s.lit(s.fit(.2), -1, h, c, max(1, round(h / 4.4))); s.parapet(s.fit(.3), h, c, .7); q = shapely.point_on_surface(s.geom); x, y = (shapely.get_coordinates(q)[0] - s.c) @ s.r / s.A, (shapely.get_coordinates(q)[0] - s.c) @ s.f / s.D
    r = max(1.4, min(5., .55 * shapely.distance(q, s.geom.exterior))); s.dome(x, y, r, h, d, 'onion', r * .35, c)
    if s.geom.area > 260: k = s.at(-.8, .8); k = shapely.get_coordinates(shapely.ops.nearest_points(shapely.buffer(s.geom, -1.6), shapely.Point(k))[0])[0]; m = k - s.c; s.minaret(m @ s.r / s.A, m @ s.f / s.D, 2.6, h + 8, c, ('onion', 2.4, d), 8, c, .84)


def sikh(s, h):
    s.lit(s.fit(.2), -1, h, 0xf1efe8, max(1, round(h / 4))); s.dome(0, .4, min(3.4, s.A * .4), h, GOLD, 'onion', 1., 0xf1efe8, moon=False)
    for x in (-.75, .75): s.dome(x, .75, 1.1, h, GOLD, 'onion', .6, 0xf1efe8, moon=False)
    p = s.at(.9, 1, 0, 1.4); s.lathe(p, [(.16, -1), (.12, h + 6)], 0, 0xd9822f, 6)

KINDS = dict(church=church, chinese=chinese, buddhist=buddhist, hindu=hindu, muslim=muslim, sikh=sikh)
