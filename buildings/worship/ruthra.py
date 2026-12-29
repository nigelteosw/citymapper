"""Sri Ruthra Kaliamman Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu
from ..kit.temples import PASTEL


@place_of_worship('w453483296', 89, 17.)
def ruthra(s): hindu(s, 0xe2dac6, 5.2, False); s.gopuram(0, 1, 9., 6.4, 5.6, 17., 5, 0x65707f, PASTEL, dy=-3); s.vimana(0, -.45, 6., 5.2, 12.5, (0xd9c9a0, 0xa9bfae)); [s.box(s.square(0, 1, 8, 1.2, dy=4 - i * 1.), -1, .3 + .35 * i, 0xb0664c) for i in range(4)]
