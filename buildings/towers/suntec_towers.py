"""Suntec City's five office towers, 1997: pale grey granite pricked with a close grid of small square windows, stepping back with
slanting cuts near the top (the steps are as mapped). Towers 1 to 4 are 181 m, Tower 5 is low."""
from ..catalogue import cladding
from ..kit.tower import DARK, PUNCHED

cladding('w46595146', 'w46595147', 'w46595148', 'w102938119', 'w46595145', wall=0x9c9b96, facade=PUNCHED, glass=DARK)
