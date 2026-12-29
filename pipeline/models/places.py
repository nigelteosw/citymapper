"""Places of worship modelled one by one from reference photos. PHOTO maps an OSM building to (bearing its front faces, height to show or None, model).
Shapes, colours and proportions follow the photos; sizes come from the mapped outline, and heights are read off the photos unless a published one is given.
A bearing given as a float is used exactly; whole numbers snap to the side of the outline nearest to them."""
import math
import numpy as np
import shapely
from shapely import affinity
from models.shapes import _beam, _cap, _edges, _quad
from models.worship import *

SLATE, RED, ORANGE, YELLOW, GREY, STONE, MAROON, NAVY, TEAL = 0x7d8790, 0xa8493d, 0xc4744a, 0xdcb95c, 0xb9bab8, 0xa7a49c, 0x7c3c40, 0x2c4470, 0x3f8c8a
PHOTO = {}


def of(osm, front, high=None):
    def put(fn): PHOTO[osm] = (front, high, fn); return fn
    return put


# --- common layouts, adjusted by each entry
def nave(s, w, h, rise, roof, wall, aisle=0., x=0., y=0., d=None, win='lancet', glass=GLASS, trim=None, verge=None, inset=.3, wide=1.3, gap=2.6):
    """A gabled nave, with lower aisles over the rest of the outline when aisle is their height."""
    d = d or 2 * s.D - 1
    if aisle: g = s.fit(inset); s.box(g, -1, aisle, wall); s.hip(g, aisle, 1.6, roof, .4, .35); s.windows(g, aisle * .3, aisle * .85, wide, gap, glass, win, trim=trim)
    b = s.square(x, y, w, d); s.box(b, -1, h, wall); s.gable(x, y, w, d, h, rise, roof, wall, verge=verge); lo = max(aisle + 1.8, h * .25) if aisle else h * .28
    if h - lo > 1.6: s.windows(b, lo, h * .88, wide, gap, glass, win, trim=trim)
    return b


def halls(s, tile, ridge, wall, h=4.6, n=None, post=0x9e3b30, side=True, tip=1.5, w=.8, front=0.):
    """A courtyard temple: halls one behind the other, joined by lower side wings with their own ridges."""
    D = 2 * s.D; n = n or max(1, min(3, round(D / 13))); d = D / n; W = 2 * s.A
    if n > 1 and side:
        for e in (-1, 1): ww = W * (1 - w) / 2 + 1.; s.box(s.square(e * (1 - ww / W), 0, ww, D * .94), -1, h * .8, wall); s.gable(e * (1 - ww / W), 0, ww, D * .94, h * .8, 1.1, tile, wall, over=.2)
    for k in range(n):
        y = 1 - (2 * k + 1) / n; last = k == n - 1
        s.hall(0, y, W * (w if side and n > 1 else .94), d * (.62 if n > 1 else .84), h + (1.3 if last and n > 1 else 0) + (front if k == 0 else 0), tile, ridge, wall, post, tip=tip, dy=(-.8 if k == 0 else 0))


def hindu(s, wall, h=4.8, stripes=True, trim=0xe6dccb, inset=.8, figures=True):
    """The low flat-roofed hall round the shrines, with painted walls, a cornice and rows of figures on the parapet."""
    g = s.fit(inset); s.box(g, -1, h, wall, 0xc9c3b6); s.box(shapely.buffer(g, .45, join_style='mitre'), h - .5, h, trim, 0xc9c3b6)
    if stripes: s.stripes(g, h - .6)
    if figures: s.figures(s.fit(inset + .3), h)
    return g


def mosque(s, wall, h, floors=0, roof=0xb8b6b0, win='arch', glass=DARK, wide=1.5, gap=1.8, trim=None, inset=.3, cornice=None):
    """The main block: lit office-like floors when floors is given, else a wall of arched openings."""
    g = s.fit(inset)
    if floors: s.lit(g, -1, h, wall, floors, roof)
    else: s.box(g, -1, h, wall, roof); s.windows(g, max(h * .2, .6), h * .78, wide, gap, glass, win, trim=trim)
    s.parapet(g, h, cornice or wall, .8); return g


# --- churches
@of('w1571089415', 168)
def st_anne(s):
    brick, glass, pale = 0xa65a45, 0x3f78b8, 0xf0f1ef; w, x = 24.6, .06; b = nave(s, w, 8.6, 5.2, 0x8c959c, pale, 6.2, x, -.05, 2 * s.D - 3.4, 'square', glass, verge=pale, wide=1.4, gap=2.4)
    s.front_gable(x, 1, w + 1.2, 9., 5.8, brick, .9, dy=-.9); c = s.at(x, 1, 0, -.9)
    for e in (-1, 1): s.add(pale, _beam(s.P(c, e * (w / 2 + 1), .1, 8.9), s.P(c, 0, .1, 15.1), .9), 20.)
    s.face(x, 1, 0, 5., 12.8, 6.4, pale, out=-.3, dy=0); s.face(x, 1, 0, 5.3, 12.4, 5.6, glass, out=-.2); q = s.at(x, 1, 0, -.1)
    s.add(pale, [(s.P(q, -1.9, 0, 8.4), s.P(q, 1.9, 0, 8.4), s.P(q, 0, 0, 11.6))], 8.); s.face(x, 1, 0, 6., 7.8, 2.2, WHITE, out=0)
    for i in range(-3, 4): s.add(pale, _beam(s.P(q, i * .55, .02, 11.7), s.P(q, i * .8, .02, 12.5 - abs(i) * .12), .14), 5.)
    for u in (-9.8, -7.6, -5.4, 5.4, 7.6, 9.8): s.face(x, 1, u, .8, 10.6 - abs(u) * .25, 1.5, glass, out=-.35); s.face(x, 1, u, 5.2, 5.5, 1.6, pale, out=-.3)
    for i in range(10):                                                            # barrel canopy over the entrance
        a, b_ = [math.pi * k / 10 for k in (i, i + 1)]; P = lambda t, v: s.P(c, 3.6 * math.cos(t), v, 3.8 + 2.4 * math.sin(t)); s.add(WHITE, _quad(P(a, .4), P(b_, .4), P(b_, 7.4), P(a, 7.4)))
        s.add(GREY, [(s.P(c, 0, 7.3, 3.8), P(a, 7.3), P(b_, 7.3))])
    s.box(s.square(x, 1, 15, 5.4, dy=2.2), 3.4, 3.9, WHITE)
    for u in (-7, -3.6, 3.6, 7): s.add(WHITE, _beam(s.P(c, u, 5.4, -1), s.P(c, u, 5.4, 3.5), .45), 8.)
    t = 4.6; u = -w / 2 - 3.; k = s.at(x, 1, u, -3.); s.box(s.square(x, 1, t, None, u, -3.), -1, 23., pale)      # tower of pale panels with tall blue points
    for f0, f1 in ((s.f, s.r), (-s.f, s.r), (s.r, s.f), (-s.r, s.f)):
        o = k + f0 * (t / 2 + .07); L = lambda a, h: (*(o + f1 * a), s.z + h); s.add(glass, [(L(-1.7, 1.5), L(1.7, 1.5), L(0, 20.5))], 12.); s.add(pale, [q for h in (6, 10.5, 15) for q in _beam(L(-2.3, h), L(2.3, h), .22)], 8.)
    s.cross(x, 1, 23., 5.2, WHITE, .5, u, -3.)


@of('w97666818', 305, 36.)
def chijmes(s):
    w = 2 * s.A - 1.; g = s.fit(.3); s.box(g, -1, 7., WHITE); s.windows(g, 1.6, 6., 1.4, 2.4, 0x55606a, 'lancet'); s.hip(g, 7., 1., 0x7c8288, .3, .3); nave(s, w * .68, 13.5, 6., 0x7c8288, WHITE, d=2 * s.D * .8, y=.05, wide=1.3, gap=2.3); b = s.square(0, .05, w * .7, 2 * s.D * .8)
    s.pinnacles(b, 13.4, 3.6, WHITE, 5.5, 1.); s.pinnacles(g, 7, 2.6, WHITE, 5., .8); s.front_gable(0, .86, w * .72, 13.5, 7., WHITE, 1.)
    s.tower(0, .82, 6.4, [(10, 1.), (17.5, .92), (23., .82)], WHITE, None, win='lancet', band=WHITE)
    for a in (-1, 1):
        for b_ in (-1, 1): c = s.at(0, .82, a * 2.6, b_ * 2.6); s.lathe(c, [(.55, 0), (.55, 3.), (.8, 3.1), (0, 6.5)], 20.5, WHITE, 6, 12.)
    s.top(s.at(0, .82), 23., 5.4, 'octspire', 12.2, 0xc6c9ca, 'cross'); s.face(0, 1, 0, 0, 6., 3., DARK, 'lancet')


@of('w452269197', 136, 38.)
def nativity(s):
    g = s.fit(.3); s.box(g, -1, 8.5, WHITE); s.windows(g, 2, 7.2, 1.5, 2.6, 0x55606a, 'lancet'); s.pinnacles(g, 8.5, 3.4, WHITE, 6.5, 1.); nave(s, 13.6, 10.5, 6.5, 0x6d747c, WHITE, d=2 * s.D - 2); c = s.at(0, -.3); s.gable(0, -.32, 13., 2 * s.A - 1.5, 9.5, 5.5, 0x6d747c, WHITE, 'x')
    s.tower(0, .86, 8.6, [(9.5, 1.), (17., .9), (24., .8)], WHITE, None, win=None, band=WHITE); s.disc(0, .86, 13.4, 1.4, DARK, dy=4.05); s.disc(0, .86, 13.4, 1.05, 0xd8d4c8, .24, dy=4.05)
    for u in (-1, 1): s.face(0, .86, u * 1.1, 18.6, 22.2, 1.3, DARK, 'lancet', dy=3.5); s.face(0, .86, u * 1.1, 18.6, 22.2, 1.3, DARK, 'lancet', dy=-3.5, back=True)
    for a in (-1, 1):
        for b in (-1, 1): s.lathe(s.at(0, .86, a * 3., b * 3.), [(.6, 0), (.6, 2.6), (.9, 2.7), (0, 6.)], 22.5, WHITE, 6, 12.)
    s.top(s.at(0, .86), 24., 6., 'octspire', 14., 0x7fa394, 'cross'); s.face(0, .86, 0, 0, 7., 3.6, DARK, 'lancet', dy=4.3)


@of('w172596786', 129, 14.)
def maghain(s):
    c = 0xe9dfc8; g = s.fit(.4); s.box(g, -1, 10., c); s.windows(g, 1.2, 4.2, 1.5, 2.2, 0x6b5a4a, 'arch', trim=WHITE); s.windows(g, 5.6, 8.8, 1.4, 2.3, 0x6b5a4a, 'arch', trim=WHITE); s.box(shapely.buffer(g, .5, join_style='mitre'), 9.6, 10.2, 0xd9b7a4, 0xc9c3b6); s.box(shapely.buffer(g, .2, join_style='mitre'), 4.7, 5.1, 0xd9b7a4)
    s.hip(s.fit(1.6), 10.2, 3., 0xa9634f, .2, .35); s.box(s.square(0, .84, 8.4, 6.), -1, 10.4, c); s.gable(0, .84, 8.4, 6., 10.4, 2.4, c, 0xd9b7a4, verge=WHITE, over=.3)
    for u in (-2.6, 0, 2.6): s.face(0, .84, u, 0, 4., 1.9, DARK, 'arch', dy=3.)
    for u in (-2.6, 0, 2.6): s.face(0, .84, u, 5.4, 8.8, 1.4, 0x6b5a4a, 'arch', dy=3.)


@of('w158541399', 185)
def abundant_grace(s):
    r = shapely.buffer(shapely.buffer(s.geom, -3), 3, quad_segs=6); s.box(r, -1, 13., 0xe9e6db, 0xb9b7b0); s.parapet(r, 13, 0xe9e6db); c = s.at(.05, 1, 0, 0); o = ORANGE
    s.add(GLASS, [(s.P(c, -5., .6, 0), s.P(c, 5., .6, 0), s.P(c, .7, .6, 14.)), (s.P(c, -5, .6, 0), s.P(c, .7, .6, 14.), s.P(c, -.7, .6, 14.))])
    for e in (-1, 1): s.add(o, _beam(s.P(c, e * 5.6, .6, -1), s.P(c, e * .8, .6, 14.6), 1.3))
    s.add(o, _beam(s.P(c, -4.9, .7, 2.6), s.P(c, 4.9, .7, 2.6), .9) + _beam(s.P(c, -1.2, .6, 14.4), s.P(c, 1.2, .6, 14.4), 1.2)); s.add(WHITE, _beam(s.P(c, -2.9, .8, 7.8), s.P(c, 2.9, .8, 7.8), .4), 8.)


@of('w172368093', 118., 27.)
def armenian(s):
    """1835, a square plan with a round hall, a columned porch on each side and an octagonal steeple."""
    g = s.fit(.2); s.box(g, -1, 7.6, WHITE, 0xcfcdc6); s.windows(g, 1., 5.4, 1.3, 2.2, 0x6c757b, 'arch'); s.box(shapely.buffer(g, .45, join_style='mitre'), 7., 7.6, WHITE, 0xcfcdc6); s.parapet(g, 7.6, WHITE, 1.); s.lathe(s.at(0, 0), [(8.2, 0), (8.2, 1.8), (7.6, 2.), (0, 3.2)], 7.6, WHITE, 24)
    for k, (x, y) in enumerate(((0, 1), (0, -1), (1, 0), (-1, 0))):
        d = s.f * y + s.r * x; t = np.array([-d[1], d[0]]); p = s.c + d * ((s.D if y else s.A) + .3)
        for i in range(6): s.lathe(p + t * (i - 2.5) * 1.9, [(.45, 0), (.38, .4), (.32, 5.8), (.5, 6.2)], .6, WHITE, 8, 10.)
        q = shapely.Polygon([p + t * a * 5.6 + d * b for a, b in ((-1, -2.5), (1, -2.5), (1, .7), (-1, .7))]); s.box(q, 6.7, 7.7, WHITE)
    s.tower(0, -.05, 6., [(12.5, 1.)], WHITE, None, 4, WHITE); s.tower(0, -.05, 4.9, [(16.5, 1.), (19.4, .84)], WHITE, ('octspire', 8.6, WHITE, 'cross'), 8, WHITE, 'arch', base=12.5)


@of('w292420465', 269)
def barker_road(s):
    g = s.fit(.6); s.box(g, -1, 5.5, 0x8d6a58); s.windows(g, 1, 4.6, 2.4, 1.4, GLASS, 'square'); c = s.at(0, 0); R = min(s.A, s.D); s.lathe(c, [(R + .8, 0), (R * .62, 3.6), (R * .6, 4.6), (4., 9.), (0, 10.5)], 5.3, 0x7a5348, 16); s.cross(0, 0, 15.4, 7., 0x5b5f63, .35); s.box(s.square(.62, .62, 4.6), 3, 10, 0x8fc0b4, 0x6fa79a)


@of('w478137330', 108, 27.)
def blessed_sacrament(s):
    """1965: a slate roof folded like a tent over a cross-shaped plan, with a tall point over the altar."""
    c = s.at(0, 0); slate, pale = 0x6e8796, 0xd8dde0; n = 24; R = lambda i: ((s.D + .8) if i % 6 == 0 else 17.5 if i % 2 == 0 else 12.5); H = lambda i: (7.5 if i % 6 == 0 else 6.4 if i % 2 == 0 else 1.6); p = [s.P(c, R(i) * math.sin(2 * math.pi * i / n), R(i) * math.cos(2 * math.pi * i / n), H(i)) for i in range(n)]
    m = [s.P(c, (7. if i % 6 == 3 else 5.4) * math.sin(2 * math.pi * i / n), (7. if i % 6 == 3 else 5.4) * math.cos(2 * math.pi * i / n), 13. if i % 2 else 14.8) for i in range(n)]
    for i in range(n): j = (i + 1) % n; s.add(slate if i % 2 else 0x7b94a2, _quad(p[i], p[j], m[j], m[i]))
    for i in range(0, n, 2): s.add(pale, _beam(p[i], m[i], .3), 10.)
    k = [s.P(c, 6.4 * a, 6.4 * b, 12.6) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0))]; top = s.P(c, 0, 0, 27.); s.add(slate, [(k[i], k[(i + 1) % 4], top) for i in range(4)])
    for q in k: s.add(pale, _beam(q, top, .35), 12.)
    s.box(shapely.Point(c).buffer(11.5), -1, 5, 0x8a4b41); s.cross(0, 0, 26.6, 4., RED, .4)


@of('w155986466', 307, 34.)
def good_shepherd(s):
    c = 0xf0e8d6; g = s.fit(.3); s.box(g, -1, 8.6, c); s.windows(g, 1.6, 6.8, 1.9, 2.8, 0x5b6770, 'arch', trim=WHITE); s.box(shapely.buffer(g, .4, join_style='mitre'), 8., 8.7, WHITE); w = 17.5
    s.gable(0, 0, w, 2 * s.D - .6, 8.7, 4.6, 0xb0563f, c, verge=WHITE); s.gable(0, -.38, 14, 2 * s.A - .6, 8.7, 3.8, 0xb0563f, c, 'x', verge=WHITE); s.gable(0, .24, 7, 2 * s.A * .74, 8.7, 2., 0xb0563f, c, 'x', verge=WHITE); s.portico(0, 1, w - 1, 4.5, 8.7, WHITE, 6, dy=1.); s.gable(0, 1, w - .4, 4.4, 8.7, 4.4, 0xb0563f, c, verge=WHITE, dy=1.); s.cross(0, 1, 13., 2.2, dy=3.)
    s.tower(0, .66, 6.2, [(16.4, 1.)], WHITE, None, 4, WHITE); s.tower(0, .66, 5., [(20.6, 1.), (24.4, .82)], WHITE, ('octspire', 8.6, 0xd9d8d2, 'cross'), 8, WHITE, base=16.4)


@of('w293110163', 197)
def changi_baptist(s):
    m = 0xdfe8dc; s.box(s.fit(.2), -1, 7., m); s.windows(s.fit(.2), 4.4, 6., 1.5, 2., GLASS, 'square'); s.hip(s.fit(.2), 7., 1.4, 0x9fa8a4, .5, .3); c = s.at(.2, 1); a = [math.pi * k / 10 for k in range(11)]; pts = [(1.9, 1.)] + [(1.9 * math.cos(t), 8 + 1.9 * math.sin(t)) for t in a] + [(-1.9, 1.)]
    s.add(0x2f4aa0, [t for p, q in zip(pts[:-1], pts[1:]) for t in _beam(s.P(c, p[0], .5, p[1]), s.P(c, q[0], .5, q[1]), .7)]); s.face(.2, 1, 0, 1, 9.4, 3.2, 0x5d86b0, 'arch', .3); s.cross(.2, 1, 6.2, 2.6, WHITE, .25, dy=.7)


@of('w391076307', 146, 31.)
def st_joseph_bukit_timah(s):
    c = 0xe6d8b4; g = s.fit(.4); s.box(g, -1, 4., 0x9b968c); s.box(g, 4., 9.5, 0xdcd6c6); s.windows(g, 5.4, 8.6, 1.8, 1.3, GLASS, 'square'); s.hip(g, 9.5, 3.6, 0x5f9478, 1.2, .45); p = [(8.2, -1), (5.6, 25)]; k = s.at(0, .72)
    a, b = [[s.P(k, u * w / 2, v * w / 2, h) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, h in p]; s.add(c, [t for i in range(4) for t in _quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i])])
    s.box(s.square(0, .72, 5.9), 25, 27.4, 0x5a5148); s.skirt(4.6, 4.6, k, 27.2, 2.4, 2., 0x5f9478, .5, WHITE); s.lathe(k, [(3.4, 0), (0, 1.8)], 29.2, 0x5f9478, 4); s.cross(0, .72, 30.6, 2.2, WHITE, .2); s.cross(0, .72, 13., 8.6, WHITE, .75, dy=3.45); s.gable(0, 1, 5., 1.6, 11.5, 1.6, 0x9e5b42, c, dy=0)


@of('w408521862', 337, 21.)
def christ_methodist(s):
    g = s.fit(.4); s.lit(g, -1, 18.5, 0xb9bcc0, 5); f = shapely.intersection(shapely.buffer(s.geom, .3), s.rect(-1.2, 1.2, .1, 1.2)); f = max(shapely.get_parts(f), key=shapely.area); s.box(f, 4.6, 20.4, NAVY, 0x9da0a4)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(f.exterior, np.arange(0, f.exterior.length, .9))): s.add(0x3b5b95, _beam((*p, s.z + 4.6), (*p, s.z + 20.8), .22), 5.)
    r = np.random.default_rng(3)
    for i in range(20): u, h = r.uniform(-.8, .8) * s.A, r.uniform(7, 19); s.cross(0, 1, h, 1.2, 0xf6f3e4, .16, u, .75)


@of('w172481869', 208)
def community_chapel(s):
    c = 0xb7bfbb; g = s.fit(.3); s.box(g, -1, 13.5, c); s.windows(g, 9.4, 11.2, 1.5, 3., GLASS, 'square', trim=WHITE); s.windows(g, 5.4, 7.2, 1.5, 3., GLASS, 'square', trim=WHITE); s.windows(g, 1.4, 3.2, 1.5, 3., GLASS, 'square', trim=WHITE)
    s.face(0, 1, 0, 5.4, 12.6, 2 * s.A * .72, 0xc9cfcb); s.face(0, 1, 0, 4.6, 7.4, 2 * s.A * .7, GLASS, out=.25); s.box(s.square(0, 1, 2 * s.A * .8, 4., dy=1.6), 3.4, 4.2, WHITE); s.box(s.square(0, .9, 9., .6), 13.5, 17.5, 0xe9e7df); s.cross(0, .9, 14.2, 2.8, 0x7a4a42, .3, -2.6, .5)


@of('w178929413', 185)
def christ_of_malaya(s):
    t = 0xb0433c; g = s.fit(.2); s.box(g, -1, 11.5, WHITE); s.windows(g, 3.4, 10., 1.5, 3.4, 0x4f7480, 'square', trim=t); s.box(shapely.buffer(g, .3, join_style='mitre'), 11.4, 11.9, t, 0xb9b6ae); s.box(shapely.buffer(g, .7, join_style='mitre'), 2.7, 3.1, t)
    s.box(s.square(.45, .7, 8.5, 9.), -1, 15., WHITE); s.box(s.square(.45, .7, 9.1, 9.6), 14.8, 15.4, t, 0xb9b6ae)


@of('w191010560', 227, 30.)
def lourdes(s):
    b = nave(s, 2 * s.A * .72, 11., 5.4, 0xa84a43, WHITE, 6.4, glass=0x4d5a62, wide=1.5, gap=2.2); s.front_gable(0, .97, 2 * s.A * .74, 11.5, 6.6, WHITE, 1.); s.disc(0, 1, 11.6, 1.9, DARK, .5, dy=-.3); s.disc(0, 1, 11.6, .5, WHITE, .56, dy=-.3)
    s.front_gable(0, 1, 6., 4.6, 4.6, WHITE, 1.6, dy=.6); s.face(0, 1, 0, 0, 6.4, 3.2, DARK, 'lancet', 1.5); s.pinnacles(s.square(0, 0, 2 * s.A * .98, 2 * s.D * .96), 6.4, 4., WHITE, 6., 1.)
    s.tower(-.74, .86, 4.6, [(9., 1.), (15., .92), (19.5, .84)], WHITE, ('octspire', 10.5, WHITE, 'cross'), 4, WHITE, 'lancet'); s.lathe(s.at(.8, .9), [(1.2, -1), (1.1, 13), (1.4, 13.2), (0, 19)], 0, WHITE, 8)


@of('w167954298', 221)
def our_saviour(s):
    g = s.fit(.3); s.box(g, -1, 9.5, 0xe9e9e6, 0xb7b8b8); w = 2 * s.A; s.box(s.square(-.1, .1, w * .8, 2 * s.D * .72), 9, 14, 0xf0f0ee); s.box(s.square(.82, .75, w * .16, 2 * s.D * .24), -1, 17.5, 0xf0f0ee, RED); s.box(s.square(0, 1, w * .7, 4., dy=1.4), 3.6, 4.1, 0x8a8f92); s.cross(.82, 1, 9., 5., ORANGE, .35, dy=.1)


@of('w155986468', 311, 40.)
def peter_paul(s):
    b = nave(s, 14.5, 11.5, 6., 0x9ba3a8, WHITE, 7., d=2 * s.D - 5, glass=0x4d5a62); s.front_gable(0, .78, 16.5, 11.5, 7., WHITE, 1.1); s.disc(0, .8, 12.4, 2., DARK, .7); s.disc(0, .8, 12.4, .6, WHITE, .75)
    for x in (-.62, 0, .62): s.front_gable(x, 1, 6., 4.8, 3.6, WHITE, 1., dy=-.2); s.face(x, 1, 0, 0, 5.6, 2.9, DARK, 'lancet', .55, dy=-.2)
    s.pinnacles(s.square(0, -.05, 2 * s.A * .8, 2 * s.D * .84), 7, 4., WHITE, 6., 1.); s.tower(0, .74, 6.6, [(17.5, 1.), (22., .84)], WHITE, None, 4, WHITE, 'lancet', base=9.)
    for a in (-1, 1):
        for q in (-1, 1): s.lathe(s.at(0, .74, a * 2.9, q * 2.9), [(.5, 0), (.5, 2.4), (.8, 2.5), (0, 5.8)], 17.4, WHITE, 6, 12.)
    s.tower(0, .74, 5., [(26.5, 1.)], WHITE, ('octspire', 12.6, WHITE, 'cross'), 8, WHITE, 'lancet', base=22.)


@of('w188855308', 235)
def church_of_singapore(s):
    b = 0x8e5848; g = s.fit(.3); s.lit(g, 10., 22, 0xefeeea, 4); s.box(g, -1, 10., b); s.windows(g, 5.5, 7.5, 1.3, 2.8, DARK, 'square'); s.box(shapely.buffer(g, .3, join_style='mitre'), 9.8, 10.3, WHITE); s.box(shapely.buffer(g, .4, join_style='mitre'), 22, 22.8, WHITE, 0xb9b6ae)
    for i in range(6): s.face(0, 1, (i - 1) * 5.4, 0, 7.4, 4.4, WHITE, 'arch', .3); s.face(0, 1, (i - 1) * 5.4, 0, 6.4, 3., DARK, 'arch', .45)


@of('r2303556', 261, 36.)
def novena(s):
    g = s.fit(.4); s.lit(g, -1, 9.5, 0xdcdcd8, 2, 0xb9b8b0); c = 0xeeefec; w, d = 27., 62.; y = .1; s.box(s.square(0, y, w, d), 9, 19, c); s.windows(s.square(0, y, w, d), 11, 17.6, 2., 3.4, GLASS, 'lancet', trim=WHITE); s.gable(0, y, w, d, 19, 8., 0x9aa1a6, c, verge=WHITE); s.front_gable(0, y, w + 1.4, 19., 8.8, c, 1.2, dy=d / 2)
    s.face(0, y, 0, 13.4, 25.4, 7.6, WHITE, 'lancet', .75, dy=d / 2); s.face(0, y, 0, 14., 24.6, 6.4, GLASS, 'lancet', .85, dy=d / 2); s.disc(0, y, 19.4, 2.5, 0xd8dcdc, 1., dy=d / 2)
    for u in (-9.4, 9.4): s.face(0, y, u, 13.4, 19., 2.8, GLASS, 'lancet', .75, dy=d / 2)
    for u in (-9, 0, 9): s.face(0, y, u, 9.6, 12.6, 4., DARK, 'lancet', .75, dy=d / 2)
    s.tower(0, y, 5.4, [(23, 1.), (29., .9)], c, ('spire', 6., 0x6f6a66, 'cross'), 4, WHITE, 'lancet', dx=w / 2 + 2.2, dy=d / 2 - 3)
    for i in range(12): s.box(s.square(0, y, 11., 1.2, dy=d / 2 + 1.5 + i * 1.2), -1, 9.4 - i * .78, 0xc9c7bf)


@of('w173222226', 68, 24.)
def bernadette(s):
    g = s.fit(1.); s.box(g, -1, 7., 0xe6ddbb); s.windows(g, .8, 6.4, .6, .7, 0xb9a97a, 'square'); s.hip(g, 7., 2.4, 0xa4aaad, 1.4, .3); k = s.at(-.05, -.25); s.box(s.square(-.05, -.25, 7.), 7, 10., 0xdfe5ec); s.lathe(k, [(3.6, 0), (.55, 4.), (.4, 12), (0, 12.4)], 10., 0xdfe5ec, 4); s.cross(-.05, -.25, 22, 3., 0x7fa3dd, .3)


@of('w198100447', 222, 27.)
def st_michael(s):
    c = 0xd9c9b8; g = s.fit(.3); s.lit(g, -1, 11., c, 3); w = 2 * s.A - 2; s.box(s.square(0, -.05, w * .8, 2 * s.D * .86), 11, 13., c); s.gable(0, -.05, w * .8, 2 * s.D * .86, 13, 4.2, 0x6e6a6c, c, over=1.6, verge=0x6e6a6c); s.lathe(s.at(0, .94), [(0, 0), (5.6, 0), (5.6, 2.4), (0, 2.4)], 6.4, c, 20); s.face(0, .8, 0, 9.4, 15.4, 7., GLASS, 'square', .4)
    s.tower(.82, .86, 4.4, [(9, 1.), (14.5, .96), (20, .92)], c, ('spire', 5.6, 0x7b8790, 'cross'), 4, None, 'arch')


@of('w172092357', 65, 27.)
def st_teresa(s):
    """1929, Romano-Byzantine: two unequal domed towers, a rose window between them and a ribbed dome over the altar."""
    b = nave(s, 14.5, 13., 4., 0xd9d8d2, WHITE, 8., d=2 * s.D - 6, y=-.04, win='arch', glass=0x5a656c, wide=1.4, gap=2.2); s.front_gable(0, .96, 15.5, 13., 4.6, WHITE, 1.2, dy=-2.6); s.disc(0, .96, 12., 2.4, 0xc9ccca, .7, dy=-2.6); s.disc(0, .96, 12., 1.2, WHITE, .76, dy=-2.6); s.cross(0, .96, 17.6, 2.8, WHITE, .5, dy=-2.6)
    for x, h, k in ((-.72, 17.5, 1.), (.72, 15., .86)):
        s.tower(x, .76, 6.4 * k, [(8.4, 1.), (h, .96)], WHITE, None, 4, WHITE); s.tower(x, .76, 4.7 * k, [(h + 4.4, 1.)], WHITE, None, 8, WHITE, base=h); s.dome(x, .76, 2.5 * k, h + 4.4, 0xdedcd4, H=4.6 * k, moon=False, n=8); s.lathe(s.at(x, .76), [(.3, 0), (.3, 1.), (0, 2.4)], h + 8.6 * k + .6, WHITE, 6)
    s.box(s.square(0, 1, 9., 6., dy=-2.4), -1, 5.6, WHITE); s.gable(0, 1, 9., 6., 5.6, 2., 0xd9d8d2, WHITE, dy=-2.4); s.portico(0, 1, 9.6, 2.4, 5.6, WHITE, 4, dy=.6); s.dome(0, -.62, 6.2, 12.6, 0xe2e1da, 'round', 3.4, WHITE, 5.2, False, n=12); s.cross(0, -.62, 21., 2.4)


@of('w260563910', 93, 11.)
def epiphany(s):
    nave(s, 2 * s.A - 1, 4.6, 5.4, 0xb9b3a6, WHITE, d=2 * s.D - 3, win='square', wide=1.4, gap=2.); s.front_gable(0, .92, 2 * s.A, 4.6, 5.8, WHITE, .6); s.cross(0, .92, 10.4, 2.6, WHITE, .3); s.box(s.square(0, 1, 9, 5., dy=.4), -1, 3.4, WHITE); s.gable(0, 1, 9, 5., 3.4, 2.4, 0xa8563f, WHITE, dy=.4, over=1.); s.face(0, 1, 0, 0, 3.4, 3.4, DARK, 'arch', 3.05)


@of('w172748913', 95, 32.)
def sacred_heart(s):
    c, t = 0xecefe8, 0x88b3a8; b = s.fit(.3); s.box(b, -1, 9.5, c); s.windows(b, 5.2, 8.4, 1.7, 2.4, GLASS, 'arch', trim=t); s.windows(b, 1., 3.8, 1.7, 2.4, GLASS, 'square', trim=t); s.box(shapely.buffer(b, .4, join_style='mitre'), 8.9, 9.6, t); w = 2 * s.A - .6; s.gable(0, 0, w, 2 * s.D - 1, 9.6, 3.8, 0xa5604a, c, verge=t)
    s.portico(0, 1, w * .62, 2.6, 9.6, c, 4, dy=.6); s.gable(0, 1, w, 3.2, 9.6, 3.8, 0xa5604a, c, verge=t, dy=.2); s.tower(0, .78, 5.8, [(15.5, 1.), (20., .86)], c, None, 4, t); s.tower(0, .78, 4.2, [(24.5, 1.), (26.6, .82)], c, None, 8, t, base=20.); s.dome(0, .78, 1.7, 26.6, c, 'round', H=2.6, moon=False, n=8); s.cross(0, .78, 29., 2.8)


@of('w178436584', 305, 24.)
def true_light(s):
    c, r = 0xeee6d4, 0x8d463c; g = s.fit(.3); s.box(g, -1, 12.5, c)
    for h in (1., 5., 9.): s.windows(g, h, h + 2.4, 1.5, 1.6, DARK, 'lancet' if h == 9. else 'square')
    for h in (4., 8., 12.): s.box(shapely.buffer(g, .55, join_style='mitre'), h, h + .35, r, 0xc9b9a4)
    s.box(s.square(-.8, .75, 4.6), -1, 23., c); s.face(-.8, .75, 0, 4, 22, 1.7, 0x3f7a5c, out=.15, dy=2.3); k = s.at(-.8, .75, -2.4, 0); s.add(0x3f7a5c, _quad(s.P(k, 0, -.85, 4), s.P(k, 0, .85, 4), s.P(k, 0, .85, 22), s.P(k, 0, -.85, 22))); s.box(s.square(-.8, .75, 5.2), 22.6, 23.2, r)
    s.front_gable(.15, 1, 9, 12.5, 6., c, .7, [(1, 0), (.72, .35), (.62, .35), (0, 1)], dy=-.5); s.face(.15, 1, 0, 13.2, 16., 1.4, DARK, 'lancet', out=-.05); s.cross(.15, 1, 18.3, 2.2, WHITE, .2, dy=-.5)


@of('w1590359167', 143, 21.)
def city_harvest(s):
    """Titanium-clad drum over a dark base ringed by water."""
    g = s.fit(.8); s.box(g, -1, 4.6, 0x33343a); t = (0x8f8567, 0x998f70, 0x877d61)
    for k in range(3): p = shapely.buffer(s.geom, .2 + .5 * k); s.box(p, 4.4 + 5. * k, 9.2 + 5. * k, t[k]); s.add(0x5e5745, _cap(p, s.z + 4.4 + 5. * k))
    s.box(s.square(.72, -.2, 6.5, 9.), -1, 25., 0x8fb5b4, 0x9fbfbc); s.lit(s.square(-.74, -.3, 6., 2 * s.D * .5), -1, 20.8, 0x8aa7a6, 5)
    for x in (-.4, .1, .5): s.lathe(s.at(x, -.1), [(5.4, 0), (1.8, 1.4), (0, 4.)], 19.3, 0xf2f2ee, 4)


@of('w54131793', 208, 19.)
def danish_seamen(s):
    """The striped Victorian villa called Golden Bell, with a round corner tower."""
    b, w = 0xa15f4e, WHITE; g = s.fit(.4); s.box(g, -1, 9., w); s.hip(g, 9., 4., 0xad5442, .9, .5)
    for h in (1.2, 5.4): s.windows(g, h, h + 2.6, 1.3, 1.7, 0x9fb0b4, 'arch' if h > 5 else 'square')
    for k in range(7): s.box(shapely.buffer(g, .07, join_style='mitre'), .2 + 1.25 * k, .6 + 1.25 * k, b)
    s.box(s.square(.25, .92, 9., 5.), -1, 10., w); s.gable(.25, .92, 9., 5., 10., 2.6, 0xad5442, w, verge=w); s.face(.25, .92, 0, 0, 4., 4.4, DARK, 'arch', 2.6); s.face(.25, .92, 0, 5.6, 8.6, 6., 0x9fb0b4, 'square', 2.6); c = s.at(-.78, .8)
    for k in range(9): s.lathe(c, [(3.7, 0), (3.7, .75)], -1 + 1.45 * k, b, 20); s.lathe(c, [(3.7, .75), (3.7, 1.45)], -1 + 1.45 * k, w, 20)
    s.lathe(c, [(3.8, 0), (4.4, .4), (4.4, .9), (3.5, 1.), (3.5, 2.6), (3.7, 2.7), (3.2, 4.), (2., 5.3), (0, 6.)], 12., w, 20)


@of('w454199804', 134)
def elim(s):
    g = s.fit(.3); s.lit(g, -1, 18, 0xe9ecee, 5); f = shapely.intersection(shapely.buffer(s.geom, .1), s.rect(-1.1, 1.1, .86, 1.1)); f = max(shapely.get_parts(f), key=shapely.area); s.box(f, 0, 20, WHITE)
    for a, b in _edges(shapely.simplify(f, .3)):
        m = (a + b) / 2
        if (m - s.c) @ s.f < s.D * .88: continue
        L = np.hypot(*(b - a)); n = max(int(L // 2.6), 1); t = (b - a) / L; o = np.array([t[1], -t[0]]) * .1
        for i in range(n):
            q = a + t * L * (i + .5) / n + o; w = L / n * .4; e = lambda u, h: (*(q + t * u), s.z + h); s.add(0x3b6f93, _quad(e(-w, 15.6), e(w, 15.6), e(w, 18.6), e(-w, 18.6)), 6.)
            for j in range(5): s.add((0x3f7f8f, 0x8f5a72, 0x5b8a57, 0xb58a45, 0x46609a)[(i * 2 + j) % 5], _quad(e(-w, 4 + j * 2.1), e(w, 4 + j * 2.1), e(w, 6.1 + j * 2.1), e(-w, 6.1 + j * 2.1)), 6.)


@of('w173276873', 236)
def faith_baptist(s):
    g = s.fit(.3); s.lit(g, -1, 11., 0xeceae4, 3)
    for x in (-.82, .82): s.box(s.square(x, .9, 2 * s.A * .17, 5.), -1, 14., 0xefeee9)
    s.box(s.square(0, .95, 2 * s.A * .5, 5.), 5.4, 12.6, 0x5d8a5e); s.face(0, .95, 0, 8.4, 11.2, 3., WHITE, out=2.65); s.face(0, .95, 0, 8.9, 10.7, 1.9, 0xb5483e, out=2.75); s.box(s.square(0, .95, 2 * s.A * .52, 5.4), 4.2, 5.5, 0xb98a45)
    for u in (-5, 5): s.add(0x3f7a5c, _beam(s.P(s.at(0, 1), u, 1., -1), s.P(s.at(0, 1), u, 1., 4.3), .8), 10.)


@of('w241208738', 309, 24.)
def foochow(s):
    c, y = 0xeee9dc, 0xc9c04e; g = s.fit(.2); s.box(g, -1, 14., c); s.windows(g, 1.6, 6.4, 1.2, 2.2, GLASS, 'lancet', trim=y); s.windows(g, 8., 12.6, 1.2, 2.2, GLASS, 'lancet', trim=y); s.box(shapely.buffer(g, .35, join_style='mitre'), 13.4, 14., WHITE); s.gable(0, -.1, 2 * s.A - 1, 2 * s.D * .85, 14, 4.6, 0x5a6068, c)
    s.tower(-.62, .84, 5.6, [(14, 1.), (20., .95)], c, ('spire', 4., 0x5a6068, 'cross'), 4, WHITE, 'lancet', y); s.front_gable(.25, 1, 9., 14, 4.6, c, .7, dy=-.3); s.disc(.25, 1, 15.6, 1., y, .15); s.disc(.25, 1, 15.6, .7, DARK, .2)


@of('w180475175', 163, 25.)
def grace_assembly_tanglin(s):
    g = s.fit(.5); s.lit(g, -1, 15.5, 0xbcc4c8, 4); k = s.at(.1, .72); m = 0xb4bbc0; n = 10                       # a tall curved metal blade beside a glass bow and a cross
    for i in range(n):
        a, b = [(-1 + 25. * j / n, 3.4 * math.sin(math.pi * j / n)) for j in (i, i + 1)]
        for t in (-.4, .4): s.add(m, _quad(s.P(k, a[1] + t, -9, a[0]), s.P(k, a[1] + t, 6.5 - 5.5 * i / n, a[0]), s.P(k, b[1] + t, 6.5 - 5.5 * (i + 1) / n, b[0]), s.P(k, b[1] + t, -9, b[0])))
        s.add(m, _quad(s.P(k, a[1] - .4, 6.5 - 5.5 * i / n, a[0]), s.P(k, a[1] + .4, 6.5 - 5.5 * i / n, a[0]), s.P(k, b[1] + .4, 6.5 - 5.5 * (i + 1) / n, b[0]), s.P(k, b[1] - .4, 6.5 - 5.5 * (i + 1) / n, b[0])))
    s.lathe(s.at(-.4, .62), [(8.5, -1), (8.5, 17.), (0, 17)], 0, 0x7f9fa5, 20); s.cross(.1, .72, 0., 25., 0xe4e7e8, .5, -2., 6.6); s.box(s.square(.66, .5, 14, 18), 4., 17, 0xa8b0b5)


@of('w172481791', 299)
def grace_methodist(s):
    g = s.fit(.3); s.lit(g, -1, 14, 0xeeedea, 4); s.box(s.square(-.62, .9, 11.5, 4.), -1, 17., 0xa3a09a); s.cross(-.62, .9, 2.6, 10.5, 0xd6d9da, 1., dy=2.4); s.box(s.square(.3, .1, 2 * s.A * .62, 2 * s.D * .7), 14, 16.6, 0x55585c)
    for i in range(5): s.face(.35, 1, (i - 2) * 2.6, .5, 8., 1.2, 0x9b4b43, out=.2)


@of('w541976684', 228, 24.)
def holy_trinity(s):
    c, t = 0xe9ddd0, 0x4f8472; g = s.fit(.4); s.box(g, -1, 9.5, c); s.windows(g, 1., 3.6, 1.3, 1.7, 0x5d7a62, 'square'); s.windows(g, 5.4, 8.2, 1.3, 1.7, 0x5d7a62, 'square', trim=WHITE); s.hip(g, 9.5, 3.4, t, 1.1, .5); s.box(shapely.buffer(g, .9, join_style='mitre'), 4.3, 4.6, t); s.gable(-.2, 0, 2 * s.D * .7, 2 * s.A * .7, 11, 3., t, c, 'x')
    s.tower(.52, .72, 6., [(19., 1.)], c, None, 4, None, None); s.face(.52, .72, 0, 5., 17, .9, 0xb59c74, out=.12, dy=3.); s.cross(.52, .72, 11.6, 4.4, 0xb59c74, .3, dy=3.15); k = s.at(.52, .72); s.skirt(5.4, 5.4, k, 18.4, 1.5, 1.8, t, .6, WHITE); s.box(s.square(.52, .72, 4.), 19.6, 21.6, c); s.skirt(3., 3., k, 21.4, 1.4, 1.9, t, .6, WHITE); s.lathe(k, [(2.1, 0), (0, 1.6)], 22.6, t, 4); s.cross(.52, .72, 23.8, 2.4)
    s.skirt(5, 1, s.at(.52, 1), 3.4, 1.2, 1.4, t, .4, WHITE)


@of('w178437065', 32, 19.)
def kampong_kapor(s):
    c = 0xe9e5d6; b = nave(s, 2 * s.A - 2, 9., 5., 0xa5493c, c, d=2 * s.D - 5, y=-.05, win='square', wide=1.5, gap=2.2); w = 2 * s.A - 1; s.front_gable(0, .9, w, 9.5, 8., c, 1.2, [(1, 0), (.86, .12), (.8, .3), (.62, .36), (.54, .62), (.34, .68), (.26, .9), (.12, 1.)]); s.cross(0, .9, 13.4, 2.4, WHITE, .3, dy=.8); s.box(s.square(0, .96, 7, 4), 3.4, 4., c)
    for u in (-w * .3, w * .3): s.face(0, .9, u, 4.6, 9., 2., 0xd7d1bd, 'arch', .7)
    s.face(0, .9, 0, 0, 3.4, 4., DARK, 'square', .75); s.tower(0, .82, 2.8, [(17.5, 1.)], c, None, 8, c, base=9.); s.dome(0, .82, 1.5, 17.5, c, 'round', H=1.6, moon=False, n=8)


@of('w164182084', 310, 30.)
def kum_yan(s):
    b = 0x857268; g = s.fit(.3); s.lit(g, -1, 13.5, 0xb9bbb6, 4); s.box(s.square(.1, .82, 2 * s.A * .82, 2 * s.D * .22), 0, 14.5, 0x6d8a88); s.box(s.square(.62, .55, 2 * s.A * .3, 2 * s.D * .5), 4, 15.5, b)
    for i in range(6): s.add(0xc9ccc9, _beam(s.P(s.at(.1, 1), (i - 2.5) * 2 * s.A * .16, .4, 0), s.P(s.at(.1, 1), (i - 2.5) * 2 * s.A * .16, .4, 14.6), .35), 10.)
    s.box(s.square(-.55, .5, 5.4), -1, 27, b); k = s.at(-.55, .5); q = [[s.P(k, u * w, v * w, h) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, h in ((2.4, 27), (4.2, 29.4))]; s.add(0x5d8580, [t for i in range(4) for t in _quad(q[0][i], q[0][(i + 1) % 4], q[1][(i + 1) % 4], q[1][i])]); s.box(s.square(-.55, .5, 8.6), 29.3, 29.8, b)


@of('w342632703', 0, 22.)
def living_hope(s):
    g = s.fit(.4); s.lit(g, -1, 14.5, 0xc9cdd2, 4); m = 0xc6cad0
    for e in (-1, 1):                                                              # two curved white blades open like a book towards the steps
        n = 12; p = [s.at(0, 1, e * (6. + 17 * math.sin(math.pi / 2 * i / n)), 3. - 9. * (1 - math.cos(math.pi / 2 * i / n))) for i in range(n + 1)]
        for i in range(n): h = lambda j: 21 - 7 * (j / n) ** 2; a, b = p[i], p[i + 1]; s.add(m, _quad((*a, s.z - 1), (*b, s.z - 1), (*b, s.z + h(i + 1)), (*a, s.z + h(i)))); u = b - a; o = np.array([u[1], -u[0]]) / np.hypot(*u) * .5; s.add(m, _quad((*(a - o), s.z - 1), (*(b - o), s.z - 1), (*(b - o), s.z + h(i + 1)), (*(a - o), s.z + h(i))) + _quad((*a, s.z + h(i)), (*b, s.z + h(i + 1)), (*(b - o), s.z + h(i + 1)), (*(a - o), s.z + h(i))))
    c = s.at(0, 1, 0, -2)
    for h, r in ((7.5, 8.), (11.5, 7.), (15.5, 6.4)): s.lathe(c, [(r - 1, -3.4), (r - 1, 0), (r, 0), (r, .5), (0, .5)], h, 0xe3e6e8, 24); s.lathe(c, [(r - .95, -2.6), (r - .95, -.6)], h, 0x4d7186, 24)
    for i in range(8): s.box(s.square(0, 1, 13 - i * .2, 1., dy=7 - i), -1, .4 + i * .4, 0xbda987)
    s.cross(0, 1, 16.4, 5., 0x5b5f63, .3)


@of('w1066693829', 219, 24.)
def orchard_road_presbyterian(s):
    b = nave(s, 2 * s.A - 5, 9.5, 4.6, 0xa5503f, WHITE, 5.6, d=2 * s.D - 3, win='arch', glass=0x5d686f, wide=1.5, gap=2.4, verge=WHITE); s.front_gable(0, .94, 2 * s.A - 4, 9.5, 5., WHITE, 1.); s.face(0, .94, 0, 5.8, 11.6, 5., 0x5d686f, 'arch', .55)
    s.tower(-.72, .84, 5.6, [(10., 1.), (15., .96)], WHITE, None, 4, WHITE)
    for a in (-1, 1):
        for q in (-1, 1): s.lathe(s.at(-.72, .84, a * 2.4, q * 2.4), [(.45, 0), (.45, 1.2), (.75, 1.3), (0, 4.)], 15., WHITE, 6, 12.)
    s.top(s.at(-.72, .84), 15., 4.6, 'lantern', 7.4, 0xdcdcd6, 'cross'); s.portico(-.72, 1, 8.6, 5.4, 6.2, WHITE, 3, dy=2.6)


@of('w244650854', 160, 17.)
def perpetual_succour(s):
    r = 0xc06a45; s.box(s.fit(.8), -1, 4., 0xe9dfc8); s.hip(s.fit(.8), 4., 4., r, 1.2, .5); w = 17.; s.box(s.square(0, .1, w - 2, 2 * s.D * .86), -1, 4.6, 0xe9dfc8); s.gable(0, .12, w, 2 * s.D * .88, 4.4, 11.8, r, 0xe4d6b4, over=1.6, verge=0xefe6d2); c = s.at(0, .12, 0, 2 * s.D * .44)
    s.cross(0, .12, 1.5, 12.5, 0xb59a68, .5, dy=2 * s.D * .44 + .3)
    for u in (-4.8, -2.6, 2.6, 4.8): s.face(0, .12, u, .6, 9.6 - abs(u) * 1.2, 1., DARK, 'square', .1, dy=2 * s.D * .44)


@of('w256175089', 244)
def pasir_panjang_christ(s):
    r = 0xb14a4c; g = s.fit(.3); s.lit(g, -1, 14.5, r, 4); s.box(s.square(-.35, .9, 2 * s.A * .6, 4), 0, 10.4, WHITE); s.windows(s.square(-.35, .9, 2 * s.A * .6, 4.1), 1., 3., 8., .8, DARK, 'square'); s.windows(s.square(-.35, .9, 2 * s.A * .6, 4.1), 4.4, 6.4, 8., .8, DARK, 'square'); s.windows(s.square(-.35, .9, 2 * s.A * .6, 4.1), 7.8, 9.6, 8., .8, DARK, 'square')
    s.box(s.square(.6, .92, 2 * s.A * .42, 5), -1, 17.5, r); s.box(s.square(.6, .92, 2 * s.A * .44, 5.4), 17.2, 17.8, WHITE); s.face(.6, .92, -1., 9., 15.6, 2.8, WHITE, 'arch', 2.6); s.face(.6, .92, -1., 9.4, 15.1, 2., GLASS, 'arch', 2.7); s.face(.6, .92, -1., 2.4, 8., 2.8, WHITE, 'square', 2.6); s.face(.6, .92, -1., 2.8, 7.6, 2., GLASS, 'square', 2.7); s.cross(.6, .92, 12., 3., WHITE, .3, 2.4, 2.7)


@of('w453259593', 232)
def paya_lebar_chinese(s):
    g = s.fit(1.2); s.lit(g, -1, 17., 0x5a6068, 5); f = shapely.buffer(shapely.buffer(s.geom, -5), 5, quad_segs=5); k = 0x3c4148
    for i, p in enumerate(shapely.get_coordinates(shapely.line_interpolate_point(f.exterior, np.arange(0, f.exterior.length, .8)))): h = 20 + 1.2 * math.sin(i * .16); s.add(k, _beam((*p, s.z + 5), (*p, s.z + h), .24), 5.)
    for h in (5., 12., 19.): s.add(k, [t for a, b in _edges(f) for t in _beam((*a, s.z + h), (*b, s.z + h), .3)], 8.)
    s.cross(0, 1, 7., 10.5, 0xf5f3ea, .5, dy=.4)


@of('w241247070', 140, 26.)
def paya_lebar_methodist(s):
    o, c = 0xc06a4a, 0xf0ebdd; g = s.fit(.4); s.box(g, -1, 5.5, 0xb0664c); s.windows(g, 1, 4.4, 1.8, 2., GLASS, 'square'); s.hip(g, 5.5, 2., o, .8, .4); w = 2 * s.A * .72; s.box(s.square(0, .06, w, 2 * s.D * .84), -1, 10., c); s.gable(0, .06, w, 2 * s.D * .84, 10, 6.6, o, c, over=1.3, verge=WHITE); s.windows(s.square(0, .06, w, 2 * s.D * .84), 6.6, 9., 1.4, 2.6, GLASS, 'square')
    s.tower(0, .74, 4.6, [(18.6, 1.), (22.2, .84)], WHITE, None, 8, WHITE, 'arch', base=12.); s.lathe(s.at(0, .74), [(2.8, 0), (0, 3.4)], 22.2, o, 8); s.cross(0, .74, 25.2, 2.6); s.box(s.square(-.5, .96, 6., 5.), -1, 11., 0xb0664c); s.gable(-.5, .96, 6., 5., 11., 2.4, o, WHITE, verge=WHITE)
    for e in (-1, 1): s.add(WHITE, _beam(s.P(s.at(-.5, .96), e * 2.4, 2.8, 0), s.P(s.at(-.5, .96), e * 2.4, 2.8, 11.), .7), 12.)


@of('w271791477', 88)
def pentecostal(s):
    c = 0xe6dccb; g = s.fit(.3); s.lit(g, -1, 13.5, c, 3); s.box(shapely.buffer(g, .3, join_style='mitre'), 13., 13.7, 0xb06a5a, 0xb9b3a8); k = s.at(-.42, .84); s.lathe(k, [(4., -1), (4., 16.5), (0, 16.5)], 0, 0xc9b19c, 16); s.lathe(k, [(4.06, 0), (4.06, 7)], 7, 0x9aa7ab, 16); s.box(s.square(.2, 1, 2 * s.A * .7, 5., dy=-1), 3.6, 4.6, 0xb06a5a)


@of('w172596749', 131, 19.)
def prinsep_street(s):
    b = 0x91503f; w = 11.; nave(s, w, 9.5, 5., 0xa8553f, WHITE, d=2 * s.D - 1.5, win='arch', glass=GLASS, trim=b, wide=1.3, gap=2.4); s.box(s.fit(.3), -1, 3.8, b); s.hip(s.fit(.3), 3.8, 1.6, 0xa8553f, .6, .4)
    s.front_gable(0, 1, w + .8, 9.8, 5.6, b, .8, [(1, 0), (1, .1), (.6, .55), (.38, .62), (.3, .95), (.3, 1.)], dy=-.6); s.box(s.square(0, 1, 2.6, 1.8, dy=-.8), 15., 18., b); s.gable(0, 1, 2.6, 1.8, 18, 1., b, b, dy=-.8, over=.3); s.face(0, 1, 0, 15.6, 17.4, 1.2, DARK, 'arch', .15, dy=-.4)
    s.face(0, 1, 0, 5.2, 11., 2.2, WHITE, 'arch', out=-.1); s.face(0, 1, 0, 5.4, 10.8, 1.8, GLASS, 'arch', out=0.); s.face(0, 1, 0, 0, 3.4, 2., DARK, 'arch', .1)


@of('w155986465', 129, 31.)
def st_joseph_victoria(s):
    g = s.fit(.3); s.box(g, -1, 9.5, WHITE); s.windows(g, 1.4, 4., 1.4, 2.4, 0x55606a, 'lancet'); s.windows(g, 5., 8.6, 1.4, 2.4, 0x55606a, 'lancet'); nave(s, 2 * s.A * .46, 12., 5.6, 0xa5553f, WHITE, d=2 * s.D - 8, y=-.04); s.gable(0, .32 - .8, 13, 2 * s.A - 1.5, 9.5, 5., 0xa5553f, WHITE, 'x'); s.pinnacles(g, 9.5, 3.2, WHITE, 7., .9)
    s.tower(0, .84, 7.6, [(14, 1.), (20., .92)], WHITE, None, 8, WHITE, 'lancet'); s.pinnacles(shapely.Point(s.at(0, .84)).buffer(3.4), 20, 3., WHITE, 2.8, .7); s.dome(0, .84, 2.8, 20., WHITE, 'round', 3.6, WHITE, 3.6, False, n=8); s.cross(0, .84, 27.4, 3.2)
    for x in (-.42, .42): s.tower(x, .88, 4.2, [(9, 1.), (15.4, .92)], WHITE, None, 8, WHITE, 'lancet'); s.pinnacles(shapely.Point(s.at(x, .88)).buffer(1.9), 15.4, 3., WHITE, 2.4, .6)


@of('w302094301', 210, 27.)
def sengkang_methodist(s):
    g = s.fit(.4); s.lit(g, -1, 15.5, 0xd8b76e, 4); m = 0xb5babe; w, d = 2 * s.A * .46, 2 * s.D * .86; c = s.at(.36, -.05); n = 10; s.box(s.square(.36, -.05, w, d), 5, 16, m)
    p = [(w / 2 * math.cos(math.pi * i / n), 16 + 8.5 * math.sin(math.pi * i / n)) for i in range(n + 1)]
    for a, b in zip(p[:-1], p[1:]): s.add(m, _quad(s.P(c, a[0], -d / 2, a[1]), s.P(c, a[0], d / 2, a[1]), s.P(c, b[0], d / 2, b[1]), s.P(c, b[0], -d / 2, b[1]))); s.add(0xa4a9ad, [(s.P(c, 0, e * d / 2, 16), s.P(c, a[0], e * d / 2, a[1]), s.P(c, b[0], e * d / 2, b[1])) for e in (-1, 1)])
    s.box(s.square(-.22, .82, 7., 5.), -1, 20., 0x6b6e73); s.cross(-.22, .82, 13.4, 4., 0x4466a0, .5, dy=2.7); s.box(s.square(.02, .5, 5, 10), 0, 18, 0x7fa49a)


@of('w172596773', 309, 34.)
def singapore_life(s):
    """Two sheer white walls, pierced with leaf shapes, sweep up to a sharp prow."""
    g = s.fit(.4); s.lit(g, -1, 16, 0xdedcd8, 5); c = 0xe6e4e2; k = s.at(-.3, 1, 0, 0); n = 8; R = np.random.default_rng(6)
    for e, L in ((-1, s.A * .75), (1, s.A * 1.25)):
        f = lambda t, h: s.P(k, e * L * t, 1.2 - 3.4 * t - (1 - h / 34) * 0. - 1.6 * math.sin(math.pi * t), h); top = lambda t: 34 - 17 * t ** .75
        for i in range(n): t0, t1 = i / n, (i + 1) / n; s.add(c, _quad(f(t0, 3), f(t1, 3), f(t1, top(t1)), f(t0, top(t0)))); 
        for _ in range(110 if e > 0 else 60): t = R.uniform(.05, .93); h = R.uniform(5, top(t) - 1.5); p, q, r = f(t, h), f(t + .4 / L, h + .55), f(t, h + 1.1); o = f(t - .4 / L, h + .55); d = s.f * .12; s.add(0x5b5d66, [tuple((v[0] + d[0], v[1] + d[1], v[2]) for v in tri) for tri in ((p, q, r), (p, r, o))], 4.)
        s.add(c, _quad(f(1, 3), s.P(k, e * L, -9, 3), s.P(k, e * L, -9, 17), f(1, top(1))) + _quad(f(0, 34), s.P(k, 0, -8, 24), s.P(k, e * L, -9, 17), f(1, top(1))))
    s.cross(.2, 1, 11, 9., 0x3c3e44, .45, dy=.6)


@of('w170086728', 12, 13.)
def st_george(s):
    b = 0x9b5343; w = 2 * s.A * .62; g = s.fit(.3); s.box(g, -1, 4.6, b); s.windows(g, 0, 3.8, 2.8, 1., DARK, 'arch'); s.hip(g, 4.6, 2., 0xa35a47, .9, .45); s.box(s.square(0, 0, w, 2 * s.D - 1), -1, 8.4, b); s.windows(s.square(0, 0, w, 2 * s.D - 1), 6.8, 8., 1.6, 1.2, 0xe6e4dc, 'square'); s.gable(0, 0, w, 2 * s.D - 1, 8.4, 4.6, 0x7a4a3f, b, over=1.)
    s.face(0, 1, 0, 1., 9.4, 4., WHITE, 'arch', out=-.1)
    for u in (-1, 1): s.face(0, 1, u * 4.4, 1, 4.8, 2.6, WHITE, 'arch', out=-.2); s.disc(0, 1, 9.4, .7, WHITE, -.3, dx=u * 1.9)
    for u in (-1, 0, 1): s.face(0, 1, u * 1.3, 1.3, 7.4, .9, 0xb9b6ad, 'arch', out=0.)
    s.cross(0, 1, 10.4, 1.8, WHITE, .2, dy=-.2)


@of('w172596748', 309, 21.)
def tamil_methodist(s):
    c, r = 0xefece2, 0xb0483d; g = s.fit(.4); s.lit(g, -1, 11.5, c, 3); w = 2 * s.A * .92
    for dy, h, k, ww in ((-7, 21., 1., .5), (.4, 15.5, .96, .36)):                    # two pointed gables, one in front of the other, each cut by a pointed arch
        s.front_gable(0, 1, w * k, 6.5 if dy < 0 else 3.6, h - (6.5 if dy < 0 else 3.6), c, 1.2, dy=dy); s.face(0, 1, 0, 1.2 if dy > 0 else 9, h - 2.6, w * ww, 0x4b4246, 'lancet', .7, dy=dy); t = s.at(0, 1, 0, dy)
        for e in (-1, 1): s.add(r, _beam(s.P(t, e * w * k / 2, 0, 6.6 if dy < 0 else 3.7), s.P(t, 0, 0, h + .1), .4), 12.)
    s.gable(0, .1, w, 2 * s.D * .7, 6.5 + 5, 9.4, 0xb9b4aa, c); s.cross(0, 1, 11.4, 3.4, WHITE, .3, dy=1.2)
    for i in range(5): s.face(0, 1, (i - 2) * 3., 0, 2.8, 2.2, WHITE, 'arch', 1.05); s.face(0, 1, (i - 2) * 3., 0, 2.4, 1.6, DARK, 'arch', 1.15)


@of('w172025317', 274, 21.)
def telok_ayer_methodist(s):
    c, r = 0xeee9df, 0x9c4339; g = s.fit(.3); s.box(g, -1, 13., c); s.windows(g, 0, 4.4, 2.4, 1.4, DARK, 'arch'); s.windows(g, 5.8, 9.2, 1.6, 2.2, r, 'arch'); s.windows(g, 10.4, 12.2, 1.3, 2.4, r, 'square'); s.parapet(g, 13, c, 1.); s.box(shapely.buffer(g, .3, join_style='mitre'), 13.8, 14.1, r, 0xb9b3a8)
    s.box(s.square(.6, .5, 9, 9), -1, 17, c); s.disc(.6, .5, 11.6, 1.3, r, dy=4.5); s.disc(.6, .5, 11.6, .9, WHITE, .24, dy=4.5); s.windows(s.square(.6, .5, 9, 9), 13.6, 16, 1.2, 1.6, r, 'square'); s.palace(-.35, .1, 11, 8, 3.2, 0xa9503f, WHITE, c, 1, dx=0) if 0 else None
    k = s.at(-.35, 0); s.box(s.square(-.35, 0, 10, 9), 13, 16.6, c); s.windows(s.square(-.35, 0, 10, 9), 14, 16.2, 1.5, 1.1, r, 'square'); s.skirt(7, 5, k, 16.4, 2.2, 3.2, 0xa9503f, .8, 0xc98a5c); s.swallow(-.35, 0, 7, 5, 18.3, 1.8, 0xa9503f, 0xc98a5c, c, .5, False, over=.3); s.skirt(4, .6, s.at(.6, .95), 4., 1., 1.4, 0xa9503f, .3)


@of('w372138417', 318, 25.)
def latter_day(s):
    b = 0xb3613f; g = s.fit(.3); s.box(g, -1, 10.5, b); s.windows(g, 1.4, 8, 1., 3., 0x4f6472, 'square')
    for h in (2., 7., 10.4): s.box(shapely.buffer(g, .15, join_style='mitre'), h, h + .7, WHITE, 0xc6c2b8)
    s.box(s.square(0, .8, 11, 6.4), -1, 14, b); s.box(s.square(0, .8, 11.5, 6.9), 13.4, 14.2, WHITE); s.face(0, .8, 0, 4.4, 12.6, 3.6, WHITE, 'arch', 3.3); s.face(0, .8, 0, 4.8, 12.2, 2.8, GLASS, 'arch', 3.4); s.box(s.square(0, 1, 6, 3), -1, 4., WHITE); s.face(0, 1, 0, 0, 3.4, 2.6, DARK, 'arch', 1.6); s.tower(0, .8, 4., [(16, 1.), (17.6, .74)], WHITE, ('spire', 7.6, WHITE), 4, None, None, base=14.)


@of('r13734590', 101, 22.)
def toa_payoh_methodist(s):
    m = 0x7a4650; g = s.fit(.4); s.lit(g, -1, 14, 0xe9e4e2, 4); w = 26.
    for h in (4., 8., 12.): s.box(shapely.buffer(g, .15, join_style='mitre'), h, h + .5, m, 0xc6c2b8)
    s.box(s.square(0, .72, w, 14), -1, 16.5, 0xece8e6); c = s.at(0, .72, 0, 7.1); s.add(0xece8e6, s._opening(lambda u, h: s.P(c, u, 0, h), w / 2, 10, 20, 'arch')); s.add(m, [t for i in range(16) for t in _beam(s.P(c, w / 2 * math.cos(math.pi * i / 16), .1, 11 + 9.5 * math.sin(math.pi * i / 16)), s.P(c, w / 2 * math.cos(math.pi * (i + 1) / 16), .1, 11 + 9.5 * math.sin(math.pi * (i + 1) / 16)), .7)])
    for i, u in enumerate((-8.4, -4.2, 0, 4.2, 8.4)): s.face(0, .72, u, 4.6, 16.4 - abs(u) * .3, 3.4, 0x4c6f64 if i != 2 else m, 'arch', 7.3); s.face(0, .72, u, 6.6, 9.8, 3.4, 0xcf9455 if i != 2 else m, 'square', 7.4)
    s.cross(0, .72, 9., 7., WHITE, .5, dy=7.6)


@of('w333036643', 78, 22.)
def trinity_paya_lebar(s):
    g = s.fit(1.2); s.lit(g, -1, 18, 0xe6e6e2, 5); s.box(s.square(0, .8, 2 * s.A * .98, 2 * s.D * .2), 3., 17.5, 0x2f3a4a); s.box(s.square(-.05, .7, 2 * s.A * .66, 2 * s.D * .3), 17, 21.5, 0x2f3a4a); s.cross(.05, 1, 8., 10., 0xb9c0c8, .28, dy=.2)


@of('w155980025', 208, 63.1)
def st_andrew(s):
    """1861, Gothic Revival. The tower and spire rise 63.1 m."""
    g = s.fit(.3); r = 0x4a4440; s.box(g, -1, 9.5, WHITE); s.windows(g, 1.6, 8., 1.6, 2.6, 0x59646c, 'lancet'); s.hip(g, 9.5, 1.4, 0x8f8c84, .2, .3); s.pinnacles(g, 9.5, 4., WHITE, 6., 1.1); D = 2 * s.D
    for y, d, w in ((0, D - 3, 15.),): s.box(s.square(0, y, w, d), 0, 17.5, WHITE); s.windows(s.square(0, y, w, d), 11.2, 16.6, 1.5, 2.6, 0x59646c, 'lancet'); s.gable(0, y, w, d, 17.5, 7.4, r, WHITE, verge=WHITE); s.pinnacles(s.square(0, y, w, d), 17.5, 4.5, WHITE, 6., 1.1)
    s.box(s.square(0, -.1, 2 * s.A - 1.5, 12), 0, 14.5, WHITE); s.gable(0, -.1, 12, 2 * s.A - 1.5, 14.5, 6.4, r, WHITE, 'x', verge=WHITE); s.windows(s.square(0, -.1, 2 * s.A - 1.5, 12), 3, 13, 1.6, 2.4, 0x59646c, 'lancet')
    s.tower(0, .9, 11., [(15, 1.), (25.5, .94), (34., .88)], WHITE, None, 4, WHITE, 'lancet'); s.face(0, .9, 0, 0, 9., 4.4, DARK, 'lancet', 5.7)
    for a in (-1, 1):
        for b in (-1, 1): s.lathe(s.at(0, .9, a * 4.6, b * 4.6), [(1., 0), (1., 7.), (1.4, 7.2), (0, 14.5)], 28.5, WHITE, 8, 20.)
    s.top(s.at(0, .9), 34., 9., 'octspire', 28., WHITE, 'cross')
    for i in range(4): a = i * math.pi / 2; q = s.at(0, .9) + (s.f * math.cos(a) + s.r * math.sin(a)) * 3.4; s.lathe(q, [(1.1, 0), (1.1, 3.6), (0, 7.)], 34.5, WHITE, 4, 20.)
    for x in (-.24, .24): s.tower(x, -.94, 3., [(20, 1.)], WHITE, ('spire', 8., WHITE), 4, WHITE, 'lancet')


# --- synagogue
@of('w172748756', 268, 15.)
def chesed_el(s):
    c = 0xeeebe2; g = s.fit(.3); s.box(g, -1, 10.5, c); s.windows(g, 0, 4.4, 2.6, 1.3, DARK, 'arch'); s.windows(g, 6., 9., 1.2, 1.8, 0x5f6a72, 'arch')
    for h in (5., 10.): s.box(shapely.buffer(g, .4, join_style='mitre'), h, h + .5, 0xdcd8cc, 0xc6c2b8)
    s.parapet(g, 10.5, c, .9); s.gable(0, 0, 2 * s.A * .62, 2 * s.D * .86, 11, 3.6, 0x9d8f86, c, verge=c); s.front_gable(0, .8, 2 * s.A * .7, 11, 4.2, c, 1.); s.disc(0, .8, 13., .8, 0x5f6a72, .6)
    for x in (-.8, .8): s.box(s.square(x, .78, 2 * s.A * .19, 5), -1, 12.6, c)


# --- Chinese temples
def folk(osm, front, tile, ridge, wall, high=None, **k): PHOTO[osm] = (front, high, lambda s: halls(s, tile, ridge, wall, **k))
RT, GT, YT, DT = 0xa9563f, 0x4f7d62, 0xc98a45, 0x585c60        # red, green, yellow and dark glazed tiles
folk('w454001453', 316, GT, GOLD, 0xd9c08a, h=5.4, n=2)          # Loyang Tua Pek Kong
folk('w397188695', 76, 0x77726a, 0xa8a49a, 0xa19d93, h=5., n=2)  # Nam Ann Siang Theon: grey stone
folk('w147102973', 297, GT, 0x6f9fae, 0xb9503f, h=4.8, n=2)      # Tan Si Chong Su
folk('w252391906', 237, RT, 0x4c74b0, 0xc4453a, h=5., n=2)       # Tian Kong
folk('w503340852', 291, YT, 0xd9c9a4, CREAM, h=5.4, n=3, w=.62)  # Ang Chee Sia Ong
folk('w175014591', 276, YT, 0x7fa3a8, CREAM, h=4.6, n=1, tip=1.8)  # Hock Teck See
folk('w172269373', 190, GT, 0xc98f7a, 0xb4b1a8, h=4.4, n=1)      # Seng Wong Beo
folk('w748674886', 282, GT, 0xd8d2c0, 0xdcc06a, h=5.6, n=3)      # Sian Teck Tng
folk('w171999290', 199, DT, 0xb5b0a4, 0xaaa69b, h=4.6, n=2, tip=1.)  # Yueh Hai Ching, replaced below by its twin halls
folk('w871542048', 125, 0xb9694a, 0x8fae9c, 0xd9b45c, h=5., n=2, tip=2.)  # Leong San See
folk('w260459557', 98, 0xb14a3c, 0x4c6cae, 0xb9443a, h=4.6, n=1, tip=1.8)  # Giok Hong Tian
folk('w334112754', 167, ORANGE, 0x7f9bb8, 0xb14a3c, h=5., n=2)   # Tioh Hin Cho
folk('w241259082', 149, 0xb9603f, 0x7fae96, 0xb9896a, h=4.2, n=1)  # Tou Mu Kung


@of('w171999290', 199)
def yueh_hai_ching(s):
    """Twin Teochew temples side by side, their ridges crowded with figures."""
    s.box(s.fit(.4), -1, .5, 0xaaa69b, 0x9b988f)
    for x in (-.5, .5):
        for y, d, h in ((.62, 7., 4.6), (-.5, 9.5, 5.4)): s.hall(x, y, s.A * .94, d, h, DT, 0xb59f86, 0xaaa69b, tip=1.2); s.figures(s.square(x, y, s.A * .8, .3), h + min(d * .32, 4.5) + .5, step=1.1, H=1.4)


@of('w172272611', 119, 16.)
def thian_hock_keng(s):
    """1842 Hokkien temple: entrance hall, main hall and rear hall on one line, side wings, and two octagonal pavilions."""
    r, w = 0xb8b0a0, 0xc9c4b6; g = s.fit(.5); s.box(g, -1, 3.6, w, 0xc4b8a6); s.parapet(g, 3.4, 0x5d6a63, .4); W = 2 * s.A
    s.hall(.12, .8, W * .42, 8.5, 5., GT, r, w, tip=2.2); s.hall(.12, .06, W * .32, 13., 6.6, GT, r, w, tip=2.6, rise=4.8); s.hall(.12, -.66, W * .42, 9., 5.8, GT, r, w, tip=2.)
    for x in (-.33, .57): s.box(s.square(x, .05, 4.6, 2 * s.D * .78), 0, 4.2, w); s.gable(x, .05, 4.6, 2 * s.D * .78, 4.2, 1.6, GT, w, over=.5, verge=r)
    s.pagoda(-.62, .08, 3.6, 3, 4., GT, 0xd9d3c4, r, 8, .84, 4.)


@of('w47298635', 118, 30.)
def buddha_tooth(s):
    """2007, Tang style: a gate hall on South Bridge Road and a five-storey main hall behind it, all red and white under dark tiles."""
    t, w, r = 0x4c5157, 0xeae5da, 0x9b3a34; W, D = 2 * s.A, 2 * s.D; s.box(s.fit(.5), -1, 6., w, 0x9b9b98); s.windows(s.fit(.5), .8, 5., 1.8, 1.1, r, 'square'); s.skirt(W - 3, D - 3, s.at(0, 0), 6., 1.5, 2.6, t, .8, 0x6b7076)
    s.palace(0, .68, W * .74, D * .2, 9.4, t, 0x6b7076, w, 2, 3.4, r, tip=.5, curl=.9)
    x = [(W * .84, D * .54), (W * .78, D * .5), (W * .7, D * .44)]; h = 6.; c = s.at(0, -.2)
    for k, (a, d) in enumerate(x):
        b = s.square(0, -.2, a, d); s.box(b, h - 1, h + 5., w, 0x9b9b98); s.windows(b, h + .8, h + 4., 1.7, .8, r, 'square'); s.box(s.square(0, -.2, a + .3, d + .3), h + 4., h + 4.5, r); s.skirt(a - 2, d - 2, c, h + 4.4, 1.6, 3.4, t, .9, 0x6b7076); h += 5.4
    for y in (-.62, .2): s.palace(0, y, W * .5, 9., 1.6 + h - 0., t, 0x6b7076, w, 1, 3., r, tip=.4, curl=.8)
    s.palace(0, -.2, W * .56, D * .24, h + 1.6, t, 0x6b7076, w, 1, 3.2, r, tip=.6, curl=1.); s.lathe(s.at(0, -.2), [(2., 0), (2., 1.6), (2.8, 1.8), (.5, 3.), (.4, 5.4), (0, 6.4)], h + 6., GOLD, 8)


@of('w271791505', 346, 22.)
def burmese(s):
    g = s.fit(.4); s.box(g, -1, 8.5, 0xf0eee6); s.windows(g, 1.2, 6.8, 1.5, 2.2, 0x8f7a4c, 'arch', trim=GOLD); s.hip(g, 8.5, 2.6, 0xe4e0d2, .8, .4)
    for x, w, h in ((0, 11, 9.5), (-.6, 7.5, 8.6), (.6, 7.5, 8.6)):
        for k in range(3): s.front_gable(x, 1, w - k * w * .24, h + k * 1.9, 3.4, GOLD if k else 0xe9e2cc, .8, dy=.2 - k * .7)
        s.face(x, 1, 0, 0, 6., w * .36, DARK, 'arch', .7)
    s.lathe(s.at(0, -.1), [(4.4, 0), (4.4, 1.), (3.6, 1.2), (3., 3.4), (1.6, 5.2), (.8, 6.6), (.5, 9.), (0, 11.4)], 10., GOLD, 12)


@of('w453390441', 229, 15.)
def jin_long_si(s): s.box(s.fit(.5), -1, 5., CREAM, 0xc6bca6); s.windows(s.fit(.5), .8, 4., 1.6, 1.6, 0x8d5a48, 'square'); s.palace(0, 0, 2 * s.A * .8, 2 * s.D * .72, 7.4, 0xb98674, 0xd9c9b0, CREAM, 2, 2.8)


def monastery(osm, front, w, d, h, tiers=2, tile=0x7f5140, trim=0x9f7a5c, wall=0xd9cdb8, high=None, tip=1.6, **k): PHOTO[osm] = (front, high, lambda s: s.palace(0, 0, 2 * s.A * w, 2 * s.D * d, h, tile, trim, wall, tiers, 2.6, tip=tip, **k))
monastery('w330069886', 190, .9, .3, 6.2)                        # Lian Shan Shuang Lin, halls one behind the other
PHOTO['w330069886'] = (190, 14., lambda s: [s.box(s.fit(.4), -1, 4.4, 0xd9cdb8, 0x9b9184)] + [s.palace(0, y, 2 * s.A * .82, 15., 5.6, 0x7f5140, 0x9f7a5c, 0xd9cdb8, 2, 2.4, tip=1.6) for y in (.68, 0., -.68)])
monastery('w330069891', 190, .86, .82, 6., high=14.); monastery('w330069892', 190, .84, .74, 5., high=12.); monastery('w330069902', 190, .84, .8, 5.6, high=13.); monastery('w169542539', 193, .66, .5, 5.2, 2, ORANGE, 0xd9a860, 0xb9483a, 14.)
PHOTO['w330069890'] = (190, 27., lambda s: s.pagoda(0, 0, min(s.A, s.D) * .78, 7, 3., 0x7f5140, 0xd9cdb8, 0xc9a86a, 8, .95, 5.))      # seven-tier Dragon Light Pagoda
folk('w172136390', 0, GT, 0xc97f4a, 0xb14a3c)


@of('w172136390', 0, 11.)
def dong_shan(s):
    for x in (-.66, .66): s.palace(x, 0, 2 * s.A * .3, 2 * s.D * .62, 4.2, GT, 0xc97f4a, 0xb14a3c, 2, 1.8, tip=1., run=1.5)
    s.palace(0, .1, 2 * s.A * .34, 2 * s.D * .66, 5.4, GT, 0xc97f4a, 0xb14a3c, 2, 2.4, tip=1.5, dragons=True)


@of('w169226618', 197, 13.)
def jin_ying_tang(s):
    k, w = 0x55585b, 0x6f6d68; s.box(s.fit(.5), -1, 5., w, 0x8a8984); s.windows(s.fit(.5), .6, 4.2, 2., 1., 0x8d3f36, 'square'); s.skirt(2 * s.A - 2, 2 * s.D - 2, s.at(0, 0), 5., 1.3, 2., k, .7, 0x8f8c86); s.box(s.square(0, -.1, 2 * s.A * .8, 2 * s.D * .66), 5, 8.6, w); s.windows(s.square(0, -.1, 2 * s.A * .8, 2 * s.D * .66), 5.8, 8., 1.8, 1.2, 0x8d3f36, 'square')
    for x in (-.62, .62): s.palace(x, -.05, 2 * s.A * .26, 2 * s.D * .5, 8.8, k, 0x8f8c86, w, 1, tip=.7, run=1.4)
    s.swallow(0, 0, 2 * s.A * .42, 2 * s.D * .5, 9., 2.6, k, 0xc99a5c, w, 1.4)


@of('w292271323', 202, 13.)
def phoh_teck(s): s.box(s.fit(.4), -1, 5.6, 0xe4e0d4, 0xc6c2b4); s.palace(0, -.25, 2 * s.A * .78, 2 * s.D * .46, 6.4, 0x3f7a5e, 0xeae6da, 0xe4e0d4, 2, 2.6, tip=1.2); s.swallow(0, .86, 2 * s.A * .5, 3., 6.2, 1.4, 0x3f7a5e, 0xeae6da, None, 1.); [s.swallow(x, .86, 2 * s.A * .2, 3., 4.4, 1.2, 0x3f7a5e, 0xeae6da, None, .8, False) for x in (-.76, .76)]


@of('w117041966', 281, 33.)
def hong_choon(s):
    """The memorial hall: four floors of white galleries under one vast orange roof, with a long ridge and skirts on all sides."""
    o, w = 0xc27a45, 0xe6e3da; W, D = 2 * s.A, 2 * s.D; b = s.square(0, 0, W * .8, D * .76); s.box(b, -1.5, 15., 0xb8aea2)
    for k in range(4):
        h = 3.7 * k; g = s.square(0, 0, W * (.9 - .012 * k), D * (.88 - .012 * k)); s.box(g, h - (1.5 if not k else .2), h + 1.2, w); s.windows(b, h + 1.3, h + 3.2, 3.2, 1.6, 0x8a4038 if k > 1 else 0x55504c, 'square')
        for a, c in ((-1, 0), (1, 0), (0, 1), (0, -1)):
            for u in np.linspace(-.97, .97, 13 if c else 9): s.box(s.square(a * .87 or u * .87, c * .85 or u * .85, .8, .8), h, h + 3.7, w, fine=12.)
    s._ring(W * .72, D * .5, W * .94, D * .92, s.c, 14.8, 5.4, 2.4, o, 2., 0xd9a860); s.box(s.square(0, 0, W * .7, D * .48), 15., 20.4, w); s.swallow(0, 0, W * .72, D * .5, 20., 11.4, o, 0xd9b070, w, 1.2, False, over=1.2)


@of('w117041960', 194, 16.)
def kong_meng_san(s): s.box(s.fit(.5), -1, 5., 0xd9c8a4, 0xb9ab90); s.windows(s.fit(.5), .6, 4.2, 2.2, 1.6, 0x9e3b30, 'square'); s.palace(-.1, .3, 2 * s.A * .72, 2 * s.D * .34, 8., 0xc27a45, 0xd9a860, 0xd9c8a4, 2, 3., tip=1.8, dragons=True, run=2.8)


@of('w189211485', 55, 14.)
def kuan_im_tng(s): s.lit(s.fit(.3), -1, 11, 0xe2d2ad, 3); s.palace(0, 1, 2 * s.A * .92, 9., 5.6, 0xbf6b45, GOLD, 0xb4443a, 2, 3., tip=1.2, run=1.3, dy=-4.3, dragons=True); s.swallow(0, -.3, 2 * s.A * .9, 12, 11, 2.6, 0xbf6b45, GOLD, 0xe2d2ad, 1.)


@of('w48045896', 129, 17.)
def kwan_im_thong(s):
    g, c, r = 0x4d8068, 0xe9dcbb, 0xb0453a; b = s.fit(.6); s.box(b, -1, 9., c, 0xc6bca6); s.windows(b, 5.6, 8., 1.6, 1.4, r, 'square'); s.face(0, 1, 0, 0, 5., 2 * s.A * .8, r, out=-.4)
    for i in range(7): s.add(r, _beam(s.P(s.at(0, 1), (i - 3) * 2 * s.A * .14, .4, -1), s.P(s.at(0, 1), (i - 3) * 2 * s.A * .14, .4, 5.2), .6), 8.)
    s.skirt(2 * s.A - 2, 2 * s.D - 2, s.at(0, 0), 4.9, 1.2, 2., g, .6, GOLD); s.palace(0, -.05, 2 * s.A * .84, 2 * s.D * .72, 10.2, g, GOLD, c, 2, 2.4, r, tip=.8, run=1.8)


@of('w397219597', 185, 15.)
def mangala(s): s.lit(s.fit(.4), -1, 13, 0xefeee9, 4); s.swallow(0, 1, 9, 2., 6., 1.6, GOLD, GOLD, None, .6, False, dy=.8); [s.add(GOLD, _beam(s.P(s.at(0, 1), u, .8, -1), s.P(s.at(0, 1), u, .8, 6.), .8)) for u in (-3.8, 3.8)]; s.lathe(s.at(0, 0), [(3.4, 0), (3.2, 1.6), (2., 3.2), (.6, 4.2), (0, 7.)], 13, GOLD, 14)


@of('w454182411', 310, 17.)
def thousand_lights(s):
    """Sakya Muni Buddha Gaya: a tall white Thai gable with green edges, and a striped spire on a pale dome behind."""
    v = 0x5c9a7c; nave(s, 2 * s.A - 2, 7.5, 5.6, 0xc9a15c, WHITE, win='arch', glass=0x8a6a4a); w = 2 * s.A - 1
    for k in range(3): ww = w * (1 - .26 * k); s.front_gable(0, 1, ww, 7.5 + 1.4 * k, 5.4, WHITE, .5, dy=-.2 + .35 * k); t = s.at(0, 1, 0, .15 + .35 * k); [s.add(v, _beam(s.P(t, e * ww / 2, 0, 7.6 + 1.4 * k), s.P(t, 0, 0, 13. + 1.4 * k), .5), 10.) for e in (-1, 1)]
    for u in (-3.6, 0, 3.6): s.face(0, 1, u, 0, 5.6 if u else 6.4, 2.2, DARK, 'arch', .9)
    s.lathe(s.at(0, -.35), [(3.8, 0), (3.8, 1.4), (3.3, 2.8), (2., 4.), (1.2, 4.6)], 10.5, 0xd9d3c2, 14)
    for k in range(6): s.lathe(s.at(0, -.35), [(1.2 - k * .18, 0), (1.02 - k * .18, .8)], 15.1 + k * .8, GOLD if k % 2 else WHITE, 10)


@of('w539450199', 90, 11.)
def tang_gah_beo(s): s.box(s.fit(.4), -1, 6.6, 0xd98f55, 0xb9a48c); s.windows(s.fit(.4), 4.2, 6., 1.8, 1.2, DARK, 'square'); s.box(shapely.buffer(s.fit(.4), .1, join_style='mitre'), -1, 3.4, 0xc4b69c); s.swallow(0, .1, 2 * s.A * .5, 2 * s.D * .7, 6.8, 2.6, 0xbf6b45, 0xd9a860, 0xd98f55, 1.4); s.skirt(2 * s.A * .5, 2 * s.D - 1, s.at(0, 0), 3.3, 1., 1.6, 0xbf6b45, .4, 0xd9a860)


@of('w172091223', 58, 22.)
def ananda(s):
    """Red tiered Thai roofs with gold edges beside a white modern block."""
    s.lit(s.fit(.5), -1, 11, 0xf1f0ec, 3); w, d = 15., 24.; y, x = .3, .25; s.box(s.square(x, y, w - 2, d), 10, 13.5, WHITE)
    for k in range(3): s.gable(x, y, w - k * 3.4, d - k * 4.5, 12.6 + k * 2.1, 5.2 - k * .4, 0xa8432f, GOLD, over=.6, verge=GOLD)
    for e in (-1, 1): c = s.at(x, y, 0, e * d / 2); s.lathe(c, [(.3, 0), (.18, 1.), (0, 2.8)], 17.6, GOLD, 6)
    s.windows(s.square(x, y, w - 2, d), 10.6, 13, 1.2, 1.6, 0x8a6a34, 'lancet')


@of('w172748988', 143, 13.)
def hong_san_see(s):
    c = 0xaaa89f; s.box(s.fit(.4), -1, 3.4, c, 0xa89a86); s.hall(0, .62, 2 * s.A * .8, 9., 5., 0x6d5e50, 0x93a08c, c, tip=2.2, dy=-1); s.hall(0, -.3, 2 * s.A * .6, 12, 6.2, 0x6d5e50, 0x93a08c, c, tip=2.4)
    for x in (-.84, .84): s.box(s.square(x, -.1, 4.4, 2 * s.D * .7), 0, 4.2, c); s.gable(x, -.1, 4.4, 2 * s.D * .7, 4.2, 1.5, 0x6d5e50, c, verge=0x93a08c)


# --- Hindu temples
PASTEL, BLUEST, GOLDEN, WHITEST = FIGURES, (0x8fa3c4, 0xd98f7a, 0xe0c07a, 0x7fb0a4, 0xe6dccb, 0xb98fae, 0x9fb4d0), (0xe0c25a, 0xd98a62, 0xe9d27a, 0xc99a3c, 0xefe2b8, 0xd07a5a), (0xe6dfd0, 0xd8cdb8, 0xefeae0, 0xcbbfa8, 0xf2eee6, 0xd9c79c)


@of('w300380459', 97, 18.)
def mariamman(s):
    hindu(s, 0xe9e2d2, 5.); s.gopuram(-.05, 1, 9., 6.6, 5.2, 18.5, 6, 0xd9d0c0, PASTEL, dy=-2.4); s.vimana(.1, -.55, 6., 5, 12.5, (0xd9cba8, 0xb9c4a6)); s.vimana(-.5, -.6, 4.4, 5, 10.5, (0xd9cba8, 0xc99a8a)); s.vimana(.62, -.6, 4.4, 5, 10.5, (0xd9cba8, 0x9fb4c4))
    for i in range(9): s.lathe(s.at(-.95 + .03 * i, .6 - .16 * i), [(.9, 0), (1., .5), (.4, 1.), (0, 1.2)], 5., 0xe6dccb, 6, 6.)


@of('w1078263462', 123, 20.)
def veeramakaliamman(s): hindu(s, 0xe9e2d2, 5.4); s.gopuram(0, 1, 9.6, 7., 5., 19.5, 5, 0xb9a48f, (0xd9a24f, 0xc9605a, 0x6fae9c, 0x5f86b8, 0xe9d9a8, 0xd98a72), dy=-3.); s.vimana(-.2, -.5, 6., 5.4, 12.5, (0xd9a86a, 0x8fb39c)); s.vimana(.5, -.5, 4.6, 5.4, 11., (0xc98a72, 0xd9c08a))


@of('w481614952', 94, 20.)
def srinivasa_perumal(s): hindu(s, 0x8fa3bd, 5., False); s.gopuram(0, 1, 11., 8., 6.4, 20., 5, 0x5f7fae, BLUEST, dy=9.); s.vimana(0, -.2, 6., 5., 12., (0xd9d3c4, 0xb9c4cc))


@of('w240955525', 106, 18.)
def layan_sithi(s): hindu(s, 0xe4dcc2, 5., False); s.gopuram(-.3, 1, 8.4, 6., 5.2, 17.5, 5, 0x5fae9c, (0x6fb8a4, 0xe0b85a, 0xd98a7a, 0x7f9fc4, 0xe6dccb, 0x57a08e), dy=-4.); s.vimana(.25, -.2, 5.4, 5, 12., (0x9fcab8, 0xe0c88a))


@of('w392809576', 257, 11.)
def manmatha(s): hindu(s, 0xe0b95c, 4.8, False); s.gopuram(-.1, 1, 8.4, 4.4, 4.6, 9., 1, 0xb58a62, (0xd0a27a, 0xc49470, 0xdcc0a0), dy=-1.5); s.vimana(-.4, -.4, 5., 4.8, 11., WHITEST); s.vimana(.4, -.4, 5., 4.8, 11., WHITEST)


@of('w48045887', 129, 13.)
def krishnan(s): hindu(s, 0xe2dccb, 5.6, False); s.gopuram(0, 1, 9.6, 4.6, 5.2, 11.5, 2, 0x6fa39c, (0x9fb4c4, 0xd9a08a, 0xe6d9a8, 0xe9e2d2), dy=-2); s.vimana(0, -.35, 6.6, 5.6, 13., WHITEST); s.figures(s.square(0, .9, 2 * s.A * .92, 1.), 5.6, step=1.4)


@of('w503819136', 41, 21.)
def muneeswaran(s): hindu(s, 0xdccfa8, 5.2, False); s.gopuram(.1, 1, 10., 7., 5.4, 20.5, 5, 0xa9a59b, WHITEST, dy=-3); s.vimana(-.1, -.35, 7., 5.2, 14., GOLDEN); s.vimana(-.6, -.45, 4.4, 5.2, 11., GOLDEN); s.vimana(.4, -.5, 4.4, 5.2, 11., GOLDEN)


@of('w389324923', 83, 17.)
def murugan_hill(s): hindu(s, 0xd9c49a, 5., False); s.gopuram(.45, 1, 7.4, 5.4, 5., 16.5, 5, 0x8f9aae, WHITEST, dy=-3); s.gopuram(-.35, .9, 8., 4.4, 5., 10., 2, 0xc07a45, (0xc9763a, 0xd98f4a, 0xe0ae62)); s.vimana(-.2, -.3, 6., 5, 12.5, (0xd98f4a, 0xe0ae62))


@of('w453483296', 89, 17.)
def ruthra(s): hindu(s, 0xe2dac6, 5.2, False); s.gopuram(0, 1, 9., 6.4, 5.6, 17., 5, 0x65707f, PASTEL, dy=-3); s.vimana(0, -.45, 6., 5.2, 12.5, (0xd9c9a0, 0xa9bfae)); [s.box(s.square(0, 1, 8, 1.2, dy=4 - i * 1.), -1, .3 + .35 * i, 0xb0664c) for i in range(4)]


@of('w334111719', 54, 21.)
def senpaga(s): hindu(s, 0xe4cf8a, 5.4, False); s.gopuram(.1, 1, 11., 7., 5.6, 21., 5, 0x6d7886, (0xe6c84f, 0xe0b83c, 0xd9856a, 0xe9d680, 0xefe0a0, 0xd98f6a), dy=-3.4, body=(0xe6c84f, 0xe0b83c)); s.vimana(0, -.3, 6.6, 5.4, 14., GOLDEN)


@of('w194260726', 48, 20.)
def siva_krishna(s): hindu(s, 0xcfc7b2, 5., False); s.gopuram(0, 1, 11., 7.4, 5.6, 20., 6, 0x77849a, BLUEST, dy=-3.2); s.gopuram(0, 1, 5.8, 4.2, 18., 20.6, 1, GOLD, GOLDEN, dy=-3.2) if 0 else s.box(s.square(0, 1, 6.2, 4.6, dy=-3.2), 17., 17.9, GOLD); s.vimana(-.1, -.4, 6.6, 5, 13., (0xd9c9a0, 0x9fb4c4))


@of('w683687914', 120, 24.)
def sivan(s):
    """1993: an octagonal hall under four pale carved towers that mix North and South Indian forms."""
    c = 0xe6dcc6; g = s.fit(.5); s.box(g, -1, 7.5, c, 0xcfc6b2); s.windows(g, 3., 6.6, 2.2, 1., DARK, 'square'); s.box(shapely.buffer(g, .6, join_style='mitre'), 7., 7.6, 0xd9a184, 0xcfc6b2); s.box(shapely.buffer(g, .2, join_style='mitre'), 1.4, 2.4, 0xc9805c); R = min(s.A, s.D)
    for x, y, w, h in ((0, 0, 7.4, 24.), (-.45, .4, 5., 18), (.45, .4, 5., 18), (-.45, -.4, 5., 18), (.4, -.45, 5., 18)):
        k = s.at(x, y); n = 11; H = h - 7.6
        for i in range(n): t = i / n; r = lambda q: w * .5 * (1 - q ** 1.9 * .82); s.lathe(k, [(r(t), 0), (r(t) * 1.04, H / n * .5), (r(t) * .94, H / n * .8), (r(t + 1 / n), H / n)], 7.6 + H * t, c if i % 2 else 0xdccfb4, 8)
        s.lathe(k, [(w * .1, 0), (w * .16, .5), (w * .05, 1.), (0, 2.2)], h, GOLD, 8)


@of('w481614953', 132, 13.)
def vadapathira(s): hindu(s, 0x3f8f8a, 5.2, False, 0xd98f7a); s.gopuram(-.5, 1, 7., 4., 5., 11.5, 2, 0x3f8f8a, (0x55a39c, 0xd98f7a, 0x7fb8c4, 0xe0bf6a), dy=-2); s.gopuram(.7, 1, 4., 3.4, 5., 12., 3, 0x5f9fae, (0x55a39c, 0xd98f7a, 0x7fb8c4, 0xe0bf6a), dy=-1.8); s.vimana(0, -.4, 5., 5.2, 11., (0x7fb8b0, 0xe0c88a))


@of('w722833869', 254, 11.)
def maha_mariamman(s): hindu(s, 0xe4cf8a, 5., False, 0xe9d680); s.vimana(0, -.1, 6., 5, 11.5, GOLDEN); s.vimana(0, .5, 4.4, 5, 9.5, GOLDEN); s.vimana(0, -.65, 4.4, 5, 9.5, GOLDEN)


@of('w722833870', 254)
def maha_mariamman_gate(s): hindu(s, 0xe4cf8a, 4.8, False, 0xe9d680); s.gopuram(0, 1, 8.6, 3.4, 4.6, 8.4, 1, 0xe0c25a, GOLDEN, dy=-1.6); s.vimana(0, -.2, 5., 4.8, 10., GOLDEN)


# --- mosques
MINT = 0x9fc4ae


@of('w155990076', 114, 43.)
def sultan(s):
    """1932, Indo-Saracenic: a two-storey hall behind battlements, a gold onion dome at each end over black bands, and four corner minarets."""
    c, b = 0xf0e9d8, 0xcfa27c; g = s.fit(.3); h = 14.5; s.box(g, -1, h, c, 0xd2cbb8); s.windows(g, 1., 6., 2.2, 1.6, 0x5a5246, 'arch', trim=b); s.windows(g, 8., 12.4, 1.7, 2.1, 0x5a5246, 'lancet', trim=b); s.parapet(g, h, c, 1., 1.8); s.pinnacles(g, h, 4.6, c, 7., 1.1)
    for z in (7., 13.8): s.box(shapely.buffer(g, .3, join_style='mitre'), z, z + .4, b, 0xd2cbb8)
    for y in (.8, -.8):
        s.box(s.square(0, y, 14.4), -1, 18.5, c); s.windows(s.square(0, y, 14.4), 9.5, 16.4, 1.8, 2., 0x5a5246, 'lancet', trim=b); s.parapet(s.square(0, y, 14.4), 18.5, c, .9, 1.6); k = s.at(0, y); s.lathe(k, [(6.1, 0), (6.1, 2.4)], 18.5, c, 24); s.lathe(k, [(6.15, 0), (6.15, 1.5)], 20.9, 0x3b332c, 24); s.dome(0, y, 7.2, 22.4, GOLD, H=12., n=28)
        for a in (-1, 1):
            for q in (-1, 1): p = s.at(0, y, a * 7., q * 7.); s.lathe(p, [(.9, -1), (.9, 23), (1.25, 23.2), (1.25, 23.8), (.8, 24)], 0, c, 8); s.lathe(p, [(x * 1.1, z * 2.) for x, z in ONION], 24, GOLD, 10)
    for x in (-.78, .78):
        for y in (-.74, .74): s.minaret(x, y, 3.4, 27, c, ('onion', 3.6, GOLD), 8, c, .82)
    s.lathe(s.at(0, 1), [(4.2, 0), (4., .8), (2.6, 2.), (0, 2.6)], 6., 0x7d8fa0, 16)
    for e in (-1, 1): s.box(s.square(0, 1, 1.2, 1.2, e * 3.4, 2.6), -1, 6, c)


@of('w159797006', 203, 24.)
def istiqamah(s):
    g = mosque(s, 0xdad8ce, 10., 2); s.box(shapely.buffer(g, .1, join_style='mitre'), 3.6, 6., 0x6fa89a)
    for x in (-.5, .1): s.front_gable(x, 1, 9., 10, 3., 0xdad8ce, 1., dy=-.6); s.face(x, 1, 0, 1., 10.6, 5.6, 0x8a8f94, 'lancet', .1); s.face(x, 1, 0, 1.2, 9.8, 4.4, 0x4f7a72, 'lancet', .2)
    s.hip(s.square(.55, -.1, 2 * s.A * .34, 2 * s.D * .8), 12.5, 5., 0xb95f45, 1., .6); s.box(s.square(.55, -.1, 2 * s.A * .34, 2 * s.D * .8), 9, 12.5, 0xdad8ce); s.minaret(-.88, .7, 3., 20, 0xdad8ce, ('pyramid', 3.4, 0xb95f45), 4, None, .84)


@of('w172904416', 115, 14.)
def al_abrar(s):
    c, y = 0xe9d9a8, 0xd9bf72; g = s.fit(.3); s.box(g, -1, 8., c); s.windows(g, 0, 4.6, 2., 1.2, DARK, 'arch'); s.parapet(g, 5.6, c, .9, 1.4); s.box(shapely.buffer(g, .3, join_style='mitre'), 5., 5.6, y); s.gable(0, -.15, 2 * s.D * .72, 2 * s.A - .8, 8., 3., 0xc06f45, c, 'x'); s.windows(s.square(0, -.02, 2 * s.A - 1, 2 * s.D * .98), 6.2, 7.6, 1.4, 1.2, DARK, 'arch')
    for x in (-.86, .86): p = s.at(x, .97); s.lathe(p, [(.9, -1), (.85, 8), (1.1, 8.2), (.6, 8.6), (.42, 13.), (0, 14)], 0, c, 8); s.crescent(p, 13.8, 1.5)
    s.crescent(s.at(0, 1), 6.6, 1.4)


@of('w172093878', 115, 23.)
def al_amin(s):
    o, r = 0xc48a4c, 0xa03f45; g = s.fit(.4); s.box(g, -1, 11., o)
    for h in (2., 5.5, 9.): s.box(shapely.buffer(g, .1, join_style='mitre'), h, h + .5, 0xefe8d8, 0xb9a48c)
    s.windows(g, 2.8, 5.2, 1.6, 2.4, GLASS, 'square'); s.windows(g, 6.4, 8.8, 1.6, 2.4, GLASS, 'square'); s.hip(g, 11, 5., r, 1., .5)
    for x in (-.66, 0, .55): s.box(s.square(x, .94, 6.4, 5), -1, 11.6, o); s.gable(x, .94, 6.4, 5, 11.6, 4.8, r, o, over=.7, verge=r); s.face(x, .94, 0, 3., 11., 3.8, 0xefe8d8, 'arch', 2.6); s.face(x, .94, 0, 3.3, 10.6, 3., 0x7c8488, 'arch', 2.7)
    s.box(s.square(.92, .9, 5.), -1, 20, o); [s.box(s.square(.92, .9, 5.2), h, h + .6, 0xefe8d8, o) for h in (4, 9, 14, 18.6)]; [s.gable(.92, .9, 3.4, 6.2, h, 2.4, r, o, a, verge=r) for h, a in ((7, 'y'), (15, 'x'), (20, 'y'), (20, 'x'))]; s.crescent(s.at(.92, .9), 22.4, 2.)


@of('w295367705', 177, 32.)
def al_ansar(s):
    c = 0xd6d6d0; g = s.fit(3.5); s.lit(g, -1, 14, 0xbfc0bc, 3); f = s.fit(.4); s.box(f, 5, 15.5, c, 0xb9b8b2); r = 1.75
    for a, b in _edges(shapely.simplify(f, .5)):                                   # lattice screen: diamonds of darker openings
        L = np.hypot(*(b - a)); n = int(L // r)
        if n < 2: continue
        t = (b - a) / L; o = np.array([t[1], -t[0]]) * .1
        for i in range(n):
            for j in range(6): m = a + t * L * (i + .5) / n + o; q = lambda u, h: (*(m + t * u), s.z + h); y = 6. + j * 1.65; w = .5; s.add(0x8b9290, [(q(-w, y + .6), q(0, y), q(w, y + .6)), (q(-w, y + .6), q(w, y + .6), q(0, y + 1.2))], 4.)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(shapely.buffer(f, -1).exterior, np.arange(0, f.exterior.length - 8, 7))): s.add(0x9a9c98, _beam((*p, s.z - 1), (*p, s.z + 5.2), .7), 10.)
    s.box(s.square(-.05, .1, 6.4), 14, 27, 0xe2dcbc); s.windows(s.square(-.05, .1, 6.4), 21, 25.6, 1.8, 2, DARK, 'arch'); s.dome(-.05, .1, 2.5, 27, 0x7fb0a8, 'round', H=2.4)


@of('w62272679', 337, 26.)
def alkaff_melayu(s):
    g = mosque(s, 0xe6e2d6, 7.5); s.box(shapely.buffer(g, .3, join_style='mitre'), 7, 7.6, 0xb0705c); s.dome(-.2, 0, 7., 7.6, 0x6fa88c, 'round', 1.6, 0xe6e2d6, 5.4); p = s.at(.9, -.85); s.minaret(.9, -.85, 5.6, 19.5, 0xeae6da, ('dome', 2.4, 0x5f9f74), 16, 0xe6e2d6, .8)


@of('w299966997', 199, 33.)
def an_nahdhah(s):
    g = s.fit(.4); s.lit(g, -1, 14, 0x4f7f7c, 4); s.parapet(g, 14, 0x5f8f8b, 1.); s.box(s.square(-.62, .4, 7, 12), -1, 21, 0xb9bcbd); s.box(s.square(-.44, .5, 2.2, 6.), -1, 31, 0xc4a45c); p = s.at(-.44, .5, 0, 3.1); s.crescent(p, 25., 4.6, 0xd6d9da); s.box(s.square(-.1, -.4, 2 * s.A * .3, 2 * s.D * .3), 14, 18, 0x3d3d40, 0xc4a45c)


@of('w203052305', 48, 30.)
def assyafaah(s): s.lit(s.fit(.4), -1, 15, 0xb4babc, 4); s.box(s.square(-.1, .1, 14, 12), -1, 21, 0x8d9498); s.lit(s.square(-.1, .1, 14.2, 12.2), 3, 20, 0xb9bec0, 5); s.box(s.square(.5, .55, 2 * s.A * .42, 9.), 9, 15.5, 0x9da5a8); s.box(s.square(.95, .72, 1.6, 2.4), -1, 29, 0x4c6a86); s.crescent(s.at(.95, .72, 0, 1.3), 24, 3., 0xd6d9da)


@of('w190944931', 121, 28.)
def hajjah_fatimah(s):
    """1846. Its eight-sided spire, built like a church steeple, leans slightly."""
    c, k = 0xebe8de, 0x5b5148; g = s.fit(.3); s.box(g, -1, 6.4, c, 0xc6bfae); s.windows(g, 1., 4.6, 1.6, 2., 0x6b6255, 'arch'); s.box(shapely.buffer(g, .35, join_style='mitre'), 5.9, 6.4, 0xa0604c, 0xc6bfae); s.dome(0, -.25, 6., 6.4, 0xb99a5c, 'onion', 2.2, c, 7.4); s.pinnacles(s.square(0, -.25, 14), 6.4, 3.4, c, 7, .9)
    s.box(s.square(0, .82, 7.4), -1, 9.5, c); s.box(s.square(0, .82, 8.), 8.8, 9.5, k, c); p = s.at(0, .82); h = 9.5; lean = s.r * .035
    for a, b in ((2.9, 5.), (2.45, 4.4), (2., 3.6)): s.lathe(p, [(a, 0), (a, b - .7), (a + .5, b - .6), (a + .5, b), (a * .8, b)], h, c, 8); s.lathe(p, [(a + .52, b - .62), (a + .52, b - .35)], h, k, 8); [s.disc(0, .82, h + b * .45, .5, k, a * .93, 0, 0)]; h += b; p = p + lean * b
    s.lathe(p, [(1.7, 0), (.3, 4.6), (0, 5.4)], h, c, 8); s.hip(s.square(-.6, .5, 9, 7), 6.4, 2.4, 0xa85a45, .6, .6)


@of('w454274728', 115, 24.)
def khadijah(s): g = mosque(s, 0xa9cdb4, 8.); s.box(s.square(-.3, .6, 2 * s.A * .6, 2 * s.D * .36), -1, 9, 0xb9ada0); s.windows(s.square(-.3, .6, 2 * s.A * .6, 2 * s.D * .37), 4.6, 8, 1.4, 1.4, 0x4c5a55, 'arch'); s.palace(.35, -.2, 11, 11, 9, 0xb4583f, WHITE, 0xa9cdb4, 2, 1.6, tip=0., curl=.1, run=1.2) if 0 else s.hip(s.square(.3, -.2, 13, 13), 8., 4.6, 0xb4583f, 1., .6); s.minaret(-.86, .84, 3., 18.6, 0xc4b5a4, ('spire', 4.6, 0x3f8a58), 8, 0x4f9a6c, .72)


@of('w595932319', 24, 15.)
def abdul_aleem(s): s.box(s.fit(.3), -1, 4.6, 0xece4d2); s.windows(s.fit(.3), .8, 3.8, 1.4, 1.2, DARK, 'arch'); s.hip(s.fit(.3), 4.6, 3., 0xb4583f, .8, .55); s.minaret(-.5, .6, 3.4, 12.2, 0xece4d2, ('dome', 1.8, 0x8d4a38), 8, 0xdcc9a4, .74)


@of('w176326990', 39, 21.)
def abdul_gafoor(s):
    """1907: yellow and green, with a many-pointed cupola on a tall drum and rows of small minarets."""
    c, v = 0xe2c874, 0x4f7a58; g = s.fit(2.); s.box(g, -1, 8.4, c, 0xd9cfae); s.windows(g, 1., 5.8, 1.7, 1.6, v, 'arch', trim=0xefe6c4); s.box(shapely.buffer(g, .4, join_style='mitre'), 6.6, 7.1, v, c); s.parapet(g, 8.4, c, .8, 1.5)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(g.exterior, np.arange(0, g.exterior.length - 3, g.exterior.length / 16))): s.lathe(p, [(.6, 0), (.6, 2.6), (.9, 2.7), (.9, 3.), (.55, 3.1)], 7.6, c, 8, 10.); s.lathe(p, [(x * .8, z * 1.5) for x, z in ONION], 10.7, v, 8, 10.)
    s.front_gable(0, .9, 8., 8.4, 5., c, 1., [(1, 0), (.9, .3), (.5, .55), (.2, .95), (0, 1.)]); s.disc(0, .9, 9.4, 1.8, v, .6); s.disc(0, .9, 9.4, 1., 0xe9dba4, .66); s.lathe(s.at(0, 0), [(4., 0), (4., 4.4), (4.5, 4.5), (4.5, 5.)], 8.4, c, 16); s.pinnacles(shapely.Point(s.at(0, 0)).buffer(4.1), 13.4, 3.6, v, 3.2, .9)
    for i in range(12): a = math.pi * i / 6; q = s.at(0, 0, 4.05 * math.cos(a), 4.05 * math.sin(a)); s.add(v, _beam((*q, s.z + 9.2), (*q, s.z + 12.), .8), 6.)
    s.dome(0, 0, 3.4, 13.4, 0x5f8f6a, H=5., n=12)


@of('w266390564', 221, 15.)
def kampung_pasiran(s): g = s.fit(1.4); v = 0x7fb8a6; s.box(g, -1, 8., 0x6a5148); s.windows(g, 1, 7, 2., .8, DARK, 'square'); s.hip(g, 8, 3., v, 1.4, .5); s.skirt(1, 1, s.at(0, 0), 3.5, .1, .1, v) ; s.tower(.1, .8, 5.4, [(9., 1.)], 0xe6dcc0, None, 8, None, 'square'); s.lathe(s.at(.1, .8), [(1.7, 0), (1.5, 5.), (2.2, 5.6), (2.2, 6.), (0, 6.)], 9., 0x7fb0ae, 8); s.box(shapely.buffer(g, 1., join_style='mitre'), 3.4, 3.7, v)


@of('w739520595', 31, 19.)
def masjid_ahmad(s): g = s.fit(.3); s.lit(g, -1, 10.5, 0xe9e6de, 3); s.box(s.square(-.6, .2, 2 * s.A * .34, 2 * s.D * .8), -1, 11, 0xc48a4c); s.hip(g, 11, 2., 0x6d4a40, .6, .4); s.minaret(.62, .7, 3., 15.6, 0x6d4038, ('slab', .5, 0x6d4038), 4, None, .84)


@of('w262173423', 303, 21.)
def ahmad_ibrahim(s):
    c = 0xefeeea; g = s.fit(.4); s.box(g, -1, 5.4, 0xb9b8b2, c); s.windows(g, .4, 4.6, 2.6, .8, DARK, 'square'); s.parapet(g, 5.4, c, 1.4); s.box(s.square(0, -.1, 2 * s.A * .6, 2 * s.D * .6), 5, 8.6, c); s.windows(s.square(0, -.1, 2 * s.A * .6, 2 * s.D * .6), 6.4, 8.2, .5, .5, 0xb4b5b2, 'square'); t = s.square(0, .72, 5.4); s.box(t, -1, 15.5, c)
    for h in range(5, 15): s.windows(t, h, h + .6, .5, .45, 0xa9acaa, 'square', skip=1)
    s.dome(0, .72, 3., 15.5, 0x8fa4b8, H=5.)


@of('w397219589', 170, 22.)
def abdul_razak(s): mosque(s, 0xe9e2cf, 5.4); s.hip(s.square(.2, -.35, 11, 24), 5.4, 3., 0xa8564a, .8, .5); s.minaret(.62, .72, 4.6, 17, 0xe6d8b8, ('dome', 2.4, 0xb4543f), 4, 0xe6d8b8, .74); s.dome(.05, .55, 3.4, 5.4, 0xefeeea, 'onion', .8)


@of('w723676572', 297, 26.)
def al_burhani(s):
    c = 0xefebe4; g = s.fit(.2); s.lit(s.rect(-.95, .95, -.96, .62), -1, 22, c, 6); s.box(s.rect(-1, 1, .5, 1), -1, 9., c)
    for u in (-3.1, 0, 3.1): s.face(0, 1, u, 0, 6.4, 2.5, DARK, 'lancet', .1)
    s.parapet(s.rect(-1, 1, .5, 1), 9, c, .5, 1.2); s.dome(-.3, .76, 1.8, 9.5, WHITE, H=2.4); s.parapet(s.rect(-.95, .95, -.96, .62), 22, c, 1., 1.4)
    for x in (-.8, .8): s.lathe(s.at(x, .58), [(.7, 0), (.7, 3.), (0, 4.4)], 21.5, c, 8)


@of('w451925813', 223, 18.)
def al_huda(s): mosque(s, 0xe6d9bf, 5.); s.hip(s.fit(.4), 5., 2.6, 0xa9c49a, 1., .4); s.dome(-.15, .1, 3.6, 6.4, 0xdcb53c, 'onion', .8); s.minaret(.5, .74, 4.4, 14, 0xe4b98a, ('dome', 1.9, 0xdcb53c), 4, 0xe9e2d2, .66)


@of('w232204347', 292, 34.)
def al_iman(s):
    c, r = 0xdfae96, 0xb5553f; g = s.fit(.5); s.box(g, -1, 15, c, 0xb98a78); s.box(shapely.buffer(g, .3, join_style='mitre'), 7, 7.5, 0xefd9c4, c); s.windows(g, 1, 6., 1.8, 2, 0x8a8f94, 'arch', trim=0xefd9c4); s.windows(g, 8.6, 13.6, 2.6, 2.4, 0x8a8f94, 'lancet', trim=0xefd9c4); s.hip(s.fit(3.), 15, 3.4, 0x9a4a3c, .4, .5)
    for x, y in ((-.9, .84), (.9, .84), (-.9, -.6), (.84, -.8), (-.35, .98), (.35, .98)): p = s.at(x, y); s.lathe(p, [(1.8, -1), (1.8, 16.4), (2.2, 16.6), (2.2, 17), (0, 21.6)], 0, r, 8); s.lathe(p, [(1.84, -1), (1.84, 16.2)], 0, c, 8)
    s.minaret(.62, .62, 3.6, 28, c, ('spire', 6., 0xa8433c), 8, 0xefd9c4, .84)


@of('w213593443', 273, 34.)
def al_istighfar(s):
    c, b = 0xeeeae0, 0x2f58a4; g = s.fit(.4); s.box(g, -1, 11, c); s.box(shapely.buffer(g, .12, join_style='mitre'), -1, 3.4, 0x4c93b4, c); s.windows(g, 4.4, 9.4, 1.5, 2.2, 0x5b7488, 'arch'); s.parapet(g, 11, c, .8); k = s.at(-.05, 0); s.lathe(k, [(11, 0), (11, 3), (11.6, 3.1), (8., 4.6), (6.6, 4.8)], 11, c, 24); s.lathe(k, [(11.65, 3.05), (8., 4.65)], 11, b, 24); s.dome(-.05, 0, 6.2, 15.6, b, H=9., n=24)
    p = s.at(-.84, .88); s.lathe(p, [(2.4, -1), (2.4, 10)], 0, c, 4); s.minaret(-.84, .88, 3.2, 28, c, ('onion', 3.4, b), 8, b, .84); s.lathe(p, [(1.6, 0), (2.9, 1.4), (2.9, 1.9), (1.6, 2.1)], 14, b, 8)


@of('w233022890', 203, 30.)
def al_khair(s): c, v = 0xe9e4ea, 0x6f5a90; g = mosque(s, c, 13., 0, win='lancet', glass=0x6d6480, wide=2.6, gap=2.4, trim=v); s.box(shapely.buffer(g, .3, join_style='mitre'), 12.4, 13, v, 0xb9b4bd); s.lathe(s.at(-.5, .3), [(7, 0), (7, 3), (0, 4.)], 13, v, 20); s.dome(0, -.2, 6, 13, 0x8f7fae, 'round', 2., c, 4.6); s.minaret(.88, .8, 3.4, 25.5, 0x8d7aa8, ('onion', 3.4, v), 8, c, .86)


@of('w32919131', 35, 31.)
def al_mawaddah(s):
    c = 0x8f8270; g = s.fit(1.); s.lit(g, 0, 16.4, 0x6d7274, 4); f = s.fit(.3); s.box(shapely.buffer(f, .1), 15.6, 17, c, 0xb0aca4)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(f.exterior, np.arange(0, f.exterior.length, 2.4))): v = np.array(p); s.add(c, _beam((*v, s.z + 4), (*v, s.z + 15.8), .75), 12.)
    s.windows(f, 3.8, 15.4, 1.5, .9, 0x4e5a60, 'arch'); k = s.at(.95, 1, 2.5, 1.5); s.lathe(k, [(1.7, -1), (1.1, 27)], 0, 0xa38f6c, 8); s.crescent(k, 26.6, 5., 0xc6b48c)


@of('w37355745', 172, 31.)
def al_muttaqin(s):
    c = 0xe9e4d8; g = mosque(s, c, 9., 2); s.box(s.square(-.45, .55, 2 * s.A * .46, 2 * s.D * .4), 5, 12.5, 0x57555a); t = s.square(-.45, .55, 2 * s.A * .461, 2 * s.D * .401); [s.windows(t, h, h + .5, .7, .5, 0x8f8c8a, 'square') for h in (6, 7.4, 8.8, 10.2, 11.4)]
    s.box(s.square(.3, .8, 6.4), -1, 23, c); s.face(.3, .8, 0, 6, 15, 2.6, 0x4a484d, out=.15, dy=3.2); s.face(.3, .8, 0, 18, 21, 2.2, 0x4a484d, out=.15, dy=3.2); s.dome(.3, .8, 3.9, 22.4, 0x6f6764, 'onion', H=7.); s.gable(.4, -.5, 16, 20, 9, 2.6, 0xa9b0b3, c)


@of('w452284988', 58, 13.)
def al_taqua(s): mosque(s, 0xe9e0cc, 4.4); s.hip(s.fit(.5), 4.4, 4.4, 0xb4583f, 1.2, .45); s.tower(0, 0, 4., [(10.4, 1.)], 0xf0ebe0, ('pyramid', 2.4, 0xb95f45, 'moon'), 4, None, 'arch', base=6.)


@of('w445271591', 284, 30.)
def alkaff_serangoon(s): c, v = 0xe4e4da, 0x4f8f70; g = mosque(s, c, 6.4); s.gable(.05, .1, 14, 2 * s.D * .84, 7.4, 5., 0xb4604a, c, over=.9, verge=v); s.box(s.square(.05, .1, 14, 2 * s.D * .84), 0, 7.4, c); s.face(.05, .1, 0, 1.4, 8.6, 4.2, 0x7fae96, 'lancet', .1, dy=s.D * .84); s.minaret(-.72, .55, 4., 22, c, ('spire', 7.6, 0xe9e9e0), 12, v, .82)


@of('w396336447', 52, 17.)
def angullia(s):
    m = 0x8a4450; g = s.fit(.3); s.lit(g, -1, 15, m, 4); s.box(shapely.buffer(g, .3, join_style='mitre'), 14.6, 15.4, 0xb98a72, 0xb0a298); s.pinnacles(g, 15, 2., m, 8, .7); s.windows(g, 1, 9.4, 4.6, 1.8, 0x5a6874, 'arch', trim=0xc99a84); s.windows(g, 11., 14., 2.4, 2., 0xdcd4cc, 'arch')
    s.box(s.square(.8, .9, 7., 6., dy=3.), -1, 5., 0xe0c988); s.windows(s.square(.8, .9, 7., 6., dy=3.), 0, 4., 2.4, .8, DARK, 'arch'); s.pinnacles(s.square(.8, .9, 6.4, 5.4, dy=3.), 5, 3.4, 0xe0c988, 6, 1.1)


@of('w303267060', 178, 31.)
def ar_raudhah(s):
    c = 0xb6b9b6; g = s.fit(.4); s.lit(g, -1, 12, c, 3); s.box(s.square(.1, .1, 2 * s.A * .6, 2 * s.D * .6), 11, 17, c); q = s.square(.1, .1, 2 * s.A * .6, 2 * s.D * .6); [s.windows(q, h, h + .7, .8, .5, 0x868a8c, 'square') for h in (12.4, 13.6, 14.8, 16.)]
    s.box(s.square(-.8, .8, 9), -1, 18, 0xa3a7a5)
    for a in (-1, 1):
        for b in (-1, 1): s.add(c, _beam(s.P(s.at(-.8, .8), a * 3.2, b * 3.2, 18), s.P(s.at(-.8, .8), a * 3.2, b * 3.2, 30), 1.8))
    s.box(s.square(-.8, .8, 8.2), 29.4, 30.6, c); s.crescent(s.at(-.8, .8, 0, 0), 20, 6.5, 0xc4a45c)


@of('w172596716', 131, 40.)
def bencoolen(s):
    c, v = 0x9fcab4, 0x4d8f78; s.lit(s.rect(-.96, .96, -.96, .2), -1, 39., 0xd0a184, 12); f = s.rect(-.98, .98, .1, .97); s.box(f, -1, 14.5, c, 0xb4c4ba); s.windows(f, 0, 4.4, 2.6, 1.3, DARK, 'arch')
    for h in (5.6, 9.8): s.windows(f, h, h + 3., 2., 1.7, v, 'arch', trim=0xe6efe6)
    s.box(shapely.buffer(f, .3, join_style='mitre'), 13.8, 14.6, 0xe6efe6, 0xb4c4ba); s.box(s.rect(-.5, .9, .2, .8), 14.5, 18, 0x3d4a58); s.box(s.square(-.82, .86, 6.), -1, 22, c); s.face(-.82, .86, 0, 8, 20.6, 3.8, 0xe6efe6, 'arch', .1, dy=3.); s.face(-.82, .86, 0, 8.4, 20., 3., v, 'arch', .2, dy=3.); s.dome(-.82, .86, 2.6, 22, GOLD, H=3.6)


@of('w170417140', 111, 24.)
def darul_aman(s):
    r = 0xa54a3d; g = s.fit(1.5); s.box(g, -1, 4.4, 0xe6dcc6); s.windows(g, .6, 3.8, 2., 1., DARK, 'arch'); s.hip(g, 4.4, 8., r, 1.8, .55); s.gable(0, -.1, 5, 8, 11.5, 2.4, r, 0x6d3a32); k = s.at(-.62, .84); s.tower(-.62, .84, 4., [(14.5, 1.)], 0xb9a184, None, 4, None, None)
    for h in range(0, 14, 4): [s.add(0x8d7658, _beam((*(k + (s.r * a + s.f * b) * 2.1), s.z + h), (*(k + (s.r * c + s.f * d) * 2.1), s.z + h + 4), .3), 8.) for a, b, c, d in ((-1, 1, 1, 1), (1, 1, 1, -1), (1, -1, -1, -1), (-1, -1, -1, 1), (1, 1, -1, 1), (1, -1, 1, 1))]
    s.box(s.square(-.62, .84, 6.), 14, 15.6, 0xe6dcc6); s.skirt(3., 3., k, 17.2, 1.2, 2., r, .2); s.box(s.square(-.62, .84, 3.), 15, 20.6, 0x7a5148); s.skirt(1.4, 1.4, k, 20., 1.4, 2.2, r, .2); s.lathe(k, [(1.4, 0), (0, 2.)], 21.2, r, 4); s.crescent(k, 23, 1.8)


@of('w454060533', 0, 30.)
def darul_ghufran(s): c = 0xd6dadd; s.lit(s.fit(.4), -1, 16, c, 4); s.box(s.square(-.1, .7, 12, 11), -1, 20, 0xe2e5e7); s.face(-.1, .7, 0, 5, 18, 4., 0xa8926c, 'lancet', .1, dy=5.5); [s.face(-.1, .7, u, 6, 17, 1.6, 0xa8926c, 'lancet', .1, dy=5.5) for u in (-4, 4)]; s.box(s.square(.5, .7, 7), -1, 26, c); s.dome(.5, .7, 3., 26, 0x4c86a4, 'round', 1., c, 3.); s.dome(-.1, -.2, 8, 16, 0xb9c4cc, 'round', 1.6, c, 5.)


@of('w173723549', 249, 15.)
def darul_makmur(s):
    c = 0x8d8a86; g = s.fit(.4); s.box(g, -1, 11.5, 0xb9a184, 0x9a9892); s.windows(g, 1, 4, 1.8, 1.8, GLASS, 'square'); f = s.square(0, 1, 2 * s.A * .74, 1., dy=-.9); s.box(f, 0, 14, 0x3f4044, 0x3f4044)
    for k in (-1, 0, 1):                                                           # three stepped lattice panels
        for i in range(-3, 4):
            for j in range(6 + 2 * (3 - abs(i))): s.face(0, 1, k * s.A * .5 + i * 1.1, 2.4 + j * .82, 3.1 + j * .82, .9, 0xd9d6cc, out=-.25, fine=4.)
    s.box(s.square(-.8, .7, 7, 7), -1, 14.6, 0xb9a184); s.face(-.8, .7, 0, 5, 13, 4, 0xd9b45c, 'square', .1, dy=3.5)


@of('w594800321', 174, 19.)
def darussalam(s):
    c, v = 0xd9c6a4, 0x5fa86c; g = s.fit(.3); s.box(g, -1, 7., c, 0xb9b09c); s.windows(g, 1, 2.6, 1.3, 1.6, DARK, 'square'); s.lathe(s.at(-.34, -.02), [(15, 0), (15, 1.2), (12, 3.6), (12, 5.)], 7, v, 12); s.lathe(s.at(-.34, -.02), [(12, 5.), (8.6, 8.4), (4., 10.6), (0, 11.3)], 7, 0x6fb87a, 12); s.crescent(s.at(-.34, -.02), 18, 2.); s.minaret(.62, .82, 4., 17, c, ('pyramid', 2., v), 4, None, .8)


@of('w35096650', 21., 31.)
def en_naeem(s): c = 0xe9e7df; g = mosque(s, c, 6.); s.box(s.square(0, 0, 18), 0, 10, c); s.windows(s.square(0, 0, 18), 6.8, 9.2, 1.2, 1.2, 0x5b7a70, 'square'); s.hip(s.square(0, 0, 18), 10, 3., 0x8fae9c, .8, .4); t = s.square(-.72, .72, 5.); s.box(t, -1, 24, c); [s.box(s.square(-.72, .72, 5.16), h, h + .12, 0xc4c2ba, c, 6.) for h in np.arange(1.5, 24, 1.5)]; s.dome(-.72, .72, 2.9, 24, 0xd9a83c, H=4.8)


@of('w454254204', 165, 22.)
def haji_mohd_salleh(s):
    c, v = 0xe0c27a, 0x3f6f58; g = s.fit(.3); s.lit(g, -1, 15, c, 4); [s.box(s.square(x, .96, 2.6, 2.), -1, 15.4, v) for x in (-.86, .86)]; s.gable(0, .86, 7., 4., 15, 3.4, 0xb9603f, c, over=.6); s.crescent(s.at(0, .86), 18.4, 2.); s.face(0, 1, 0, .4, 4.8, 8.6, WHITE, 'arch', out=-.05); s.face(0, 1, 0, .4, 4.2, 7.2, 0x4c5a55, 'arch', out=.05); s.box(shapely.buffer(g, .4, join_style='mitre'), 14.6, 15.2, 0xb9603f, 0xb9ac94)
    for x in (-.82, .82): p = s.at(x, .82); s.box(s.square(x, .82, 3.2), 15, 18, WHITE); s.disc(x, .82, 16.6, 1., v, dy=1.6); s.lathe(p, [(1.6, 0), (1.2, .8), (0, 1.3)], 18, WHITE, 10)
    for h in (6., 9.2, 12.): [s.face(0, 1, u, h, h + 2.2, 1.4, WHITE, 'arch' if h == 12. else 'square', out=.02) for u in (-5, -2.4, 0, 2.4, 5)]; [s.face(0, 1, u, h + .2, h + 2., 1.1, 0x4c6a60, 'arch' if h == 12. else 'square', out=.1) for u in (-5, -2.4, 0, 2.4, 5)]


@of('w241254838', 224, 24.)
def haji_yusoff(s): c, v = 0x9fce74, 0x3a8a52; g = s.fit(.3); s.box(g, -1, 13.5, c); s.windows(g, .4, 3.4, 2., .8, 0x355c44, 'square'); s.windows(g, 5., 12.4, 1.7, 1.2, v, 'lancet', trim=0xd6eab0); s.hip(g, 13.5, 2.4, 0xa85a45, .9, .5); s.box(shapely.buffer(g, 1.2, join_style='mitre'), 3.6, 4., v); s.box(s.square(.45, .3, 3.2), 0, 20, c); s.face(.45, .3, 0, 14.5, 19, 1.3, v, 'lancet', .1, dy=1.6); s.dome(.45, .3, 2., 20, 0x2f7a48, H=3.2)


@of('w448460532', 311, 33.)
def kebun_limau(s): c = 0xe6e2d6; g = mosque(s, c, 11., 0, win='arch', glass=0x5a5248, wide=2., gap=1.4); s.box(shapely.buffer(g, .2, join_style='mitre'), 5.4, 6., 0xa0564c, c); s.box(s.square(.6, -.3, 9, 14), -1, 13, 0xa0564c); s.dome(-.1, -.45, 5., 11, 0x3f9490, 'round', 1.4, c, 4.); s.minaret(-.12, .55, 4.2, 27.5, c, ('dome', 2.4, 0xb0565a), 16, 0xb0565a, .86)


@of('w499649047', 103, 33.)
def hasanah(s): c = 0xeceae4; s.lit(s.fit(.4), -1, 15, c, 4); s.box(s.square(.15, -.25, 18, 20), 14, 19.5, c); s.dome(.15, -.25, 6.6, 19.5, 0xcf9f35, H=8.6, n=28); s.minaret(-.62, .72, 4., 27.5, c, ('onion', 3.4, 0xcf9f35), 12, c, .84); s.box(s.square(.2, .9, 9, 4), 8, 12, 0xc4a884)


@of('w743796829', 107, 13.)
def hussain_sulaiman(s): s.box(s.fit(.4), -1, 4.2, 0xeceae0); s.windows(s.fit(.4), 1, 3.2, 1.8, 1.4, 0x3f7a5c, 'square'); s.hip(s.fit(.4), 4.2, 3.2, 0xb9b45c, 1., .5); s.gable(-.1, -.4, 6, 6, 5.6, 2., 0xb9b45c, 0x7fae96); s.dome(-.1, -.4, 2.2, 7.6, 0xd0a03a, H=3.4)


@of('w508994096', 103., 21.)
def jamae(s):
    """1835: two square gate minarets of seven stages, joined by a tiny palace front."""
    c, w = 0x9db59a, 0xe6e8da; g = s.fit(.3); s.box(g, -1, 5.6, w, 0xc6c2b0); s.windows(g, 1, 4.6, 1.8, 2., 0x5f7a68, 'arch'); s.hip(s.square(0, -.2, 2 * s.A * .44, 2 * s.D * .5), 5.6, 3.4, 0xa9563f, .8, .5); y = .92; o = 5.4
    for e in (-1, 1):
        h = -1; p = s.at(0, y, e * o)
        for k in range(7): W = 5. - .34 * k; H = 3.6 if k == 0 else 2.5 - .06 * k; b = s.square(0, y, W, None, e * o); s.box(b, h, h + H, c); s.windows(b, h + H * .3 + (k == 0), h + H * .72, .7, 1.4, 0x4c5f52, 'arch', skip=2.); s.box(s.square(0, y, W + .6, None, e * o), h + H - .35, h + H, w); h += H
        s.lathe(p, [(x * 1.5, z * 2.4) for x, z in ONION], h, c, 10)
    s.box(s.square(0, y, 2 * o - 4.4, 3.), -1, 7.4, c); s.face(0, y, 0, 0, 4., 2.4, DARK, 'arch', .1, dy=1.5); s.front_gable(0, y, 6., 7.4, 4., w, .8, [(1, 0), (.8, .5), (.4, .7), (0, 1)]); [s.face(0, y, u, 5., 7., .8, 0x4c5f52, 'arch', .1, dy=1.5) for u in (-1.6, 0, 1.6)]


@of('w419646843', 106, 15.)
def jamek_queenstown(s): mosque(s, 0xc9c6bc, 3.8); s.hip(s.fit(.4), 3.8, 2.2, 0x7d5a4c, 1., .35); s.tower(-.3, .5, 3.4, [(8., 1.)], 0xefeeea, None, 4, None, None); s.box(s.square(-.3, .5, 5.2), 8, 9.4, 0xefeeea); s.box(s.square(-.3, .5, 3.4), 9.4, 11.8, 0xefeeea); s.windows(s.square(-.3, .5, 3.4), 9.8, 11.4, 1.1, 1.4, DARK, 'lancet', skip=2.); k = s.at(-.3, .5); s.skirt(2, 2, k, 11.6, 1.4, 1.8, 0x4f7a62, .4); s.lathe(k, [(1.5, 0), (0, 1.4)], 12.9, 0x4f7a62, 4); s.crescent(k, 14.2, 1.6)


@of('w255393930', 5, 24.)
def jamiyah(s): y = 0xdcae3c; s.box(s.fit(.4), -1, 6., 0xe4e2dc, 0xb9b6ac); s.windows(s.fit(.4), .8, 5, 2.4, 1.4, DARK, 'square'); s.box(shapely.buffer(s.fit(.4), 1., join_style='mitre'), 5.6, 6., 0x6d4a40); s.lit(s.square(.42, -.1, 2 * s.A * .46, 2 * s.D * .62), 5, 17, y, 3); k = s.at(-.18, .05); s.lathe(k, [(8.5, 5), (8.5, 15), (7., 15.4), (7., 18.5), (7.6, 18.7), (7.6, 19.4)], 0, y, 24); s.lathe(k, [(8.4, 0), (9.2, 1.6), (8.6, 3.4), (5., 5.), (0, 5.6)], 19.2, 0x5b8a8e, 24); [s.add(DARK, _beam((*(k + 7.1 * np.array([math.cos(a), math.sin(a)])), s.z + 16), (*(k + 7.1 * np.array([math.cos(a), math.sin(a)])), s.z + 18), 1.3), 8.) for a in np.arange(12) * math.pi / 6]; s.lathe(s.at(-.18, .62), [(5.4, 0), (0, 3.4)], 9, 0xeccb84, 8)


@of('w172367155', 94, 14.)
def kampong_delta(s): r = 0xa8433f; g = s.fit(1.4); s.box(s.fit(.4), -1, 3.4, 0xc4c2bc); s.windows(s.fit(.4), 1, 3, 2, 1, DARK, 'square'); s.hip(s.fit(.4), 3.4, 1.6, r, .8, .6); s.box(g, 3, 7.4, 0xeceae2); s.windows(g, 5., 6.8, 1.1, 1.7, 0x5a4a44, 'arch'); s.hip(g, 7.4, 3., 0xb45c40, 1.2, .6); s.box(s.square(-.7, .92, 2.6), -1, 12.6, 0xc9ced2); s.crescent(s.at(-.7, .92, 0, 1.4), 9.8, 2., 0x6d7a82)


@of('w453583783', 77, 18.)
def kampung_siglap(s):
    r = 0xa8604c; g = s.fit(.8); s.box(g, -1, 3.8, 0xe2dccc); s.windows(g, .5, 3.2, 2., 1.2, 0x3f6f58, 'square'); s.hip(g, 3.8, 3.4, r, 1.2, .5)
    for x in (-.5, .1, .6): s.lathe(s.at(x, 0), [(6.2, 0), (2.6, 1.8), (2.6, 2.6), (3.6, 2.6), (0, 4.8)], 5.6, r, 4)
    s.box(s.square(-.86, .7, 4.), -1, 13.5, 0xa8443f); k = s.at(-.86, .7); [s.box(s.square(-.86, .7, 4.16), h, h + .4, 0xe2dccc, 0xa8443f) for h in (3, 7.5, 12)]; s.box(s.square(-.86, .7, 3.), 13.5, 15, 0x4d3a34); s.lathe(k, [(4.2, 0), (0, 3.)], 14.6, r, 4)


@of('w817798822', 350, 22.)
def kassim(s): v = 0x3f8a5c; g = s.fit(.4); s.box(g, -1, 9., 0xa98a78); s.windows(g, 4.6, 8.4, 2.2, .8, 0xe6e4dc, 'square'); [s.face(x, 1, 0, 0, 4., 3.4, 0xe0b93c, 'lancet', out=.05) for x in (-.72, -.36, 0, .36, .72)]; [s.face(x, 1, 0, 0, 3.2, 2.4, DARK, 'lancet', out=.15) for x in (-.72, -.36, 0, .36, .72)]; s.lathe(s.at(0, 0), [(s.D * 1.05, 0), (s.D * .62, 3.2), (s.D * .6, 4.4), (0, 7.)], 9, v, 8); s.lathe(s.at(0, 0), [(1.1, 0), (.2, 7.), (0, 7.4)], 15, v, 8)


@of('w308900485', 22, 13.)
def khalid(s): s.box(s.fit(.4), -1, 4.4, 0xe2d8c0); s.windows(s.fit(.4), .8, 3.6, 2., .9, DARK, 'square'); s.hip(s.fit(.4), 4.4, 3.6, 0xb0583f, 1., .5); s.dome(0, -.1, 1.9, 8., 0x2f7a4c, H=2.8)


@of('w491057819', 61, 25.)
def maarof(s):
    c = 0xe6e2d2; g = s.fit(1.); s.lit(g, -1, 16, 0xd6d2c2, 4); f = s.fit(.4)
    for p in shapely.get_coordinates(shapely.line_interpolate_point(f.exterior, np.arange(0, f.exterior.length - 2, 6.))): s.lathe(p, [(1.1, 0), (1.1, 13)], 3, c, 8)
    s.box(f, 15.6, 18.4, c, 0xbdb9aa); s.dome(0, 0, 9., 18.4, 0xdedacc, 'round', 1.4, c, 4.6, n=28); s.box(s.square(-.8, -.8, 6), -1, 24, c)


@of('w531916524', 142, 25.)
def malabar(s):
    b = 0x7fb0c4; g = s.fit(.4); s.box(g, -1, 9.5, b, 0xc4ccd0); s.windows(g, .6, 4., 1.8, 1.6, 0x2f4a5c, 'arch', trim=0xe2ecee); s.windows(g, 5.4, 8.4, 1.3, 1.9, 0x2f4a5c, 'arch', trim=0xe2ecee); s.box(shapely.buffer(g, .4, join_style='mitre'), 9, 9.6, 0x3f7f8c, b); s.parapet(g, 9.5, b, .9)
    s.box(s.square(0, .72, 9.), -1, 13, b); s.face(0, .72, 0, 0, 5.4, 4., 0x2f4a5c, 'arch', .1, dy=4.5); s.dome(0, .72, 3.8, 13, GOLD, H=5.4); s.minaret(-.82, .82, 4.6, 19.4, 0x8fbccc, ('onion', 3.8, GOLD), 8, 0x3f8c98, .76); [s.lathe(s.at(x, y), [(q * 1.7, z * 2.6) for q, z in ONION], 10.2, GOLD, 12) for x, y in ((.8, .8), (.8, -.7), (-.6, -.75))]; s.gable(.1, -.4, 12, 16, 9.6, 3.4, 0xb9674c, WHITE)


@of('w173391653', 193, 21.)
def mujahidin(s): s.lit(s.fit(.4), -1, 14, 0xe9d3c4, 4); s.box(shapely.buffer(s.fit(.4), .9, join_style='mitre'), 13.8, 14.4, 0x7d6058, 0xb0a8a0); s.dome(.4, 0, 5., 14.4, 0xc9822f, 'round', 1., 0xe9d3c4, 4.4)


@of('w388268880', 264, 18.)
def mydin(s): c = 0xe6d6bc; g = shapely.buffer(shapely.buffer(s.geom, -3), 2.7, quad_segs=5); s.box(g, -1, 8, c); s.windows(g, 1, 3, 1.6, 2, DARK, 'square'); [s.box(shapely.buffer(g, .08), h, h + .15, 0xc4ae90, c, 8.) for h in (4, 5, 6)]; s.hip(g, 8, 2.8, 0x4d5a52, 1.1, .5); s.minaret(.72, .2, 3.2, 15.6, c, ('pyramid', 1.8, 0x4d5a52), 4, 0xcbb796, .84)


@of('w147104299', 120, 26.)
def omar_melaka(s): c = 0xefece4; g = mosque(s, c, 5.8); s.hip(g, 5.8, 3.6, 0x8d5246, .6, .45); s.front_gable(.1, 1, 8., 5., 3.4, c, 1.4); s.face(.1, 1, 0, 0, 6., 4., 0xc9c44a, 'arch', .8); s.face(.1, 1, 0, 0, 4., 3., DARK, 'arch', .9); s.minaret(.62, .3, 3.6, 20, 0xd0b98a, ('onion', 3.6, 0xc6a24c), 12, 0xb99a68, .78); s.dome(-.6, .85, 1.1, 6, 0xc9c44a, H=1.6, moon=False)


@of('w261413888', 132, 11.)
def omar_salmah(s): s.box(s.fit(1.), -1, 3.6, 0xd9cdb4); s.windows(s.fit(1.), .8, 3, 2.4, .8, 0x4a3f38, 'square'); s.hip(s.fit(1.), 3.6, 3.2, 0xc4c6c4, 1.6, .4); s.dome(.1, 0, 2., 6.6, 0xc6a03c, H=2.6, moon=False)


@of('w233521920', 194, 12.)
def petempatan(s): s.box(s.fit(1.), -1, 3.8, 0xc9b96a); s.windows(s.fit(1.), .6, 3.2, 2.6, .8, 0x3a3a34, 'square'); s.hip(s.fit(1.), 3.8, 1.8, 0x3f6f58, 1.4, .3); s.dome(0, .3, 2.6, 5.6, 0x3f9a5c, H=4.4)


@of('w474909151', 207, 31.)
def sallim_mattar(s): r, c = 0x9c4238, 0xefeae0; g = s.fit(.3); s.box(g, -1, 14.5, c); [s.windows(g, h, h + 2.4, 1.2, 1.8, 0x5b3a34, 'square') for h in (5, 8.6, 12.)]; s.box(s.square(.35, .54, 6.4, 2 * s.D * .5), 3, 16, r); s.face(.35, .54, 0, 8, 15, 2.6, WHITE, 'lancet', .1, dy=s.D * .5); s.dome(.15, -.2, 3.4, 14.5, 0x7f9a8c, 'round', 1.2, c, 3.); s.box(s.square(-.66, .3, 5.), -1, 17, 0x8d6452); s.minaret(-.66, .3, 3.8, 26, c, ('onion', 3., 0x7f9a8c), 4, 0x8d6452, .84); s.box(shapely.buffer(g, 1.4, join_style='mitre'), 3.4, 3.8, 0x3a3f3c)


@of('w401190523', 109, 20.)
def wak_tanjong(s): c, v = 0xeef0e6, 0x9cc49a; g = s.fit(.2); s.box(g, -1, 11, c); s.windows(g, 1.4, 4.6, 1.6, 2.2, 0x5b6f9a, 'arch', trim=v); s.windows(g, 6, 9.6, 1.6, 2.2, 0x5b6f9a, 'arch', trim=v); s.box(shapely.buffer(g, .3, join_style='mitre'), 10.4, 11, v, 0xc6cbb8); s.pinnacles(g, 11, 3.6, v, 6, 1.); s.dome(0, .1, 2.6, 11, 0xd6a53a, 'onion', 2., c, 4.)


@of('w1197550458', 236, 14.)
def taha(s): v = 0x3f9a84; g = s.fit(.3); s.box(g, -1, 8, 0xeef0ec, 0xb9bcb6); s.windows(g, 4.8, 7, 1.8, .8, 0x3a5a54, 'square', trim=v); s.windows(g, .6, 3., 2.2, 1.4, 0x3a4a4c, 'square'); s.box(shapely.buffer(g, .8, join_style='mitre'), 3.6, 4., v); s.dome(.45, .1, 3.4, 8, 0x3a8f72, 'onion', .8, 0xeef0ec, 3.6)


@of('w201275481', 317, 14.)
def tasek_utara(s): s.lit(s.rect(-.97, .97, -.97, .3), -1, 13, 0xeceae6, 4); b = s.rect(-.9, .9, .3, .95); s.box(b, -1, 3.4, 0xd6bfae); s.gable(0, .62, 2 * s.A * .92, 2 * s.D * .34, 3.4, 2.8, 0x4c443e, 0xd6bfae, verge=0x3f86c4); s.gable(.4, .3, 6.4, 5, 10.5, 2.6, 0x4c443e, 0xd9b84c, verge=0xeceae6)


@of('w505212786', 267, 20.)
def yusof_ishak(s): c = 0x5d4538; g = s.fit(.4); s.lit(g, -1, 18, c, 4); f = s.square(.1, .8, 16, 2 * s.D * .3); s.box(f, 4, 19.5, 0xe2dac6); s.windows(f, 7, 17.5, 1.3, 1.7, 0x4a3a32, 'arch'); s.box(shapely.buffer(g, .4, join_style='mitre'), 17.4, 18.6, 0xe2dac6, 0xb9b3a4); s.windows(g, 1, 16.6, 1.8, 3.4, 0xd9cfba, 'arch')


@of('auto:temenggong', 162)
def temenggong(s): s.box(s.fit(2.6), -1, 5., 0xf0efe9); s.windows(s.fit(2.6), .8, 4., 2., 1.4, 0x5a5a54, 'arch'); s.hip(s.fit(.6), 5., 4.2, 0x5f8a5c, .6, .5); g = s.fit(.8); [s.lathe(p, [(.4, -.6), (.36, 5.)], 0, WHITE, 8, 12.) for p in shapely.get_coordinates(shapely.line_interpolate_point(g.exterior, np.arange(0, g.exterior.length - 2, 4.2)))]


# --- Kwong Wai Siew Peck San Theng: columbarium, two temples, office hall, gallery wings, monument and archway round one estate
PST_TILE, PST_RED, PST_YELLOW, PST_STONE = 0x4f7a5a, 0xb0524a, 0xe6c64a, 0x6d7072


def spot(s, x, y):
    """Offsets that put a part at a map position instead of a fraction of the outline."""
    d = np.array([x, y]) - s.c; return dict(dx=float(d @ s.r), dy=float(d @ s.f))


def kiosk(s, x, y, r, h, tile, n=6, tiers=2):
    """A small open pavilion: red posts under stacked pointed roofs."""
    c = np.array([x, y])
    for i in range(n): a = 2 * math.pi * i / n; p = c + r * .82 * np.array([math.cos(a), math.sin(a)]); s.lathe(p, [(.2, -.6), (.2, h)], 0, PST_RED, 6, 8.)
    s.lathe(c, [(r, -2.), (r, .25), (0, .25)], 0, STONE, n)
    for k in range(tiers):
        q = r * (1 - .42 * k); b = h + k * 1.5; s.lathe(c, [(0, b - .1), (q * 1.25, b - .1), (q * 1.28, b + .1), (q * .75, b + .8), (q * .5, b + 1.5)], 0, tile, n)
    b = h + tiers * 1.5; q = r * (1 - .42 * (tiers - 1)) * .5; s.lathe(c, [(q, -.02), (q * .35, .7), (.12, 1.2), (.3, 1.5), (0, 2.)], b, tile, n)


def niches(s, a, b, H, piers=True):
    """One face of the columbarium: dark stone piers, long white-framed windows, cream bands and a tiled eave over each storey."""
    L = float(np.hypot(*(b - a))); t = (b - a) / L; o = np.array([t[1], -t[0]]); q = lambda u, v, h: (*(a + t * u + o * v), s.z + h)
    s.add(0xe6dcc2, _quad(q(0, 0, -1), q(L, 0, -1), q(L, 0, H), q(0, 0, H))); n = max(round(L / 6.4), 1); w = L / n
    for k in range(int(H // 3.7)):
        z = k * 3.7
        for i in range(n):
            u, v = i * w + .7, (i + 1) * w - .7; s.add(0xf0eee8, _quad(q(u - .15, .08, z + 1.1), q(v + .15, .08, z + 1.1), q(v + .15, .08, z + 3.05), q(u - .15, .08, z + 3.05)), 8.) if k else None; m = 4 if k else 1
            for j in range(m): d = (v - u) / m; s.add(0x5c4a40, _quad(q(u + j * d + .08, .14, z + (1.2 if k else .2)), q(u + (j + 1) * d - .08, .14, z + (1.2 if k else .2)), q(u + (j + 1) * d - .08, .14, z + 2.95), q(u + j * d + .08, .14, z + 2.95)), 5.)
        e = z + 3.7
        if e < H + .3: s.add(PST_TILE, _quad(q(0, 1.5, e - .65), q(L, 1.5, e - .65), q(L, 0, e), q(0, 0, e)) + _quad(q(0, 0, e - .7), q(L, 0, e - .7), q(L, 1.5, e - .7), q(0, 1.5, e - .7)))
    for i in range(n + 1): u = min(max(i * w, .35), L - .35); s.add(PST_STONE, _beam(q(u, .3, -1), q(u, .3, H), .7), 8.)


@of('w703371061', 184)
def peck_san_columbarium(s):
    v = shapely.get_coordinates(s.geom)[:-1]; near = lambda x, y: v[np.argmin(np.hypot(*(v - (x, y)).T))]
    N, S = [near(*p) for p in ((29039.5, 36424.4), (29076.1, 36455.1), (29167.7, 36448.3), (29201.3, 36408.))], [near(*p) for p in ((29069.8, 36388.4), (29095.4, 36409.4), (29147.9, 36404.9), (29168.9, 36379.9))]
    n = 6; rung = lambda k: [a + (b - a) * k / n for a, b in zip(N, S)]; eave = lambda k: 7.4 + 1.5 * (n - 1 - k); s.solid.append(s.geom); roof, pale = 0x4c6f73, 0xc3cac4
    for k in range(n):                                                             # six long bands, folded twice, each a step lower than the one behind
        A, B, h = rung(k), rung(k + 1), eave(k); up = lambda p, z: (*p, s.z + z)
        for i in range(3):
            s.add(roof, _quad(up(A[i], h + .7), up(B[i], h), up(B[i + 1], h), up(A[i + 1], h + .7))); s.add(pale, _quad(up(B[i], h - 1.5), up(B[i + 1], h - 1.5), up(B[i + 1], h), up(B[i], h)) if k < n - 1 else [])
            m = max(round(float(np.hypot(*(A[i + 1] - A[i]))) / 7.5), 1)
            for j in range(m + 1): p, q = A[i] + (A[i + 1] - A[i]) * j / m, B[i] + (B[i + 1] - B[i]) * j / m; s.add(pale, _beam(up(p, h + .75), up(q, h + .08), .22), 8.)
        niches(s, A[0], B[0], h); niches(s, B[3], A[3], h)
    for i in range(3): niches(s, S[i], S[i + 1], eave(n - 1)); niches(s, N[i + 1], N[i], eave(0))
    a, b = (N[1] + N[2]) / 2, (S[1] + S[2]) / 2; f = (b - a) / np.hypot(*(b - a)); r = np.array([-f[1], f[0]])
    for k in range(n): p, q = a + (b - a) * k / n, a + (b - a) * (k + 1) / n; s.box(shapely.Polygon([p - r * 2.4, p + r * 2.4, q + r * 2.4, q - r * 2.4]), eave(k) - 1.6, eave(k) + 1.5, 0xe9e7e0)      # the white stair through the middle
    s.box(shapely.Polygon([b - r * 8 - f, b + r * 8 - f, b + r * 8 + f * 4, b - r * 8 + f * 4]), -1, 8.6, 0xeceae3); [s.add(PST_RED, _beam((*(b + r * u + f * 4.2), s.z), (*(b + r * u + f * 4.2), s.z + 8), .7), 6.) for u in (-7, -2.6, 2.6, 7)]
    for x, y in ((29092.5, 36396.5), (29142.5, 36392.5)):                            # round burners for paper offerings
        c = np.array([x, y]); s.lathe(c, [(7., -1.5), (7., .15), (0, .15)], 0, 0xb9b7b0, 16); s.lathe(c, [(2.6, -.6), (2.6, 4.2)], 0, 0xc9a24a, 12)
        for i in range(8): t = i * math.pi / 4; s.lathe(c + 4.2 * np.array([math.cos(t), math.sin(t)]), [(.25, -.6), (.25, 4.6)], 0, PST_RED, 6, 8.)
        for r0, z in ((5.4, 4.5), (3.6, 6.1), (2., 7.6)): s.lathe(c, [(0, z - .05), (r0, z - .05), (r0 + .05, z + .15), (r0 * .7, z + .8), (r0 * .55, z + 1.6)], 0, 0xc9794a, 12)
        s.lathe(c, [(1.1, 9.1), (.3, 10.), (.4, 10.4), (0, 11.)], 0, 0xc9794a, 12)


@of('w453720587', 184)
def peck_san_temple(s):
    W, D = 2 * s.A, 2 * s.D; t, r, y = PST_TILE, PST_RED, PST_YELLOW
    s.box(s.square(0, -.44, W * .94, D * .5), -1, 5.8, y); s.windows(s.square(0, -.44, W * .94, D * .5), 1.4, 4., 1.8, 2.8, 0x55504a, 'square', trim=WHITE); s.swallow(0, -.44, W * .94, D * .5, 5.8, 4.4, t, 0x7f9f7c, y, 1.1, True)
    for x in (-.8, .8): s.box(s.square(x, .24, W * .17, D * .36), -1, 4.2, y); s.swallow(x, .24, W * .17, D * .36, 4.2, 1.4, t, 0x7f9f7c, y, .3, False, over=.5)
    s.box(s.square(0, .72, W * .94, D * .22), -1, 4.2, y); s.windows(s.square(0, .72, W * .94, D * .22), 1.2, 3.2, 1.8, 2.6, 0x55504a, 'square', trim=WHITE); s.swallow(0, .72, W * .94, D * .22, 4.2, 2.2, t, 0x7f9f7c, y, .9, False)
    g = s.square(0, .98, 11., 5.); s.box(g, 4.2, 9., r)                             # the entrance: tall red piers, a white plaque and roofs in steps
    for u in (-5.2, -3., 3., 5.2): s.add(r, _beam(s.P(s.at(0, 1), u, 2.4, -1), s.P(s.at(0, 1), u, 2.4, 9.), .8), 10.)
    s.face(0, 1, 0, .2, 3.9, 5., DARK, 'square', 1.9); [s.face(0, 1, u, 5.4, 6.8, 2.9, 0xf0ede4, 'square', 2.3) for u in (-3.4, 0, 3.4)]
    for u in (-4., 4.): s.swallow(0, .98, 5., 5.4, 8.2, 1.5, t, 0x7f9f7c, r, 1.1, False, dx=u, over=.9)
    s.box(s.square(0, .98, 4.4, 5.4), 7, 11., r); s.face(0, 1, 0, 7.6, 10.7, 2.2, 0xf0ede4, 'square', 2.5); s.swallow(0, .98, 5., 5.6, 11., 1.6, t, 0x7f9f7c, r, .9, False, over=1.)
    for i in range(6): s.box(s.square(0, 1, 9., 2.6 + .5 * (6 - i), 0, 2.4), -1, .15 * (i + 1), 0xc3a892)
    kiosk(s, 29083., 36379.5, 3.6, 3.4, 0xc9794a)


@of('w453720594', 184)
def fu_de_ci(s):
    k = lambda f: affinity.scale(s.geom, f, f); t, r = PST_TILE, PST_RED; g = k(.84); s.box(g, -1, 4.4, PST_YELLOW); s.windows(g, .3, 3.4, 2.2, 1.6, 0x4a3b34, 'square'); s.hip(s.geom, 4.4, 2.2, t, 1.2, .5)
    for p in shapely.get_coordinates(k(.96))[:-1]: s.lathe(p, [(.3, -1), (.3, 4.4)], 0, r, 8, 10.)
    for f, z, rise, slope in ((.62, 7.4, 1.7, .55), (.4, 9.9, 6., 1.25)): q = k(f); s.box(q, z - 2.4, z, r, t); s.windows(q, z - 1.1, z - .3, 1.2, .8, 0xe0c878, 'square'); s.hip(q, z, rise, t, 1., slope)
    c = np.array(s.geom.centroid.coords[0]); s.lathe(c, [(.5, 0), (.75, .5), (.3, 1.), (.4, 1.5), (0, 2.2)], 16.3, GOLD, 8)
    m = np.array([29193., 36353.])                                                 # the ancestors' monument beside it
    for i, q in enumerate((13.5, 12.6, 6.4, 5.4, 4.6)): s.lathe(m, [(q, -1.5), (q, .8 + .2 * i), (0, .8 + .2 * i)], 0, 0xa3a29e if i < 2 else 0x76777a, 8)
    b = lambda w, z: [s.P(m, a * w, c * w, z) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for w0, z0, w1, z1, col in ((1.7, 1.6, 1.4, 2.8, 0xd9d6cd), (1.35, 2.8, .85, 14.6, 0x3d4146), (.85, 14.6, .3, 15.2, 0x3d4146), (.3, 15.2, 0, 15.2, 0x3d4146)): p, q = b(w0, z0), b(w1, z1); s.add(col, [x for i in range(4) for x in _quad(p[i], p[(i + 1) % 4], q[(i + 1) % 4], q[i])], 12.)
    for i in range(11): z = 11.8 - i * .72; v = 1.35 - .5 * (z - 2.4) / 12.2 + .06; s.add(GOLD, _quad(s.P(m, -.24, v, z), s.P(m, .24, v, z), s.P(m, .24, v, z + .5), s.P(m, -.24, v, z + .5)), 3.)


@of('w357429423', 184)
def peck_san_office(s):
    g, wall, glass, red, tile = s.fit(.3), 0xb4b5b4, 0x4f8580, 0xa8423c, 0xcf8048; s.box(g, -1, 6., wall); s.box(shapely.buffer(g, -.25, join_style='mitre'), 6., 9.2, glass)
    for h in (6., 7.6, 9.): s.box(shapely.buffer(g, .06, join_style='mitre'), h, h + .16, red, fine=6.)
    s.windows(g, 6.2, 8.9, 1.7, .14, glass, 'square', trim=red)
    for u, h in ((8.6, 4.4), (6.2, 3.2)): [s.face(0, 1, e * u, h, 6.1, 2.5, 0xe8e6e0, 'square', .12) or s.face(0, 1, e * u, h + .25, 6.1, 2.1, glass, 'square', .2) for e in (-1, 1)]       # glass steps down towards the door
    s.box(s.square(0, 1, 8., 1.6), -1, 6.4, 0xdedcd6); s.face(0, 1, 0, 0, 5.6, 6., 0x6a6d70, 'square', .9); s.face(0, 1, 0, .2, 4., 3.4, red, 'square', 1.); s.face(0, 1, 0, .2, 3.8, 2.8, DARK, 'square', 1.06)
    for i in range(6): s.box(s.square(0, 1, 14., 4.4 - .5 * i, 0, 1.), -1, .15 * (i + 1), 0xbdbab2)
    s.box(shapely.buffer(g, .8, join_style='mitre'), 9.2, 10.1, 0xe6e3da); s._ring(2 * s.A * .62, 2 * s.D * .62, 2 * s.A, 2 * s.D, s.c, 10.1, 2.6, 1.9, tile, .5, 0xb0603a)
    q = s.square(0, 0, 2 * s.A * .6, 2 * s.D * .6); s.box(q, 11.6, 13.4, 0xe6e3da); s._ring(.6, .6, 2 * s.A * .6, 2 * s.D * .6, s.c, 13.4, 4., 1.6, tile, .6, 0xb0603a); s.lathe(s.c, [(.5, 0), (.7, .5), (.2, 1.), (0, 1.6)], 17.3, GOLD, 8)
    s.box(shapely.Polygon([(29238.5, 36411.7), (29235., 36371.7), (29241.6, 36364.), (29261.3, 36362.5), (29268.5, 36369.1), (29271.6, 36409.1)]), -1.5, .12, 0xa9a69f)      # the paved forecourt
    for x, y in ((29234.5, 36429.5), (29274., 36427.5)): p = spot(s, x, y); b = s.square(0, 0, 8.5, 13., **p); s.box(b, -1, 4.6, 0xdedbd2, 0x5b4d47); s.windows(b, 1., 3.4, 1.8, 1.2, 0x55606a, 'square')
    c = np.array([29295.7, 36454.])            # the archway stands across the drive, so its length runs with the front
    turn = Site(affinity.rotate(shapely.box(c[0] - 12, c[1] - 1.6, c[0] + 12, c[1] + 1.6), 85.8), s.z, 94)
    for u, h in ((-10.6, 5.6), (-5., 8.4), (5., 8.4), (10.6, 5.6)): turn.box(turn.square(0, 0, 1.3, 1.3, dx=u), -1, h, 0xa9a49b); turn.box(turn.square(0, 0, 1.9, 2.4, dx=u), -1, 1.4, 0xe0ddd4)
    turn.box(turn.square(0, 0, 10., .8), 5.6, 8.4, 0xc9a24a); turn.box(turn.square(0, 0, 10., 1.), 8., 8.8, red); [turn.box(turn.square(0, 0, 5.6, .8, dx=u), 3.8, 5.6, 0xc9a24a) or turn.box(turn.square(0, 0, 5.6, 1., dx=u), 5.3, 6., red) or turn.swallow(0, 0, 6.4, 2.6, 6., 1.3, PST_TILE, 0x7f9f7c, red, .5, False, dx=u) for u in (-7.8, 7.8)]
    [turn.face(0, 0, 0, 6.1, 7.6, 7.2, 0xf0ede4, 'square', .5, back=e) or turn.face(0, 0, 0, 6.35, 7.35, 5.6, 0x3d4a48, 'square', .56, back=e) for e in (False, True)]; turn.swallow(0, 0, 11.4, 3.2, 8.8, 2., PST_TILE, 0x7f9f7c, red, .8, True)
    for (rgb, fine), v in turn.part.items(): s.add(rgb, v, fine)


def gallery(s, roof, x, y, high=4.4):
    """One curved wing beside the forecourt: white walls, a pitched roof, and a small tiled gate in the fence that closes its garden."""
    s.box(s.geom, -1, high, 0xeeece6); s.windows(s.geom, 1.2, 3.4, 1.1, 1.5, 0x4d5257, 'square'); s.hip(s.geom, high, 1.5, roof, .9, .32); t, w = 0xb8674e, 0xf0eee8
    for u, h, k in ((-3.9, 3.5, 2.6), (0, 4.4, 5.2), (3.9, 3.5, 2.6)): p = spot(s, x, y); p['dx'] += u; s.box(s.square(0, 0, k, .7, **p), h - .9, h, w); s.swallow(0, 0, k, 1.5, h, .7, t, t, w, .25, False, over=.3, **p); [s.box(s.square(0, 0, .55, .7, p['dx'] + e * k / 2, p['dy']), -1, h, w) for e in (-1, 1)]
    for e in (-1, 1):
        p = spot(s, x, y); p['dx'] += e * 9.; s.box(s.square(0, 0, 7.2, .3, **p), -1, .7, w); s.box(s.square(0, 0, 7.2, .4, **p), 2.2, 2.5, w)
        for i in range(4): s.box(s.square(0, 0, .4, .4, p['dx'] - 3.4 + i * 2.27, p['dy']), 0, 2.4, w, fine=8.)


@of('w504335075', 94)
def peck_san_gallery(s): gallery(s, 0xb06049, 29235., 36403.)


@of('w504335076', 274)
def peck_san_east_wing(s): gallery(s, 0x5d5955, 29267., 36400.); kiosk(s, 29247., 36338., 3.6, 3.4, 0xc9794a)
