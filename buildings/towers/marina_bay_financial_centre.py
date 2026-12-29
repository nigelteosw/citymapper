"""Marina Bay Financial Centre, 2010-2013: a cluster of bright blue glass prisms with cut corners and pale roof edges. Tower 1 (186 m) has one roof plane
rising to a single high corner above a recessed band, and a slant-topped wing on its bay side. Tower 2 (245 m) has a lower wing to the
north-west, Tower 3 (240 m, in stepped pieces) leans in towards the top on its south-east side, and the Residences (222 m) step down to the north. At night the offices are lit floor by floor; no crown lighting was made out."""
import numpy as np
import shapely
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.shapes import _beam, _edges
from ..kit.tower import BALCONY, BLUE, CURTAIN, strip

WALL, LIGHT, ROOF, PALE, CROWN = 0x5d87ad, 0x6b93b6, 0x6d7a80, 0xc3d1da, 0x4a759c


def chamfer(g, c=4.): return clean(g.buffer(-c, join_style='mitre').buffer(c, join_style='bevel'), .1)
def along(g, d): d = np.array(d, float) / np.hypot(*d); v = shapely.get_coordinates(g) @ d; return d, v.min(), v.max()


def rim(s, poly, top):
    """The thin pale frame line round a roof edge; top(x, y) is its height."""
    for a, b in _edges(poly): s.add(PALE, _beam((*a, s.z + top(*a)), (*b, s.z + top(*b)), .7), 9.)


def slant(s, g, h, h1, high, rgb=CROWN):
    """A glass top standing on walls h high, rising in one plane to h1 on the side that high points to."""
    d, lo, hi = along(g, high); top = lambda x, y: h + (h1 - h) * (x * d[0] + y * d[1] - lo) / (hi - lo)
    s.slope(g, top, rgb, base=h - .4, roof=ROOF); rim(s, g, top)


@tower('w116905040', 20., 186., floors=33, year=2010)
def mbfc_tower_1(s, p):
    g = chamfer(clean(s.geom, .6), 3.); e, lo, hi = along(g, (.94, .34))
    shaft, wing = strip(g, e, lo, hi - 15.), strip(g, e, hi - 15., hi)
    s.clad(wing, -1, 126., LIGHT, 22, CURTAIN, BLUE, ROOF); slant(s, wing, 126., 133., (-.34, -.94), 0x5680a8)
    s.clad(shaft, -1, 150., WALL, 27, CURTAIN, BLUE, ROOF)
    core = clean(grow(shaft, -2.5)); s.clad(core, 150., 158., 0x35485a, 28, CURTAIN, BLUE, ROOF)
    for a, b, o in s.run(grow(shaft, -.3), 5.5): s.add(0xe2e6e8, _beam((*a, s.z + 150), (*a, s.z + 158), .9), 9.)
    for h in (150.3, 158.): s.band(shaft, h - .8, h, .25, 0xe2e6e8)
    slant(s, shaft, 168., 186., (-.75, .66))
    s.clad(shaft, 158., 168., WALL, 30, CURTAIN, BLUE, ROOF)


@tower('w116905042', 45., 245., floors=50, year=2010)
def mbfc_tower_2(s, p):
    g = chamfer(clean(s.geom), 5.); w, lo, hi = along(g, (-.85, .53))
    shaft, wing = strip(g, w, lo, hi - 14.), strip(g, w, hi - 14., hi)
    s.clad(shaft, -1, 237., WALL, 48, CURTAIN, BLUE, ROOF); slant(s, shaft, 237., 245., (.85, -.53))
    s.clad(wing, -1, 162., LIGHT, 33, CURTAIN, BLUE, ROOF); slant(s, wing, 162., 167., (.53, .85))


@tower('w116905041', 82., 240., floors=46, year=2013)
def mbfc_tower_3(s, p):
    whole = chamfer(clean(s.geom, .4), 5.); e, lo, hi = along(whole, (.87, -.5))
    for i, h, rgb in (('w509003529', 240., WALL), ('w509003527', 233., LIGHT), ('w509003526', 214., WALL), ('w509003528', 208., LIGHT)):
        g = clean(p[i].intersection(whole)); shape = lambda z, g=g: strip(g, e, lo, hi - 11. * max(0., z) / 240.)
        s.taper(shape, -1, h - 5, rgb, round((h - 5) / 5.2), CURTAIN, BLUE, 5, ROOF); slant(s, shape(h - 5), h - 5, h, (-.99, .13))
    top = shapely.get_coordinates(shapely.segmentize(strip(whole, e, lo, hi - 11.), 2.)); foot = shapely.get_coordinates(shapely.segmentize(whole, 2.))
    for side in ((-.5, -.87), (.5, .87)):                                              # the two creases that lean
        k = np.array(e) + np.array(side) * .6; a = foot[np.argmax(foot @ k)]; b = top[np.argmax(top @ k)]
        s.add(PALE, _beam((*a, s.z - 1), (*b, s.z + 206), .8), 9.)


@tower('w116905045', 40., 222., floors=55, year=2010)
def marina_bay_residences(s, p):
    g = chamfer(clean(s.geom, .5), 3.); d, lo, hi = along(g, (.6, -.8)); mid = (lo + hi) / 2
    north, south = strip(g, d, lo, mid), strip(g, d, mid, hi)
    s.clad(south, -1, 212., 0x86a0b6, 53, BALCONY, BLUE, ROOF); slant(s, south, 212., 222., (.6, -.8))
    s.clad(north, -1, 204., 0x9fb2c2, 51, BALCONY, BLUE, ROOF); rim(s, north, lambda x, y: 204.)


@tower('w116905047', 40., 19.6)
def mbfc_pool_deck(s, p):
    """Mapped as a 245 m slab, but the air photo shows the pool deck on the podium here."""
    g = clean(s.geom); s.clad(g, -1, 19.4, 0x9a9b96, 4, CURTAIN, BLUE, 0x8f8b80)
    s.slab(clean(grow(g, -2.5)), 19.55, 0x3f9db5, .3)
