"""HSBC Building, 21 Collyer Quay: a squat tower of pale green-grey glass in level bands with a white head, on a curved glass podium.
Night: the white lines round the head and the red and white signs (photos from before the bank moved out in 2020)."""
from ..catalogue import tower
from ..kit.mall import clean, grow
from ..kit.tower import BANDS, CURTAIN, SILVER


@tower('w46595384', 45., 95., floors=21, year=1981)
def hsbc_building(s, p):
    foot, g = clean(p['w580002782']), clean(p['w510820055'])
    s.clad(foot, -1, 14, 0xaebcb6, 3, CURTAIN, SILVER)
    s.clad(g, 12, 89, 0xb9c3bc, 20, BANDS, SILVER)
    s.box(grow(g, .3), 89, 95, 0xd3d5d2, 0xaeb0ac)
