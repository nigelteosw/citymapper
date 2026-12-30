"""Forest Walk: zigzags from Alexandra Arch up Telok Blangah Hill, 3 to 18 m above the slope. Galvanised steel throughout: triangular frames with a grating floor, 1.5 to 2 m wide, on pairs of slim posts
3.6 to 7.2 m apart (LOOK Architects' drawings). A looping ramp and two side branches reach the earth trail and the road below."""
import numpy as np
from ..catalogue import bridge
from ..kit.bridge import carried
from ..kit.walkway import walkway

#: main line from the arch to the hilltop, the loop down to Alexandra Road, the way down to the earth trail, the way over to Preston Road
WAYS = ((173088750, 173088751, 1258469844), (166554003,), (166554007,), (188622389,))


def profile(p, g, over, a, b):
    if a is not None and b is None and len(over) == 0 or a is None: return carried(p, g, over, a, b, clear=.4, grade=.12)      # a branch, down to the land
    return carried(p, g, over, a, b)


@bridge('Forest Walk', 2008, 'Telok Blangah Hill Park', wide=2., profile=profile, ways=WAYS, clear=3.)
def walk(lines, w, T):
    beam, rail, leg, _ = walkway(lines, w, T); return [(0x8b9296, np.array(beam), 4.), (0xa3abae, np.array(rail), 1.8), (0x7e868a, np.array(leg), 5.)]
