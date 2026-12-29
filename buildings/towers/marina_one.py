"""Marina One, 2017: two dark office towers and two towers of flats, all lined with level curved sunshades, round a garden. Seen on the architect's
page (ingenhovenassociates.com) mostly from inside the garden, so the outer colours are judged from a few street photos. The mapped shapes are kept."""
from ..catalogue import cladding
from ..kit.tower import GREY, LEDGE

cladding('w463857949', wall=0x808584, facade=LEDGE, glass=GREY)
cladding('w463858904', 'w463858905', wall=0x978d7c, facade=LEDGE, glass=GREY)
