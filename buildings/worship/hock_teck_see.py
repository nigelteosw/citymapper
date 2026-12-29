"""Hock Teck See"""
from ..catalogue import place_of_worship
from ..kit.layouts import halls
from ..kit.site import CREAM


@place_of_worship('w175014591', 276)
def hock_teck_see(s): halls(s, 0xc98a45, 0x7fa3a8, CREAM, h=4.6, n=1, tip=1.8)
