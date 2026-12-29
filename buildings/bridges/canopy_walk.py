"""Kent Ridge canopy walk, 2003: 280 m of brown boardwalk curving through the treetops from the ridge to Pepys Road, 16 m up at its middle, with dark railings, on single round columns."""
import numpy as np
from ..catalogue import bridge
from ..kit.bridge import carried
from ..kit.walkway import walkway


@bridge('Canopy Walk', 2003, 'Kent Ridge Park', wide=2., profile=lambda p, g, over, a, b: carried(p, g, over, a, b, clear=2.5), ways=((121881927, 121881939),), clear=3.)
def walk(lines, w, T):
    beam, rail, leg, deck = walkway(lines, w, T, step=4., bay=16., posts=.7, pair=False, floor=True, bars=((1.0, 1.12), (.62, .68), (.1, .55))); return [(0x4d4640, np.array(beam), 4.), (0x453d38, np.array(rail), 1.8), (0x6f665d, np.array(leg), 7.), (0x8a7a6b, np.array(deck), 5.)]
