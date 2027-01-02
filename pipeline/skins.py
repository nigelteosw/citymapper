"""Which facade, wall colour and glass tint each tower gets. Named ones are set by hand in ../buildings/towers. The rest get what is usual for their material and age,
the same for all parts of a building: typical, not surveyed."""
import numpy as np
import shapely
from buildings import CLADDING
from buildings.kit.tower import BALCONY, BANDS, BLUE, BRONZE, CLEAR, CURTAIN, DARK, DASHES, DEEP_BLUE, FINS, GREEN, GREY, GRID, LEDGE, PIERS, PLAIN, PUNCHED, SILVER, SKY, TEAL

STONE = {'stone', 'concrete', 'brick', 'granite', 'marble', 'plaster', 'tiles'}
WALLS = dict(old=(0xd2cdc2, 0xc7c5bf, 0xb8ac9c, 0xdcd9d0, 0xa89c90, 0xcfc3b0), new=(0xc6cbce, 0xd9dcdc, 0x9aa3a8, 0xe2e3e0, 0x7f888d, 0xb4bcc0))
#: facades and tints by age, picked by chance; repeats make one likelier
STYLE = dict(stone=((PUNCHED, PUNCHED, PIERS, GRID, BANDS), (GREY, DARK, BRONZE, CLEAR)),
             old=((BANDS, BANDS, GRID, PUNCHED, PIERS), (GREY, BRONZE, DARK, CLEAR)),
             middle=((BANDS, PIERS, PUNCHED, CURTAIN, CURTAIN), (BLUE, GREEN, GREY, CLEAR, TEAL)),
             new=((CURTAIN, CURTAIN, LEDGE, LEDGE, FINS, DASHES), (CLEAR, SKY, SILVER, BLUE, TEAL, DEEP_BLUE)))
HOMES = ((PLAIN, PLAIN, PLAIN, BALCONY, BALCONY, PUNCHED), (CLEAR, GREY, SKY))


SHOPHOUSE = 10                                      # drawn lot by lot: see shophouse() in src/engine/facades.ts
TILES = 0xa8563d, 0x9c4b36, 0xb0624a, 0x8f5a48, 0xa0705c     # clay roof tiles, new and weathered
ROWS = {'Commercial', 'Residential with commercial at 1st storey', 'Commercial & residential', 'Hotel', 'Commercial / institution'}


def shophouses(B, plan):
    """Which buildings are rows of shophouses. Few are tagged as such, but the Master Plan gives each its own narrow lot: two to five low storeys on lots of under 400 square metres, zoned for shops."""
    g = B.geometry.values; box = shapely.minimum_rotated_rectangle(g); c = shapely.get_coordinates(shapely.get_exterior_ring(box)).reshape(-1, 5, 2); a, b = np.hypot(*(c[:, 1] - c[:, 0]).T), np.hypot(*(c[:, 2] - c[:, 1]).T)
    low = ((B.h - B.base).to_numpy() > 5.5) & (B.h.to_numpy() < 17.5) & B.kind.isin(['other', 'commercial', 'residential', 'landed']).to_numpy() & (np.minimum(a, b) > 3.5) & (np.minimum(a, b) < 32) & (shapely.area(g) > 40) & (shapely.area(g) / np.maximum(a * b, 1) > .55) & (B.parent.to_numpy() < 0)
    k = np.nonzero(low)[0]; lot = plan[plan.zone.isin(ROWS)]; P = lot.geometry.values; size = shapely.area(P); i, j = shapely.STRtree(P).query(g[k], predicate='intersects'); part = shapely.area(shapely.intersection(shapely.make_valid(g[k[i]]), shapely.make_valid(P[j])))
    small = np.bincount(i, part * (size[j] < 400), len(k)); out = np.zeros(len(B), bool); out[k] = small > .5 * shapely.area(g[k]); tags = B.t.astype(str).str.contains('shophouse', case=False).to_numpy(); return out | tags & low


def chance(x, y, k): return float(np.modf(abs(np.sin(round(x) * 12.9898 + round(y) * 78.233 + k * 37.719)) * 43758.5453)[0])
def pick(of, r): return of[int(r * len(of))]


def skin(ids, kind, height, material, colour, year, x, y):
    """(facade, wall colour or None to keep it, glass tint). ids: the part and the building it belongs to; height and x, y are those of the whole building."""
    for i in ids:
        if i in CLADDING: wall, facade, glass = CLADDING[i]; return facade, wall, glass
    a, b, c = (chance(x, y, k) for k in range(3))
    if kind == 'residential' and height > 40: return pick(HOMES[0], a), None, pick(HOMES[1], b)
    if height <= 45 or kind not in ('commercial', 'other'): return PLAIN, None, 0
    age = 'stone' if material in STONE else 'new' if material == 'glass' and not 0 < year < 2000 else 'middle' if not year else 'old' if year < 1988 else 'middle' if year < 2004 else 'new'
    return pick(STYLE[age][0], a), None if colour is not None else pick(WALLS['old' if age in ('stone', 'old') else 'new'], c), pick(STYLE[age][1], b)
