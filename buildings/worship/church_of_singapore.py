"""Church of Singapore."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import DARK, WHITE


@place_of_worship('w188855308', 235)
def church_of_singapore(s):
    b = 0x8e5848; g = s.fit(.3); s.lit(g, 10., 22, 0xefeeea, 4); s.box(g, -1, 10., b); s.windows(g, 5.5, 7.5, 1.3, 2.8, DARK, 'square'); s.box(shapely.buffer(g, .3, join_style='mitre'), 9.8, 10.3, WHITE); s.box(shapely.buffer(g, .4, join_style='mitre'), 22, 22.8, WHITE, 0xb9b6ae)
    for i in range(6): s.face(0, 1, (i - 1) * 5.4, 0, 7.4, 4.4, WHITE, 'arch', .3); s.face(0, 1, (i - 1) * 5.4, 0, 6.4, 3., DARK, 'arch', .45)
