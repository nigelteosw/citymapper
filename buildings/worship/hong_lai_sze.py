"""Hong Lai Sze Temple."""
import shapely
from ..catalogue import place_of_worship
from ..kit.temples import canopy, steps, wing

GRANITE = 0xb9b8b2
OTILE = 0xc8743a
RED = 0xa8433a


@place_of_worship('w169957508', 358)
def hong_lai_sze(s):
    F = 358.; t = wing(s, 34000.5, 36812, 22, 29, F); s.box(shapely.buffer(t.geom, 1.2, join_style='mitre'), -1.5, 1.1, GRANITE); t.palace(0, 0, 18, 24, 7.2, OTILE, 0xe0b070, 0xe9dfc8, 2, 3., RED, tip=1.5, run=2.4, dragons=True); steps(s, 34000, 36828, 12, F, 6, .5, GRANITE)
    canopy(s, 34016.6, 36812, 10, 25, F, 5., 0xe08f80, 1.2, 0xf0ece6); canopy(s, 34026.5, 36814, 9.5, 27, F, 5.4, 0xf0ece6, 1.2, 0xe08f80); canopy(s, 33988.5, 36800, 9, 12, F, 4.4, 0xf0f0ec, .8)
