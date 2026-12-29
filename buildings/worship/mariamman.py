"""Sri Mariamman Temple."""
from ..catalogue import place_of_worship
from ..kit.layouts import hindu
from ..kit.temples import PASTEL


@place_of_worship('w300380459', 97, 18.)
def mariamman(s):
    hindu(s, 0xe9e2d2, 5.); s.gopuram(-.05, 1, 9., 6.6, 5.2, 18.5, 6, 0xd9d0c0, PASTEL, dy=-2.4); s.vimana(.1, -.55, 6., 5, 12.5, (0xd9cba8, 0xb9c4a6)); s.vimana(-.5, -.6, 4.4, 5, 10.5, (0xd9cba8, 0xc99a8a)); s.vimana(.62, -.6, 4.4, 5, 10.5, (0xd9cba8, 0x9fb4c4))
    for i in range(9): s.lathe(s.at(-.95 + .03 * i, .6 - .16 * i), [(.9, 0), (1., .5), (.4, 1.), (0, 1.2)], 5., 0xe6dccb, 6, 6.)
