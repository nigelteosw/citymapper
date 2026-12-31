"""State Courts Towers."""
import shapely
from ..catalogue import landmark
from ..kit.shapes import Walls, _cap, _wall
from ..kit.tower import CURTAIN, GRID, SILVER, TEAL, Tower

STONE, FRAME, GLASS_DARK, ROOF, GREEN = 0xd6d1c6, 0xc3beb2, 0x3b4d55, 0xb5b3ac, 0x5c8539


def _rect(L, u0, u1, v0, v1):
    return shapely.Polygon([L(u0, v0), L(u1, v0), L(u1, v1), L(u0, v1)])


@landmark('w699163980', high=178., year=2019, floors=35, solid=-1.0)
def state_courts_towers(geom, z):
    """Twin 178 m slabs — the wider Court Tower with open sky-terrace bands and the slimmer Office Tower — linked by skybridges over a low podium."""
    s = Tower(geom, z, 29., 0, False)
    L = lambda u, v: s.c + s.r * u + s.f * v

    # Low 4-storey podium (0 to 20 m)
    pod = s.fit(.2)
    s.clad(pod, -1., 20., STONE, 4, GRID, TEAL, ROOF)
    s.add(STONE, _wall(pod, z + 19.6, z + 20.6), 18.)

    # Court Tower (u = -4.9..29.1, v = -50.9..42.5) with four recessed sky-terrace bands
    court = _rect(L, -4.9, 29.1, -50.9, 42.5)
    court_in = _rect(L, -2.5, 26.7, -48.5, 40.1)
    bands = ((20., 48.), (54., 86.), (92., 124.), (130., 160.), (166., 178.))
    for h0, h1 in bands:
        s.clad(court, h0, h1, FRAME, max(1, round(h1 / 5.1)), GRID, SILVER, ROOF)
    for h0, h1 in ((48., 54.), (86., 92.), (124., 130.), (160., 166.)):
        s.clad(court_in, h0, h1, GLASS_DARK, max(1, round(h1 / 5.1)), CURTAIN, TEAL, ROOF)
        s.add(GREEN, _cap(shapely.difference(court, court_in), z + h0 + .3), 18.)
    s.add(STONE, _wall(court, z + 177.5, z + 179.2), 20.)

    # Office Tower (u = -29.1..-16.1, v = -38.3..50.9)
    office = _rect(L, -29.1, -16.1, -38.3, 50.9)
    s.clad(office, 20., 178., 0xbec5c8, 35, CURTAIN, SILVER, ROOF)
    s.add(0xbec5c8, _wall(office, z + 177.5, z + 179.2), 20.)

    # Connecting skybridges spanning the gap between Office Tower and Court Tower
    for bh in (36., 60., 84., 108., 132., 156.):
        for v0, v1 in ((-22., -12.), (12., 22.)):
            br = _rect(L, -16.3, -4.7, v0, v1)
            s.add(FRAME, _wall(br, z + bh, z + bh + 4.8) + _cap(br, z + bh + 4.8), 16.)
            s.add(GLASS_DARK, [(a, c, b) for a, b, c in _cap(br, z + bh)], 16.)

    return s.out(Walls)
