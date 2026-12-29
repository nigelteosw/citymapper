"""CIMB Plaza, the low glass podium at 30 Raffles Place, and 16 Collyer Quay (once Hitachi Tower, 1992) rising from it: grey-blue glass with thin pale floor lines.
The mapped parts give the shape. No night photo seen."""
from ..catalogue import cladding
from ..kit.tower import CLEAR, CURTAIN, LEDGE

cladding('w171999336', wall=0xbfc4c5, facade=CURTAIN, glass=CLEAR)
cladding('w172915353', 'w172915363', 'w407926397', 'w407926393', wall=0x9fabae, facade=LEDGE, glass=CLEAR)
