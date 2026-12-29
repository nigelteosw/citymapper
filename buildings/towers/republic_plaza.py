"""Republic Plaza, 280 m, 1995: a tapering shaft of brown-grey granite with tall dark blue glass faces, flared at the foot. The mapped parts give the shape.
No night photo seen."""
from ..catalogue import cladding
from ..kit.tower import CURTAIN, DEEP_BLUE, PUNCHED

cladding('w171999304', wall=0x8c7a74, facade=PUNCHED, glass=DEEP_BLUE)
cladding('w407705571', wall=0x6f6668, facade=CURTAIN, glass=DEEP_BLUE)              # the octagonal shaft: mostly glass
