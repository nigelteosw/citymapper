"""Church Of Christ Of Malaya."""
import shapely
from ..catalogue import place_of_worship
from ..kit.site import WHITE


@place_of_worship('w178929413', 185)
def christ_of_malaya(s):
    t = 0xb0433c; g = s.fit(.2); s.box(g, -1, 11.5, WHITE); s.windows(g, 3.4, 10., 1.5, 3.4, 0x4f7480, 'square', trim=t); s.box(shapely.buffer(g, .3, join_style='mitre'), 11.4, 11.9, t, 0xb9b6ae); s.box(shapely.buffer(g, .7, join_style='mitre'), 2.7, 3.1, t)
    s.box(s.square(.45, .7, 8.5, 9.), -1, 15., WHITE); s.box(s.square(.45, .7, 9.1, 9.6), 14.8, 15.4, t, 0xb9b6ae)
