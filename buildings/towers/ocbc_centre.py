"""OCBC Centre, 198 m, 1976, the "calculator": two round-ended concrete cores with three deep-gridded office blocks hung between them, slots between the blocks.
Night: office windows of the blocks and the red bank sign near the top."""
import shapely
from ..catalogue import tower
from ..kit.mall import clean
from ..kit.shapes import _cap, _quad
from ..kit.tower import BANDS, DARK, GRID, PUNCHED


@tower('w171999325', 26.6, 198., floors=52, year=1976)
def ocbc_centre(s, p):
    core, stone, pale = 0xaaa79f, 0xb5b2a9, 0xbdbab2
    q = shapely.get_coordinates(p['w335167787']); r, f = s.r, s.f                       # the slab: 65 m by 22.5 m, each end a full half circle
    lo, hi = [(q @ d).min() for d in (r, f)], [(q @ d).max() for d in (r, f)]; mid = r * (lo[0] + hi[0]) / 2 + f * (lo[1] + hi[1]) / 2
    half, rad = (hi[0] - lo[0]) / 2, (hi[1] - lo[1]) / 2; flat = half - rad
    s.box(clean(shapely.LineString([mid - r * flat, mid + r * flat]).buffer(rad, quad_segs=6), .05), -1, 198, core)
    deep = rad + 5.5; block = shapely.Polygon([mid + r * u * flat + f * v * deep for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for h0, h1 in ((17, 76), (85, 136), (142, 188)):
        s.clad(block, h0, h1, stone, round(h1 / 3.8), GRID, DARK); s.add(core, _cap(block, s.z + h0))
    for v in (f, -f):                                                               # the red sign at the head of each long face
        c = mid + v * (rad + .15)
        s.add(0x9c4a45, _quad(*[(*(c + r * u), s.z + h) for u, h in ((-8, 191), (8, 191), (8, 195), (-8, 195))]), 8.)
    s.clad(clean(p['w407705497']), -1, 23.4, pale, 6, BANDS, DARK)                      # banking hall
    s.clad(clean(p['w407705501']), -1, 26.8, pale, 6, BANDS, DARK)                      # the curved south block
    s.clad(clean(p['w407705487']), -1, 56, 0xc2beb4, 14, PUNCHED, DARK)                 # the east building
