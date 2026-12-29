import shapely
from .site import DARK, GLASS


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
