"""IOI Central Boulevard Towers, 2024: dark blue-grey glass office towers with level floor lines, the tall one ending in a taller glazed band under a
flat roof (developer's photo). The mapped shapes are kept. At night the floors light in bands and the top band glows."""
from ..catalogue import cladding
from ..kit.tower import GREY, LEDGE

cladding('w1206694672', wall=0x8b98a3, facade=LEDGE, glass=GREY)
