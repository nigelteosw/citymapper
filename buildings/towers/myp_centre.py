"""MYP Centre, 148 m, redone 2010 from the Straits Trading Building: teal-grey glass, the top block raised on columns over a gap, on a pale metal foot.
The mapped parts give the shape. The skin is a guess, from one skyline photo of a tower signed Straits Trading, taken to be this one. No night photo seen."""
from ..catalogue import cladding
from ..kit.tower import BANDS, CURTAIN, GREY, TEAL

cladding('w171999283', wall=0x6c7f86, facade=CURTAIN, glass=TEAL)
cladding('w580002799', wall=0xb4b2ae, facade=BANDS, glass=GREY)
