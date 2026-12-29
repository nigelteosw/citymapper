"""UOB Plaza, Tower 1 280 m (1992) and Tower 2 (1995): turning octagonal shafts in pale grey granite with small square windows. The mapped parts give the shape.
Night: office windows and the bank's sign at the head of Tower 1."""
from ..catalogue import cladding
from ..kit.tower import GREY, PUNCHED

cladding('w335167827', 'w171999282', wall=0xa9acad, facade=PUNCHED, glass=GREY)
