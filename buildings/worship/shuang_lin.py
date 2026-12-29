"""Lian Shan Shuang Lin Monastery: halls one behind the other, and the Dragon Light Pagoda."""
from ..catalogue import place_of_worship

BROWN, TRIM, WALL = 0x7f5140, 0x9f7a5c, 0xd9cdb8


def hall(osm, front, w, d, h, tile=BROWN, trim=TRIM, wall=WALL, high=None):
    place_of_worship(osm, front, high)(lambda s: s.palace(0, 0, 2 * s.A * w, 2 * s.D * d, h, tile, trim, wall, 2, 2.6, tip=1.6))


@place_of_worship('w330069886', 190, 14.)
def three_halls(s):
    s.box(s.fit(.4), -1, 4.4, WALL, 0x9b9184)
    for y in (.68, 0., -.68): s.palace(0, y, 2 * s.A * .82, 15., 5.6, BROWN, TRIM, WALL, 2, 2.4, tip=1.6)


hall('w330069891', 190, .86, .82, 6., high=14.)                                          # Mahavira Hall
hall('w330069892', 190, .84, .74, 5., high=12.)                                          # Tian Wang Dian
hall('w330069902', 190, .84, .8, 5.6, high=13.)
hall('w169542539', 193, .66, .5, 5.2, 0xc4744a, 0xd9a860, 0xb9483a, 14.)                 # Cheng Huang Miao, next door


@place_of_worship('w330069890', 190, 27.)
def dragon_light_pagoda(s): s.pagoda(0, 0, min(s.A, s.D) * .78, 7, 3., BROWN, WALL, 0xc9a86a, 8, .95, 5.)
