"""Beeh Low See Buddhist Temple."""
import shapely
from ..catalogue import place_of_worship
from ..kit.temples import roofed, wing

OTILE = 0xc8743a
RED = 0xa8433a


@place_of_worship('w136466915', 183)
def beeh_low_see(s):
    F, cream, brown = 183., 0xddd2b4, 0x85402f
    roofed(s, 21346, 35694.5, 36, 45, F, 7.5, brown, 0xe6dcc4, 5.5, .5, 0xa86a50); roofed(s, 21344, 35680, 13.6, 14, F, 6., OTILE, RED, 3., .9, 0xe0b070, dragons=True, dy=3.)
    roofed(s, 21371.6, 35705, 10, 24, F, 5.5, OTILE, 0xe6dcc4, 2.4, .6, 0xe0b070); roofed(s, 21384, 35706, 13, 23, F, 4.6, brown, 0xe6dcc4, 2.4, .2, 0xa86a50)
    for x, y, w, d, h in ((21364.4, 35732.5, 71, 31, 6.), (21315, 35707, 23, 64, 5.4)): t = wing(s, x, y, w, d, F); t.box(shapely.buffer(t.geom, -.8), -1.5, h, 0xe9e2d0); t.windows(shapely.buffer(t.geom, -.8), .8, 3.4, 2.4, 1.4, 0x6a625a, 'square'); t.gable(0, 0, w, d, h, 1.6, cream, 0xe9e2d0, along='x' if w > d else 'y', over=.4)
    roofed(s, 21317.5, 35741, 19, 8.5, F - 180, 7.6, OTILE, RED, 2.8, 1.1, 0xe0b070, dragons=True)
