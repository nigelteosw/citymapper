"""Loyang Tua Pek Kong"""
from ..catalogue import place_of_worship
from ..kit.layouts import halls
from ..kit.site import GOLD


@place_of_worship('w454001453', 316)
def loyang_tua_pek_kong(s): halls(s, 0x4f7d62, GOLD, 0xd9c08a, h=5.4, n=2)
