"""Masjid Al-Khair."""
import shapely
from ..catalogue import place_of_worship
from ..kit.layouts import mosque


@place_of_worship('w233022890', 203, 30.)
def al_khair(s): c, v = 0xe9e4ea, 0x6f5a90; g = mosque(s, c, 13., 0, win='lancet', glass=0x6d6480, wide=2.6, gap=2.4, trim=v); s.box(shapely.buffer(g, .3, join_style='mitre'), 12.4, 13, v, 0xb9b4bd); s.lathe(s.at(-.5, .3), [(7, 0), (7, 3), (0, 4.)], 13, v, 20); s.dome(0, -.2, 6, 13, 0x8f7fae, 'round', 2., c, 4.6); s.minaret(.88, .8, 3.4, 25.5, 0x8d7aa8, ('onion', 3.4, v), 8, c, .86)
